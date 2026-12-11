// Teams: who is in the workspace and what they may do. Reads and writes go
// through the service key after the caller's role is checked here; the database
// rules (supabase/migrations/*_teams.sql) separately decide which presentations
// a member can open.
//
//   POST /api/team  { action }
//     get | create {name} | rename {name} | brand {brand} | invite {emails, role}
//     uninvite {id} | accept {id} | decline {id} | role {userId, role}
//     remove {userId} | leave | delete {name}
//     link | newlink | nolink (the join link)   peek {code} | join {code}
import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { bearer, memberFromJwt, siteUrl } from './bell-token-core.mjs';
import { billingReady, clock, confirmedAdmin, teamsOn } from './access.mjs';
import { PLANS, trialEnds } from './plans.mjs';

const serviceKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY || '';
// Anyone can start a team once Stripe is connected, on the preview plan while their
// trial runs. A team a Bell admin starts is free and has no seat limit.
const inTrial = (user) => clock() < trialEnds(user.created_at);
const mayCreate = (user) => billingReady() || confirmedAdmin(user);
const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;
const CODE = /^[A-Za-z0-9_-]{22}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const text = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const stop = (message, status = 400) => Object.assign(new Error(message), { status });
const need = ({ data, error }) => { if (error) throw error; return data; };

const cleanBrand = (b) => {
  const https = (v) => (typeof v === 'string' && /^https:\/\/[^\s"'<>]{1,490}$/i.test(v) ? v : '');
  const out = { website: text(b?.website, 300), logo: https(b?.logo), brandColors: (Array.isArray(b?.brandColors) ? b.brandColors : []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 4), product: typeof b?.product === 'string' ? b.product.slice(0, 2000) : '' };
  return out.website || out.logo || out.brandColors.length ? out : null;
};

async function view(db, me) {
  const mine = need(await db.from('team_members').select('team_id, role').eq('user_id', me.id).maybeSingle());
  if (!mine) {
    // invitations are matched by email, so only a confirmed address counts
    const rows = me.email_confirmed_at ? need(await db.from('team_invites').select('id, role, teams(name)').eq('email', me.email.toLowerCase()).limit(5)) : [];
    return { team: null, canCreate: mayCreate(me), invites: rows.map((r) => ({ id: r.id, role: r.role, team: r.teams?.name || 'a team' })) };
  }
  const manage = mine.role !== 'member';
  const [team, members, invites] = await Promise.all([
    db.from('teams').select('id, name, plan, seats, brand, billing_status, paid_until').eq('id', mine.team_id).single().then(need),
    db.from('team_members').select('user_id, role, joined_at').eq('team_id', mine.team_id).order('joined_at').then(need),
    manage ? db.from('team_invites').select('id, email, role, created_at').eq('team_id', mine.team_id).order('created_at', { ascending: false }).then(need) : [],
  ]);
  const profiles = need(await db.from('profiles').select('id, display_name, photo_url').in('id', members.map((m) => m.user_id)));
  const who = new Map(profiles.map((p) => [p.id, p]));
  return {
    team: { id: team.id, name: team.name, plan: team.plan, planName: PLANS[team.plan]?.name || team.plan, seats: team.seats, unlimited: team.seats >= PLANS.enterprise.seats, brand: team.brand, role: mine.role,
      billing: mine.role === 'owner' && !confirmedAdmin(me) ? { ready: billingReady(), trialEnds: new Date(trialEnds(me.created_at)).toISOString(), status: team.billing_status, until: team.paid_until } : null },
    members: members.map((m) => ({ id: m.user_id, role: m.role, me: m.user_id === me.id, name: who.get(m.user_id)?.display_name || 'Member', photo: who.get(m.user_id)?.photo_url || null })),
    invites: invites.map((i) => ({ id: i.id, email: i.email, role: i.role })),
  };
}

export async function handleTeam(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  if (!teamsOn()) return body?.action === 'get' ? [200, { team: null, canCreate: false, invites: [] }] : [503, { error: "Teams aren't open yet." }];
  if (!serviceKey()) return [503, { error: "Teams aren't set up yet." }];
  const me = member.user;
  if (!me.email) return [400, { error: 'Add an email address to your account first' }];
  const db = createClient(cfg.supabaseUrl, serviceKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const action = body?.action;
  const done = async (extra = {}) => [200, { ...(await view(db, me)), ...extra }];

  try {
    if (action === 'get') return await done();

    if (action === 'create') {
      if (!mayCreate(me)) throw stop('Teams are not open to everyone yet.', 403);
      const name = text(body.name, 80);
      if (!name) throw stop('Give your team a name');
      if (need(await db.from('team_members').select('team_id').eq('user_id', me.id).maybeSingle())) throw stop('You are already in a team');
      const team = need(await db.from('teams').insert({ name, owner_id: me.id, ...(confirmedAdmin(me) ? { plan: 'enterprise', seats: PLANS.enterprise.seats } : inTrial(me) ? { plan: 'preview', seats: PLANS.preview.seats } : { plan: 'unpaid', seats: PLANS.unpaid.seats }) }).select('id').single());
      const joined = need(await db.rpc('team_join', { p_team: team.id, p_user: me.id, p_role: 'owner' }));
      if (joined !== 'ok') { await db.from('teams').delete().eq('id', team.id); throw stop('You are already in a team'); }
      return await done();
    }

    if (action === 'accept' || action === 'decline') {
      if (!me.email_confirmed_at) throw stop('Confirm your email address first', 403);
      const invite = UUID.test(body.id || '') ? need(await db.from('team_invites').select('id, team_id, role').eq('id', body.id).eq('email', me.email.toLowerCase()).maybeSingle()) : null;
      if (!invite) throw stop('That invitation is no longer open', 404);
      if (action === 'accept') {
        const r = need(await db.rpc('team_join', { p_team: invite.team_id, p_user: me.id, p_role: invite.role }));
        if (r === 'full') throw stop('That team has no free seats. Ask them to make room for you.', 409);
        if (r !== 'ok') throw stop(r === 'in_team' ? 'You are already in a team. Leave it first.' : 'That team no longer exists', 409);
      }
      need(await db.from('team_invites').delete().eq('id', invite.id));
      return await done();
    }

    // someone who opened a team's join link
    if (action === 'peek' || action === 'join') {
      const found = CODE.test(body.code || '') ? need(await db.from('teams').select('id, name').eq('join_code', body.code).maybeSingle()) : null;
      if (!found) throw stop('That team link no longer works. Ask for a new one.', 404);
      const now = need(await db.from('team_members').select('team_id').eq('user_id', me.id).maybeSingle());
      if (action === 'peek') return [200, { team: found.name, member: now?.team_id === found.id, elsewhere: Boolean(now) && now.team_id !== found.id }];
      if (now?.team_id === found.id) return await done();
      if (!me.email_confirmed_at) throw stop('Confirm your email address first', 403);
      const r = need(await db.rpc('team_join', { p_team: found.id, p_user: me.id, p_role: 'member' }));
      if (r === 'full') throw stop('That team has no free seats. Ask them to make room for you.', 409);
      if (r !== 'ok') throw stop(r === 'in_team' ? 'You are already in a team. Leave it first.' : 'That team no longer exists', 409);
      if (me.email) need(await db.from('team_invites').delete().eq('team_id', found.id).eq('email', me.email.toLowerCase()));
      return await done();
    }

    // everything below acts inside the caller's own team
    const mine = need(await db.from('team_members').select('team_id, role').eq('user_id', me.id).maybeSingle());
    if (!mine) throw stop('You are not in a team', 409);
    const team = mine.team_id;
    if (action === 'leave') {
      if (mine.role === 'owner') throw stop('The owner cannot leave. Delete the team instead.', 403);
      need(await db.rpc('team_leave', { p_team: team, p_user: me.id }));
      return await done();
    }
    if (mine.role === 'member') throw stop('Only the team’s admins can do that', 403);

    if (action === 'link' || action === 'newlink' || action === 'nolink') {
      let code = action === 'link' ? need(await db.from('teams').select('join_code').eq('id', team).single()).join_code : null;
      if (action === 'newlink') code = randomBytes(16).toString('base64url');
      if (action !== 'link') need(await db.from('teams').update({ join_code: code }).eq('id', team));
      return [200, { link: code ? `${siteUrl(headers)}/demo?join=${code}` : null }];
    }
    if (action === 'rename') {
      const name = text(body.name, 80);
      if (!name) throw stop('Give your team a name');
      need(await db.from('teams').update({ name }).eq('id', team));
      return await done();
    }
    if (action === 'brand') {
      need(await db.from('teams').update({ brand: cleanBrand(body.brand) }).eq('id', team));
      return await done();
    }
    if (action === 'invite') {
      const emails = [...new Set((Array.isArray(body.emails) ? body.emails : []).map((e) => text(e, 200).toLowerCase()).filter(Boolean))];
      if (!emails.length) throw stop('Add at least one email address');
      if (emails.length > 20) throw stop('Invite up to 20 people at a time');
      if (emails.includes(me.email.toLowerCase())) throw stop('You are already in this team');
      const bad = emails.find((e) => !EMAIL_RE.test(e));
      if (bad) throw stop(`${bad} doesn't look like an email address`);
      const role = body.role === 'admin' ? 'admin' : 'member';
      const now = await view(db, me);
      const open = new Set(now.invites.map((i) => i.email));
      const fresh = emails.filter((e) => !open.has(e));
      const free = now.team.seats - now.members.length - now.invites.length;
      if (fresh.length > free) throw stop(free > 0 ? `You have ${free} free ${free === 1 ? 'seat' : 'seats'} and are inviting ${fresh.length}.` : 'All your seats are taken. Remove someone or add seats first.', 409);
      if (fresh.length) need(await db.from('team_invites').insert(fresh.map((email) => ({ team_id: team, email, role, invited_by: me.id }))));
      // Someone new to Bell gets the branded invitation email. Someone who already
      // has an account sees the invitation in their studio the next time they open it.
      const results = [];
      for (const email of fresh) {
        const { error } = await db.auth.admin.inviteUserByEmail(email, { redirectTo: `${siteUrl(headers)}/demo`, data: { invited_by_name: text(member.profile.display_name, 60), invite_note: `Join ${now.team.name} on Bell Live.` } });
        const has = error && /already/i.test(String(error.message));
        if (error && !has) console.error('Team invite email failed:', error.status, String(error.message).slice(0, 200));
        results.push({ email, sent: error ? (has ? 'account' : 'failed') : 'email' });
      }
      return await done({ results });
    }
    if (action === 'uninvite') {
      if (UUID.test(body.id || '')) need(await db.from('team_invites').delete().eq('id', body.id).eq('team_id', team));
      return await done();
    }
    if (action === 'role' || action === 'remove') {
      const them = UUID.test(body.userId || '') ? need(await db.from('team_members').select('user_id, role').eq('team_id', team).eq('user_id', body.userId).maybeSingle()) : null;
      if (!them) throw stop('That person is not in your team', 404);
      if (them.role === 'owner') throw stop('The owner’s place cannot be changed', 403);
      if (them.user_id === me.id) throw stop('You cannot change your own place', 403);
      if (them.role === 'admin' && mine.role !== 'owner') throw stop('Only the owner can change an admin', 403);
      if (action === 'role') need(await db.from('team_members').update({ role: body.role === 'admin' ? 'admin' : 'member' }).eq('team_id', team).eq('user_id', them.user_id));
      else need(await db.rpc('team_leave', { p_team: team, p_user: them.user_id }));
      return await done();
    }
    if (action === 'delete') {
      if (mine.role !== 'owner') throw stop('Only the owner can delete the team', 403);
      const t = need(await db.from('teams').select('name, billing_status').eq('id', team).single());
      if (['active', 'trialing', 'past_due'].includes(t.billing_status)) throw stop('Cancel the plan first, so you are not charged for a team that is gone.', 409);
      if (text(body.name, 80) !== t.name) throw stop('Type the team’s name to confirm');
      need(await db.from('teams').delete().eq('id', team));
      return await done();
    }
    throw stop('Something went wrong. Try again.');
  } catch (error) {
    if (error.status && !error.code && !error.details) return [error.status, { error: error.message }];
    console.error('Team error', error.code || '', error.message);
    return [502, { error: 'Your team could not be reached. Try again in a minute.' }];
  }
}
