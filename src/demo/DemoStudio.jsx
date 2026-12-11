// Bell Live prep studio. Left: one flowing form on an animated step timeline.
// Right: a live preview of the presentation exactly as guests will see it.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Copy, UsersRound,
  CalendarPlus, CircleDot,
  Bell,
  ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, CircleHelp, CloudCheck, CloudOff, CloudUpload, Contact, FileText, FileUp, Layers,
  LayoutTemplate, Loader2, Package, Play, Plus, Presentation, Rocket, Search, Sparkles, Trash2,
  UserRound, Wand2, X, Target, CircleAlert, Workflow, TrendingUp, Plug, Flag, ListOrdered, NotebookPen,
  Handshake, Gauge, CalendarRange, ClipboardList, Building2, Gift, Type, Hash, BarChart3, Orbit,
  MessageCircleQuestion, ShieldCheck, Megaphone, Pause, Lightbulb, StickyNote, AudioLines, Palette, ChevronDown, Shapes, Tag, Video, PieChart, MailPlus, Circle,
} from 'lucide-react';
import { TEMPLATES, templateById } from './templates';
import {
  createMaterial, deleteDeck, deleteMaterial, getDeck, listDecks, listMaterials, createRoom, postJson,
  saveDeck, uploadMaterialFile,
} from './api';
import { SlidePlayer, SlideThumb } from '../slides/SlidePlayer';
import { cleanMode, pickable, suggestMode } from '../presentation/modes';
import { deriveTheme, themeVars } from '../presentation/theme';
import NotesPicker from './NotesPicker';
import OnboardingGuide from './OnboardingGuide';
import ScheduleModal from './ScheduleModal';
import TeamModal from './TeamModal';
import UpcomingCalls from './UpcomingCalls';
import UploadDeckModal from './UploadDeckModal';
import { useFirstRun } from './firstRun';
import BellLogo from './BellLogo';
import ThemeToggle from './ThemeToggle';
import CollabBadge from './CollabBadge';
import { useAuth } from '../contexts/AuthContext';
import AutoTextarea from './AutoTextarea';
import Combobox from './Combobox';
import CompanyLookup from './CompanyLookup';
import MultiSuggest from './MultiSuggest';
import { GOALS, INDUSTRIES, NOTES, PROBLEMS, ROLES } from './options';
import BuildingAnimation from './BuildingAnimation';
import { usePagePreload } from '../slides/usePagePreload';
import JoinTeam from './JoinTeam';
import RecordingsModal from './RecordingsModal';
import { useRecorder } from './recorder';
import { PlanPill } from './AccountPlan';
import { openConnect } from './connect';
import { CRM_PROVIDERS } from './crmProviders';
import { CrmLogo, CrmLogoStack } from './CrmLogo';
import CueStep, { BriefModal } from './CueStep';
import SelectionBox from './SelectionBox';
import LivePreview from './LivePreview';
import ResultsModal from './ResultsModal';
import { pickAt } from './pick';
import { DRAG_TYPE, addLayer } from './layerFactory';
import { copyDeck, shareDeck, uploadSlidePhoto } from './api';
import { variantOf } from '../presentation/variants';
import { KIND_ICONS } from './cueKinds';
import { cachedBrandKit, loadBrandKit, saveBrandKit, warmLogo } from './brandKit';
import BrandKitModal, { BrandMark } from './BrandKitModal';
import ProfileModal, { Avatar } from './ProfileModal';
import InviteModal from './InviteModal';
import './demo.css';
import { gsap, useGSAP, EASE, DUR, reduced, reveal, pop, magnetic } from './motion';
import './motion-studio.css';

// Once an entrance ends, drop the leftover inline transform so a wrapper never
// becomes the containing block for fixed dropdowns or fights a CSS hover.
const settle = (tween) => {
  if (tween && !reduced()) tween.eventCallback('onComplete', () => gsap.set(tween.targets(), { clearProps: 'transform' }));
  return tween;
};

const TEMPLATE_ICONS = { Presentation, Search, Rocket, Sparkles };
const MATERIAL_ICONS = {
  'Demo deck': Presentation, Offer: Package, Pricing: Tag, Onboarding: ClipboardList, 'Case study': TrendingUp,
  'One-pager': FileText, Notes: StickyNote, Other: FileText,
};
const MODE_ICONS = { sales: Target, analytics: BarChart3, creativity: Palette, data: PieChart, innovation: Rocket, bell: Bell };
// Step 2 shows one group at a time so the card never scrolls.
const PROSPECT_TABS = [
  { id: 'who', label: 'Company', Icon: Building2, keys: ['company', 'industry', 'contact', 'role', 'website'] },
  { id: 'pains', label: 'Problems', Icon: CircleAlert, keys: ['pains'], placeholder: 'Their problems, in their words', options: PROBLEMS },
  { id: 'goals', label: 'Goals', Icon: Target, keys: ['goals'], placeholder: 'What they want to achieve', options: GOALS },
  { id: 'notes', label: 'Notes', Icon: NotebookPen, keys: ['notes'], placeholder: 'Anything else: call notes, objections, who else is joining', options: NOTES },
];
// "plaith.ai" -> "Plaith": the presenter's company name for badges and headers.
const brandName = (url) => {
  const host = String(url || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/)[0];
  const root = host.split('.')[0];
  return root ? root.charAt(0).toUpperCase() + root.slice(1) : '';
};
const initialsOf = (name = '') => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
// Step 3 keeps the documents on top and shows one field at a time below them.
const MATERIAL_TABS = [
  { id: 'sell', label: 'What you sell', Icon: Package, fill: 'product' },
  { id: 'proof', label: 'Proof points', Icon: TrendingUp, fill: 'extra' },
  { id: 'brand', label: 'Brand colors', Icon: Palette, fill: '' },
];
const OUTLINE_ICONS = {
  Target, CircleAlert, Workflow, TrendingUp, Plug, Flag, ListOrdered, NotebookPen, CircleHelp, Handshake,
  Gauge, CalendarRange, ClipboardList, Rocket, Building2, Layers, Gift,
};

// A tiny sketch of each cue's visual, drawn with CSS.
function CueThumb({ cue }) {
  const k = cue.kind;
  return (
    <span className={`bd-thumb k-${k}`} aria-hidden="true">
      {k === 'stat' && <b>{cue.stat?.prefix}{cue.stat?.value ?? ''}{cue.stat?.suffix}</b>}
      {k === 'bars' && (cue.items?.length ? cue.items : [{ value: 1 }, { value: 2 }, { value: 3 }]).slice(0, 5).map((b, i, arr) => {
        const max = Math.max(...arr.map((x) => Number(x.value) || 0), 1);
        return <i key={i} className={b.accent ? 'accent' : ''} style={{ height: `${20 + ((Number(b.value) || 0) / max) * 70}%`, '--i': i }} />;
      })}
      {k === 'flow' && (cue.steps?.length ? cue.steps : [1, 2, 3]).slice(0, 5).map((_, i, arr) => <i key={i} style={{ '--i': i, '--n': arr.length }} />)}
      {k === 'orbit' && <><em /><u /><u className="u2" /><u className="u3" /></>}
      {k === 'cta' && <><em /><em className="r2" /></>}
      {k === 'title' && <><s /><s className="short" /></>}
    </span>
  );
}

const EMPTY_PROSPECT = { company: '', contact: '', role: '', industry: '', website: '', pains: '', goals: '', notes: '', value: '', valueWhy: '' };
// Everything the server can read (see materialBlocks); Keynote, Pages and old
// Office files get a clear how-to-export message instead.
const ACCEPT = '.pdf,.pptx,.docx,.xlsx,.odt,.odp,.ods,.txt,.md,.csv,.tsv,.json,.html,.htm,.rtf,.png,.jpg,.jpeg,.webp,.gif,.key,.pages,.numbers,.ppt,.doc,.xls';

const SAMPLE = {
  prospect: {
    company: 'Northwind Roofing', industry: 'Residential roofing', contact: 'Dana Ortiz', role: 'Head of Sales',
    website: 'northwindroofing.example', pains: 'Reps spend hours a week on manual outreach and the reply rate is under 2 percent.',
    goals: 'Book more roof inspections without hiring another rep.', notes: 'Uses HubSpot. Worried about email deliverability.',
  },
  product: 'AI outreach agents that research each homeowner lead, write a personal email, check quality, and book the inspection on the rep calendar. Two week pilot on the client domain.',
};

const timeAgo = (iso) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
};

// ---------- library ----------

function Library() {
  const navigate = useNavigate();
  const [decks, setDecks] = useState(null);
  const [error, setError] = useState('');
  const firstRun = useFirstRun('studio', decks && decks.length === 0);
  const { currentUser } = useAuth();
  const [kit, setKit] = useState(cachedBrandKit);
  const [kitOpen, setKitOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  // inviting people is the owner's job: the server says whether this account may
  const [inviteStatus, setInviteStatus] = useState(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    postJson('/api/invites', { action: 'status' }).then((st) => { if (alive && st.admin) setInviteStatus(st); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const [resultsFor, setResultsFor] = useState(null);
  const [scheduleFor, setScheduleFor] = useState(null);
  const [calls, setCalls] = useState(0); // goes up when a call is scheduled, so the list reloads
  const [uploadOpen, setUploadOpen] = useState(false);
  const [recordingsOpen, setRecordingsOpen] = useState(false);
  const recorder = useRecorder();
  const saving = recorder.status === 'saving'; // a call just left, still saving its last part
  // the team, if there is one: whose presentations to show, and who runs it
  const [team, setTeam] = useState(null);
  const [teamOpen, setTeamOpen] = useState(false);
  const [scope, setScope] = useState('mine');
  useEffect(() => {
    let alive = true;
    postJson('/api/team', { action: 'get' }).then((t) => { if (alive) setTeam(t); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const teamId = team?.team?.id || null;
  const onTeam = (t) => {
    const changed = (t.team?.id || null) !== teamId;
    setTeam(t);
    if (changed) { setScope('mine'); listDecks().then(setDecks).catch((e) => setError(e.message)); }
  };
  const answerInvite = async (action, id) => {
    try { onTeam(await postJson('/api/team', { action, id })); } catch (e) { setError(e.message); }
  };
  const share = async (d) => {
    const to = d.team_id ? null : teamId;
    try { await shareDeck(d.id, to); setDecks((list) => list.map((x) => (x.id === d.id ? { ...x, team_id: to } : x))); } catch (e) { setError(e.message); }
  };
  const copy = async (d) => {
    try { const made = await copyDeck(d.id); navigate(`/demo/edit/${made.id}`); } catch (e) { setError(e.message); }
  };
  const ownerName = (d) => team?.members?.find((m) => m.id === d.owner_id)?.name || 'A teammate';
  const mineOnly = useMemo(() => decks && decks.filter((d) => d.owner_id === currentUser?.uid || !d.owner_id), [decks, currentUser?.uid]);
  const shownDecks = scope === 'team' ? (decks || []).filter((d) => d.team_id) : mineOnly || [];
  // the guide can open on a given slide (the "Present live" tile opens it on presenting)
  const [guideAt, setGuideAt] = useState('');
  const openGuide = (at = '') => { setGuideAt(at); firstRun.reopen(); };
  const pageRef = useRef(null);
  const newRef = useRef(null);
  const loaded = decks !== null;

  // header and hero rise in once; the primary button leans toward the pointer
  const { contextSafe } = useGSAP(() => {
    settle(reveal('.bd-brand, .bd-header-actions, .bd-hero h1, .bd-hero p', { y: 14, blur: true, stagger: 0.07 }));
    return magnetic(newRef.current);
  }, { scope: pageRef });
  // presentation cards stagger in when the list lands (not on every delete)
  useGSAP(() => {
    const rows = pageRef.current?.querySelectorAll('.bd-list-row');
    if (loaded && rows?.length) settle(reveal(rows, { y: 16, stagger: 0.05, delay: 0.1 }));
  }, { scope: pageRef, dependencies: [loaded] });
  const lift = contextSafe((e) => { if (!reduced()) gsap.to(e.currentTarget, { y: -3, duration: DUR.sm, ease: EASE.soft, overwrite: 'auto' }); });
  const settleRow = contextSafe((e) => { if (!reduced()) gsap.to(e.currentTarget, { y: 0, duration: DUR.sm, ease: EASE.soft, overwrite: 'auto', clearProps: 'transform' }); });

  useEffect(() => { listDecks().then(setDecks).catch((e) => setError(e.message)); }, []);
  // The presenter's brand loads here, well before any deck needs the logo.
  useEffect(() => { loadBrandKit({ email: currentUser?.email }).then(setKit).catch(() => {}); }, [currentUser?.email]);

  const start = async (d) => {
    try { navigate(`/demo/room/${await createRoom(d.prospect?.company || d.title)}?deck=${d.id}`); } catch (e) { setError(e.message); }
  };
  const remove = async (d) => {
    try {
      await deleteDeck(d.id);
      setDecks((list) => list.filter((x) => x.id !== d.id));
    } catch (e) { setError(e.message); }
  };

  return (
    <div className="bd-page" ref={pageRef}>
      <header className="bd-header">
        <div className="bd-brand"><BellLogo size={34} /><span className="bd-brand-name">Bell Live</span></div>
        <div className="bd-header-actions">
          <ThemeToggle />
          <button type="button" className="bd-pill" onClick={() => openGuide()} aria-label="How it works" title="How it works"><CircleHelp size={17} /> <span className="bd-lbl">How it works</span></button>
          <button type="button" className="bd-pill bd-brandkit-pill" onClick={() => setKitOpen(true)} aria-label={kit.logo || kit.website ? 'Your brand' : 'Add your brand'} title={kit.logo || kit.website ? 'Your brand' : 'Add your brand'}><BrandMark kit={kit} /> <span className="bd-lbl">{kit.logo || kit.website ? 'Your brand' : 'Add your brand'}</span></button>
          {(team?.team || team?.canCreate) && <button type="button" className="bd-pill" onClick={() => setTeamOpen(true)} aria-label="Your team" title="Your team"><UsersRound size={17} /> <span className="bd-lbl">Team</span></button>}
          {inviteStatus && <button type="button" className={`bd-pill ${team?.team || team?.canCreate ? 'bd-wide-only' : ''}`} onClick={() => setInviteOpen(true)} aria-label="Invite people" title="Invite people"><MailPlus size={17} /> <span className="bd-lbl">Invite</span></button>}
          <button type="button" className="bd-pill bd-me" onClick={() => setProfileOpen(true)} aria-label="Profile and settings" title="Profile and settings"><Avatar user={currentUser} size={30} /></button>
          <button type="button" ref={newRef} className="bd-pill primary bd-magnetic" onClick={() => navigate('/demo/new')} aria-label="New presentation"><Plus size={17} /> <span className="bd-long">New presentation</span><span className="bd-short">New</span></button>
        </div>
      </header>

      <section className="bd-hero has-actions">
        <div>
          <h1>Your demo presentations</h1>
          <p>One deck per prospect. Present it live with animated slides while you talk.</p>
          <PlanPill />
        </div>
        <div className="rl-hero">
          <button type="button" className="bd-pill" onClick={() => setRecordingsOpen(true)}>{saving ? <><Loader2 className="bd-spin" size={17} /> Saving your recording</> : <><CircleDot size={17} /> Recordings</>}</button>
          <button type="button" className="bd-pill" onClick={() => setUploadOpen(true)}><FileUp size={17} /> Upload a presentation</button>
        </div>
      </section>

      <JoinTeam onJoined={(t) => { onTeam(t); setScope('team'); }} />

      {team?.invites?.length > 0 && !team.team && team.invites.slice(0, 1).map((inv) => (
        <div key={inv.id} className="tm-banner" role="status">
          <UsersRound size={18} aria-hidden="true" />
          <span>You're invited to join <strong>{inv.team}</strong>. Your presentations stay private until you share them.</span>
          <button type="button" className="bd-pill small" onClick={() => answerInvite('decline', inv.id)}>No thanks</button>
          <button type="button" className="bd-pill small primary" onClick={() => answerInvite('accept', inv.id)}>Join</button>
        </div>
      ))}

      {decks && <UpcomingCalls version={calls} decks={decks} onOpen={(c) => navigate(`/demo/room/${encodeURIComponent(c.room)}?deck=${c.deckId}`)} />}

      {/* what is still left to set up; gone once all three are done */}
      {decks && (() => {
        const steps = [
          { id: 'profile', label: 'Your profile', done: Boolean(currentUser?.displayName && currentUser?.company), go: () => setProfileOpen(true) },
          { id: 'brand', label: 'Your brand', done: Boolean(kit.logo || kit.website), go: () => setKitOpen(true) },
          { id: 'deck', label: 'First presentation', done: decks.length > 0, go: () => navigate('/demo/new') },
        ];
        const done = steps.filter((x) => x.done).length;
        if (done === steps.length) return null;
        return (
          <nav className="bd-setup" aria-label="Finish setting up">
            <span className="bd-setup-count">{done} of {steps.length} set up</span>
            {steps.map((x) => (
              <button type="button" key={x.id} className={`bd-setup-step${x.done ? ' is-done' : ''}`} onClick={x.go} aria-label={`${x.label}: ${x.done ? 'done' : 'to do'}`}>
                {x.done ? <Check size={15} aria-hidden="true" /> : <Circle size={15} aria-hidden="true" />} {x.label}
              </button>
            ))}
          </nav>
        );
      })()}

      {error && <p className="bd-error">{error}</p>}
      {!decks && !error && <div className="bd-loading"><Loader2 className="bd-spin" size={22} /></div>}

      {scope === 'mine' && mineOnly && mineOnly.length === 0 && (
        <div className="bd-howto">
          {[
            { Icon: LayoutTemplate, t: 'Pick a template', d: 'Product demo, discovery, pilot, or agency pitch.', go: () => navigate('/demo/new?step=template') },
            { Icon: Contact, t: 'Add your prospect', d: 'Type it in or import it from your CRM.', go: () => navigate('/demo/new?step=prospect') },
            { Icon: Wand2, t: 'Let AI build the deck', d: 'Personalized to what they care about.', go: () => navigate('/demo/new?step=material') },
            { Icon: Play, t: 'Present live', d: 'Send the guest link and go.', go: () => openGuide('present') },
          ].map(({ Icon, t, d, go }, i) => (
            <button type="button" key={t} className="bd-howto-step" style={{ animationDelay: `${i * 0.08}s` }} onClick={go}>
              <span className="bd-howto-icon"><Icon size={18} /></span>
              <strong>{t}</strong>
              <span>{d}</span>
            </button>
          ))}
          <button type="button" className="bd-pill primary" onClick={() => navigate('/demo/new')}><Wand2 size={17} /> Build your first presentation</button>
        </div>
      )}

      {teamId && decks && (
        <div className="bd-modes tm-scope" role="tablist" aria-label="Whose presentations">
          <button type="button" role="tab" aria-selected={scope === 'mine'} className={scope === 'mine' ? 'on' : ''} onClick={() => setScope('mine')}><UserRound size={15} /> Mine</button>
          <button type="button" role="tab" aria-selected={scope === 'team'} className={scope === 'team' ? 'on' : ''} onClick={() => setScope('team')}><UsersRound size={15} /> {team.team.name}</button>
        </div>
      )}
      {scope === 'team' && decks && !shownDecks.length && <p className="tm-empty">Nothing is shared yet. Open Mine and press Share on a presentation to put it here.</p>}

      {decks && shownDecks.length > 0 && (
        <ul className="bd-deck-grid">
          {shownDecks.map((d) => {
            const cues = d.deck?.cues || [];
            // a locked one is only for presenting (the database refuses changes too)
            const own = (!d.owner_id || d.owner_id === currentUser?.uid) && !d.locked;
            return (
              <li key={d.id} className="bd-list-row bd-deck-card bd-gsap-entry" onPointerEnter={lift} onPointerLeave={settleRow}>
                <button type="button" className="bd-deck-thumb" onClick={() => (own ? navigate(`/demo/edit/${d.id}`) : start(d))} aria-label={`${own ? 'Edit' : 'Start'} ${d.title}`}>
                  {cues[0]
                    ? <SlideThumb inputProps={{ cue: cues[0], mode: d.deck?.mode || 'analytics', theme: d.deck?.theme || null, collab: d.deck?.collab || null, index: 0, total: cues.length }} width={420} />
                    : <span className="bd-deck-empty"><Presentation size={26} /></span>}
                  <span className="bd-deck-count">{cues.length} {cues.length === 1 ? 'cue' : 'cues'}</span>
                </button>
                {own && teamId && (
                  <button type="button" className={`tm-share ${d.team_id ? 'is-shared' : ''}`} onClick={() => share(d)} aria-pressed={Boolean(d.team_id)}
                    aria-label={`${d.team_id ? 'Stop sharing' : 'Share'} ${d.title} with ${team.team.name}`} title={d.team_id ? `Everyone in ${team.team.name} can present it. Click to make it private.` : `Let everyone in ${team.team.name} present it`}>
                    <UsersRound size={14} /> <span>{d.team_id ? `Shared with ${team.team.name}` : 'Share with team'}</span>{d.team_id && <X size={14} />}
                  </button>
                )}
                <div className="bd-deck-body">
                  <strong title={d.title}>{d.title}</strong>
                  <span>{[d.locked ? 'Locked' : own ? templateById(d.template).name : `By ${ownerName(d)}`, d.prospect?.company, timeAgo(d.updated_at)].filter(Boolean).join(' · ')}</span>
                </div>
                <div className="bd-deck-actions">
                  <button type="button" className="bd-pill small primary" onClick={() => start(d)}><Play size={15} /> Start demo</button>
                  {own
                    ? <button type="button" className="bd-pill small" onClick={() => navigate(`/demo/edit/${d.id}`)}>Edit</button>
                    : !d.locked && <button type="button" className="bd-pill small" onClick={() => copy(d)} title="Make your own copy to change"><Copy size={14} /> Copy</button>}
                  <button type="button" className="bd-icon" aria-label={`Schedule a call with ${d.title}`} title="Schedule a call and invite guests" onClick={() => setScheduleFor(d)} disabled={!cues.length}><CalendarPlus size={16} /></button>
                  <button type="button" className="bd-icon" aria-label={`Results for ${d.title}`} title="Votes and bookings from your calls" onClick={() => setResultsFor(d)}><BarChart3 size={16} /></button>
                  {own && <button type="button" className="bd-icon" aria-label={`Delete ${d.title}`} onClick={() => remove(d)}><Trash2 size={16} /></button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {kitOpen && <BrandKitModal kit={kit} onSaved={setKit} onClose={() => setKitOpen(false)} />}
      {profileOpen && <ProfileModal onClose={() => setProfileOpen(false)} onCalendar={() => setCalls((n) => n + 1)} />}
      {scheduleFor && <ScheduleModal deck={scheduleFor} onClose={() => setScheduleFor(null)} onScheduled={() => setCalls((n) => n + 1)} />}
      {teamOpen && team && <TeamModal key={teamId || 'new'} data={team} onChange={onTeam} onClose={() => setTeamOpen(false)} />}
      {recordingsOpen && <RecordingsModal key={recorder.status} onClose={() => setRecordingsOpen(false)} />}
      {uploadOpen && <UploadDeckModal onClose={() => setUploadOpen(false)} onDone={(row) => navigate(`/demo/edit/${row.id}`)} onRemake={() => navigate('/demo/new?step=material')} />}
      {inviteOpen && <InviteModal status={inviteStatus} onClose={() => setInviteOpen(false)} />}
      {resultsFor && <ResultsModal deckId={resultsFor.id} title={resultsFor.prospect?.company || resultsFor.title} onClose={() => setResultsFor(null)} />}
      {firstRun.open && <OnboardingGuide key={guideAt} start={guideAt} onClose={firstRun.close} onStart={() => { firstRun.close(); navigate('/demo/new?sample=1'); }} />}
    </div>
  );
}

// ---------- CRM picker ----------

function CrmPicker({ onPick, onClose }) {
  const [status, setStatus] = useState(null);
  const [active, setActive] = useState(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    const s = await postJson('/api/crm', { action: 'status' });
    setStatus(s);
    setActive((cur) => s.connections.find((c) => c.connectionId === cur?.connectionId) || s.connections[0] || null);
    return s;
  }, []);
  useEffect(() => { refresh().catch((e) => setError(e.message)); }, [refresh]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const connect = async (provider) => {
    setBusy('connect');
    setError('');
    try { if (await openConnect('/api/crm', provider)) await refresh(); } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  const search = useCallback(async (q, conn) => {
    setBusy('search');
    setError('');
    try {
      const { results: r } = await postJson('/api/crm', { action: 'search', query: q, connectionId: conn.connectionId });
      setResults(r);
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  }, []);
  useEffect(() => {
    if (!active) return undefined;
    const t = setTimeout(() => search(query, active), 300);
    return () => clearTimeout(t);
  }, [query, active, search]);

  const pick = async (id) => {
    setBusy(id);
    setError('');
    try {
      const { prospect } = await postJson('/api/crm', { action: 'get', id, connectionId: active.connectionId });
      onPick(prospect, providerName(active.provider));
    } catch (e) { setError(e.message); setBusy(''); }
  };

  const connectedProviders = new Set(status?.connections.map((c) => c.provider));
  const providerOf = (id) => CRM_PROVIDERS.find((p) => p.id === id);
  const providerName = (id) => providerOf(id)?.name || id;

  return createPortal(
    <div className="bd-modal-backdrop" onMouseDown={onClose}>
    <div className="bd-crm modal" role="dialog" aria-modal="true" aria-label="Import from CRM" onMouseDown={(e) => e.stopPropagation()}>
      <div className="bd-crm-head">
        <strong>{active ? <><CrmLogo provider={providerOf(active.provider)} size={24} /> Import from {providerName(active.provider)}</> : 'Import from your CRM'}</strong>
        <button type="button" className="bd-icon" onClick={onClose} aria-label="Close"><X size={15} /></button>
      </div>
      {!status && !error && <div className="bd-loading small"><Loader2 className="bd-spin" size={18} /></div>}
      {status && !status.configured && (
        <div className="bd-crm-off">
          <span className="bd-crm-off-icon"><Plug size={20} /></span>
          <strong>CRM import isn&apos;t set up yet</strong>
          <p className="bd-muted small">Type your prospect&apos;s details for now. It only takes a minute.</p>
          <button type="button" className="bd-pill small primary" onClick={onClose}>Type them in</button>
        </div>
      )}

      {status?.configured && status.connections.length > 1 && (
        <div className="bd-crm-tabs">
          {status.connections.map((c) => (
            <button type="button" key={c.connectionId} className={active?.connectionId === c.connectionId ? 'on' : ''} onClick={() => { setActive(c); setResults([]); }}>
              <CrmLogo provider={providerOf(c.provider)} size={20} /> {providerName(c.provider)}
            </button>
          ))}
        </div>
      )}

      {active && (
        <>
          <div className="bd-crm-search">
            <Search size={15} />
            <input autoFocus placeholder="Search people or companies" value={query} onChange={(e) => setQuery(e.target.value)} />
            {busy === 'search' && <Loader2 className="bd-spin" size={15} />}
          </div>
          <ul className="bd-crm-results">
            {results.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => pick(r.id)} disabled={!!busy && busy !== 'search'}>
                  <span className={`bd-crm-avatar ${r.unnamed ? 'unnamed' : ''}`}>{r.unnamed ? <Building2 size={15} /> : r.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
                  <span className="bd-crm-who"><strong>{r.name}</strong><span>{r.unnamed ? 'Contact without a name' : [r.title, r.company].filter(Boolean).join(' at ')}</span></span>
                  {busy === r.id ? <Loader2 className="bd-spin" size={15} /> : <ChevronRight size={15} />}
                </button>
              </li>
            ))}
            {!busy && results.length === 0 && <li className="bd-muted small bd-crm-none">No contacts found.</li>}
          </ul>
        </>
      )}

      {status?.configured && (
        <div className="bd-crm-providers">
          {!active && <p className="bd-muted small bd-crm-setup">Connect your CRM once and pull any contact into a presentation.</p>}
          {CRM_PROVIDERS.filter((p) => !connectedProviders.has(p.id)).map((p) => (
            <div key={p.id} className="bd-crm-provider">
              <CrmLogo provider={p} size={30} />
              <strong>{p.name}</strong>
              {p.available
                ? <button type="button" className="bd-pill small" onClick={() => connect(p.id)} disabled={busy === 'connect'}>{busy === 'connect' ? <Loader2 className="bd-spin" size={14} /> : null} Connect</button>
                : <span className="bd-soon">Coming soon</span>}
            </div>
          ))}
        </div>
      )}
      {error && <p className="bd-error">{error}</p>}
    </div>
    </div>,
    document.body,
  );
}

// ---------- step wizard ----------

const STEP_META = [
  { Icon: LayoutTemplate, title: 'Choose a template', short: 'Template', hint: () => 'Pick the kind of call' },
  { Icon: UserRound, title: 'Who are you presenting to?', short: 'Prospect', hint: (d) => (d[2] ? 'Looks good' : 'Company is required') },
  { Icon: Package, title: 'Your material', short: 'Material', hint: (d) => (d[4] ? 'Deck built' : 'Pick or upload, then build') },
  { Icon: Layers, title: 'Review your cues', short: 'Cues', hint: (d) => (d[4] ? 'Switch cues with the numbers' : 'Build the deck first') },
];
const STEP_IDS = ['template', 'prospect', 'material', 'cues'];
const PrevIcon = ArrowUp;
const NextIcon = ArrowDown;

function Stepper({ done, current, onJump }) {
  const ref = useRef(null);
  // the node you land on springs its icon in
  useGSAP(() => {
    const icon = ref.current?.querySelector('li.active .bd-node > svg');
    if (icon) pop(icon, { from: 0.5, duration: 0.6 });
  }, { scope: ref, dependencies: [current] });
  return (
    <ol className="bd-stepper" ref={ref}>
      {STEP_META.map(({ Icon, short }, i) => {
        const isDone = done[i + 1];
        return (
          <li key={short} className={`${isDone ? 'done' : ''} ${i === current ? 'active' : ''}`}>
            <button type="button" onClick={() => onJump(i)} aria-label={`Step ${i + 1}: ${short}`} aria-current={i === current ? 'step' : undefined}>
              <span className="bd-node">
                <Icon size={16} />
                {isDone && <span className="bd-node-check"><Check size={9} strokeWidth={3} /></span>}
              </span>
              <span className="bd-stepper-label">{short}</span>
            </button>
            {i < STEP_META.length - 1 && <span className="bd-line"><span className="bd-line-fill" /></span>}
          </li>
        );
      })}
    </ol>
  );
}

// ---------- presenter notes ----------

const NOTE_RULES = [
  { test: /\?|^ask\b|^find out|^check whether/i, Icon: MessageCircleQuestion, tone: 'ask' },
  { test: /\b(confirm|verify|double.check|check)\b/i, Icon: ShieldCheck, tone: 'check' },
  { test: /\b(stress|emphasi[sz]e|highlight|point out|make clear)\b/i, Icon: Megaphone, tone: 'say' },
  { test: /\b(pause|stop|wait|let .* sit)\b/i, Icon: Pause, tone: 'pause' },
];

function NotesCard({ cue, index }) {
  if (!cue) return null;
  const sentences = (cue.notes || '').split(/(?<=[.!?])\s+(?=[A-Z])|\n+/).map((t) => t.trim()).filter(Boolean);
  const Icon = KIND_ICONS[cue.kind] || Type;
  return (
    <section className="bd-notes" aria-label="Presenter notes">
      <header>
        <span className="bd-notes-icon"><StickyNote size={15} /></span>
        <strong>Your notes</strong>
        <span className="bd-notes-cue"><Icon size={12} /> Cue {index + 1}</span>
      </header>
      {sentences.length ? (
        <ul>
          {sentences.map((t, i) => {
            const rule = NOTE_RULES.find((r) => r.test.test(t)) || { Icon: Lightbulb, tone: 'tip' };
            return <li key={i} className={`tone-${rule.tone}`} style={{ '--i': i }}><span><rule.Icon size={14} /></span>{t}</li>;
          })}
        </ul>
      ) : <p className="bd-muted small">No notes for this cue.</p>}
      {cue.keywords?.length > 0 && (
        <div className="bd-notes-say">
          <AudioLines size={13} /> Say to advance:
          {cue.keywords.map((k) => <em key={k}>{k}</em>)}
        </div>
      )}
    </section>
  );
}

// ---------- preview ----------

function Swatches({ colors = [] }) {
  return <span className="bd-swatches">{colors.slice(0, 4).map((c) => <i key={c} style={{ background: c }} title={c} />)}</span>;
}

function Preview({ cues, selected, setSelected, template, busy, theme, mode, setMode, suggestedId, why, collab, headerLeft, chrome, picks = [], onPick, onLook }) {
  usePagePreload(cues, selected);
  const frameRef = useRef(null);
  // drop pieces from the Design tab's Add row (or a photo file) onto the slide
  const [dropping, setDropping] = useState(false);
  const canDrop = (e) => e.dataTransfer.types.includes(DRAG_TYPE) || e.dataTransfer.types.includes('Files');
  const onDragOver = (e) => { if (!cue || busy || !canDrop(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setDropping(true); };
  const onDrop = async (e) => {
    setDropping(false);
    if (!cue || busy || !canDrop(e)) return;
    e.preventDefault();
    const root = frameRef.current?.querySelector('.bd-slide-click [data-template], .bd-slide-click [data-variant]');
    if (!root) return;
    const r = root.getBoundingClientRect();
    const k = r.width / 1700;
    const at = { cx: (e.clientX - r.left) / k, cy: (e.clientY - r.top) / k };
    const type = e.dataTransfer.getData(DRAG_TYPE);
    const file = [...(e.dataTransfer.files || [])].find((f) => f.type.startsWith('image/'));
    let made = null;
    if (type) made = addLayer(cue.look, type, at);
    else if (file) {
      try { made = addLayer(cue.look, 'image', { ...at, photo: await uploadSlidePhoto(file) }); } catch { made = null; }
    }
    if (made?.look) { onLook(made.look); if (made.piece) onPick(made.piece); }
  };
  const cue = cues[selected];
  // the preview always shows the slide the way guests see it in the call
  const view = 'call';
  // click-to-customize: the piece under the pointer opens in the cue card's Design tab
  const openCustomize = (e) => {
    if (e.target.closest('button, a, input, label')) return;
    // the player lays a click surface over the slide, so look underneath the pointer
    onPick(pickAt(e.clientX, e.clientY, { deep: e.detail > 1 }), { add: e.shiftKey, deep: e.detail > 1 });
  };
  const colors = { primary: theme.primary, accent: theme.accent, secondary: theme.secondary };
  const slideProps = (c, i, extra = {}) => ({
    cue: c, mode, theme: colors, collab, index: i, total: cues.length,
    header: { left: headerLeft, page: String(i + 1).padStart(2, '0') }, ...extra,
  });
  // Fade a strip edge only when more slides are hidden past it, and keep the
  // selected slide fully in view (scrolls the strip itself, never the page).
  const stripRef = useRef(null);
  const [fade, setFade] = useState('');
  const updateFade = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    const l = el.scrollLeft > 2;
    const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setFade(`${l ? 'fade-l' : ''} ${r ? 'fade-r' : ''}`.trim());
  }, []);
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return undefined;
    updateFade();
    const ro = new ResizeObserver(updateFade);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateFade, cues.length]);
  useEffect(() => {
    const el = stripRef.current;
    const item = el?.children[selected];
    if (!el || !item) return;
    const pad = 24;
    const left = item.offsetLeft - el.offsetLeft;
    if (left - pad < el.scrollLeft) el.scrollTo({ left: Math.max(0, left - pad), behavior: 'smooth' });
    else if (left + item.offsetWidth + pad > el.scrollLeft + el.clientWidth) el.scrollTo({ left: left + item.offsetWidth + pad - el.clientWidth, behavior: 'smooth' });
  }, [selected]);

  // ---- motion ----
  const previewRef = useRef(null);
  const idsKey = cues.map((c, i) => c.id || i).join('|');
  const prevIds = useRef(null);
  const prevMode = useRef(mode);
  // the slide crossfades on a cue switch. Opacity only: the frame keeps its
  // geometry so SelectionBox math is never thrown off.
  useGSAP(() => {
    const el = previewRef.current?.querySelector('.bd-slide-click');
    if (!el || reduced()) return;
    gsap.fromTo(el, { opacity: 0.3 }, { opacity: 1, duration: DUR.md, ease: EASE.soft, overwrite: 'auto', clearProps: 'opacity' });
  }, { scope: previewRef, dependencies: [selected, busy] });
  // thumbnails: the whole strip staggers in when a deck lands, a new cue pops.
  // Animates the `scale` property through --m-s so the CSS hover lift still works.
  useGSAP(() => {
    const before = prevIds.current;
    const ids = idsKey ? idsKey.split('|') : [];
    prevIds.current = ids;
    const thumbs = stripRef.current ? [...stripRef.current.children] : [];
    const fresh = before?.length ? thumbs.filter((_, i) => !before.includes(ids[i])) : thumbs;
    if (fresh.length && !reduced()) {
      gsap.fromTo(fresh, { '--m-s': 0.78, autoAlpha: 0 }, { '--m-s': 1, autoAlpha: 1, duration: 0.55, ease: EASE.spring, stagger: 0.04, clearProps: 'opacity,visibility' });
    }
    return () => { prevIds.current = before; };
  }, { scope: previewRef, dependencies: [idsKey] });
  // the value you pick gets a small spring on its icon
  useGSAP(() => {
    const before = prevMode.current;
    prevMode.current = mode;
    const icon = previewRef.current?.querySelector('.bd-modes button.on > svg');
    if (before !== mode && icon) pop(icon, { from: 0.5 });
    return () => { prevMode.current = before; };
  }, { scope: previewRef, dependencies: [mode] });

  return (
    <aside className="bd-preview-col" ref={previewRef}>
      <div className="bd-preview-bar">
        <div className="bd-modes" role="radiogroup" aria-label="What they value">
          <span className="bd-modes-label" title={why || 'What this buyer cares about most. It sets the deck style and story.'}>They value{why ? <Sparkles size={11} aria-label={why} /> : null}</span>
          {pickable(mode, cues).map((m) => {
            const Icon = MODE_ICONS[m.id];
            return (
              <button type="button" key={m.id} role="radio" aria-checked={mode === m.id} className={mode === m.id ? 'on' : ''} onClick={() => setMode(m.id)} aria-label={m.label} title={`${m.blurb}. ${m.style} style.${suggestedId === m.id ? ' Suggested for this prospect.' : ''}`}>
                <Icon size={14} /> <span className="bd-lbl">{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      {/* outline the piece being styled */}
      {picks.length > 0 && <style>{picks.filter((p) => /^[a-z0-9-]+$/.test(p.part)).map((p) => `.bd-slide-click [data-part="${p.part}"] { outline-color: rgba(124, 58, 237, 0.9) !important; }`).join('\n')}</style>}
      {/* is-empty: the flow outline placeholder, hidden on phones (demo.css) until there are cues */}
      <div className={`bd-preview ${view}${!cue && !busy ? ' is-empty' : ''}`} style={themeVars(theme)}>
        <div className={`bd-preview-frame ${dropping ? 'dropping' : ''}`} ref={frameRef} onDragOver={onDragOver} onDragLeave={() => setDropping(false)} onDrop={onDrop}>
          {cue && !busy && (
            <div className="bd-slide-click" data-customizable onClick={openCustomize}>
              <SlidePlayer playKey={`${cue.id}-${selected}-${mode}-${view}-${cue.kind}-${variantOf(cue)}-${cue.look?.layers?.length || 0}-${cue.extra?.bare ? 1 : 0}`} inputProps={slideProps(cue, selected, view === 'call' ? { layout: 'call', chrome } : {})} />
            </div>
          )}
          {cue && !busy && picks.length > 0 && (
            <SelectionBox frameRef={frameRef} pieces={picks} look={cue.look} onLook={onLook} onClear={() => onPick(null)}
              onDeep={(x, y) => { const p = pickAt(x, y, { deep: true }); if (p) onPick(p, { deep: true }); }}
              onShiftPick={(x, y) => { const p = pickAt(x, y); if (p) onPick(p, { add: true }); }} />
          )}
          {busy && <BuildingAnimation />}
          {!cue && !busy && (
            <div className="bd-preview-empty" key={template.id}>
              {collab ? <CollabBadge collab={collab} size="md" /> : <span className="bd-tag">{template.name}</span>}
              <strong>How this presentation will flow</strong>
              <ol className="bd-outline" style={{ '--n': template.outline.length }}>
                {template.outline.map(([icon, label], i) => {
                  const Icon = OUTLINE_ICONS[icon] || Layers;
                  return (
                    <li key={label} className={`ic-${icon}`} style={{ '--i': i }}>
                      <span className="bd-outline-node"><Icon size={18} /></span>
                      <span className="bd-outline-label">{label}</span>
                    </li>
                  );
                })}
              </ol>
              <span className="bd-muted small">Fill in the steps and your real slides appear here</span>
            </div>
          )}
        </div>
      </div>
      {cues.length > 0 && (
        <>
          <div className="bd-preview-nav">
            <button type="button" className="bd-icon" onClick={() => setSelected(Math.max(0, selected - 1))} disabled={selected === 0} aria-label="Previous cue"><ChevronLeft size={16} /></button>
            <div className={`bd-strip ${fade}`} ref={stripRef} onScroll={updateFade}>
            {cues.map((c, i) => (
              <button type="button" key={c.id || i} className={`bd-slide-thumb v2 ${i === selected ? 'on' : ''}`} style={themeVars(theme)}
                onClick={() => setSelected(i)} aria-label={`Slide ${i + 1}: ${c.title}`} aria-current={i === selected ? 'true' : undefined}>
                <SlideThumb inputProps={slideProps(c, i)} width={150} />
                <span className="bd-slide-n">{i + 1}</span>
              </button>
            ))}
            </div>
            <button type="button" className="bd-icon" onClick={() => setSelected(Math.min(cues.length - 1, selected + 1))} disabled={selected === cues.length - 1} aria-label="Next cue"><ChevronRight size={16} /></button>
          </div>
          <NotesCard cue={cues[selected]} index={selected} />
        </>
      )}
    </aside>
  );
}

// ---------- autosave ----------

// The names and logos on the call: the deck's badge and the room title use them.
function people(row, user) {
  const presenterName = user?.displayName || user?.email?.split('@')[0] || 'You';
  // A personal site ("elijahrose.us") reads better as the person's name.
  const siteName = brandName(row.seller?.website);
  const firstName = presenterName.split(/\s+/)[0];
  const personalSite = siteName && firstName.length > 2 && siteName.toLowerCase().startsWith(firstName.toLowerCase());
  const sellerName = user?.company || (personalSite ? presenterName : siteName || firstName);
  // Bell presenting itself has no buyer, so the call shows the deck's name instead of "you for them"
  const prospectName = row.prospect.value === 'bell' ? '' : row.prospect.company?.trim() || '';
  const collab = prospectName ? {
    presenterName,
    presenterPhoto: user?.photoURL || null,
    prospectName,
    prospectLogo: row.prospect.logo || null,
    sellerName,
    sellerLogo: row.seller?.logo || null,
  } : null;
  return { firstName, sellerName, prospectName, collab };
}

// Exactly what a save writes, so two snapshots can be compared before saving.
function deckFields(row, extraText, user) {
  const theme = deriveTheme(row.seller?.brandColors, row.prospect?.brandColors);
  const mode = cleanMode(row.prospect.value) || suggestMode(row.prospect).id;
  return {
    title: row.title || `${row.prospect.company || 'Untitled'} demo`,
    template: row.template,
    brief: row.brief || '',
    prospect: { ...row.prospect, product: row.seller?.product || '', sellerWebsite: row.seller?.website || '', sellerColors: row.seller?.brandColors || [], sellerLogo: row.seller?.logo || '', materialIds: row.materialIds || [], extraText },
    deck: { ...row.deck, mode, theme: theme.custom && mode !== 'bell' ? { primary: theme.primary, accent: theme.accent, secondary: theme.secondary } : null, collab: people(row, user).collab },
  };
}

// A new presentation becomes a saved row the first time it has something real
// in it: a prospect, material, or cues. The template alone is not enough.
function hasContent(row, extraText) {
  const p = row.prospect || {};
  const product = row.seller?.product?.trim();
  const kitProduct = (cachedBrandKit().product || '').trim();
  return Boolean(p.company?.trim() || p.contact?.trim() || row.materialIds?.length || extraText?.trim()
    || (product && product !== kitProduct) || row.deck?.cues?.length);
}

const SAVE_DELAY = 1200;
const RETRY_MS = [2000, 5000, 15000];

// Saves about a second after the last real change. One save runs at a time; a
// save asked for meanwhile waits, then writes whatever changed. A failed save
// retries with backoff, and the local draft keeps the work until one lands.
// States: idle (nothing to save yet), saving, saved, error.
function createAutosave(initialId, setState) {
  const a = { id: initialId || null, sig: null, dirty: false, timer: 0, tries: 0, running: null, live: true, snapshot: null, onSaved: null };
  const show = (s) => { if (a.live) setState(s); };
  const later = (ms) => {
    clearTimeout(a.timer);
    a.timer = setTimeout(() => { a.timer = 0; run().catch(() => {}); }, ms);
  };
  async function run(force = false) {
    clearTimeout(a.timer);
    a.timer = 0;
    while (a.running) await a.running;
    const snap = a.snapshot?.();
    if (!snap) return null;
    if (!a.id && !snap.worth) { show('idle'); return null; }
    if (!a.dirty && !force) return null;
    const sig = JSON.stringify(snap.fields);
    if (a.id && sig === a.sig) {
      a.dirty = false;
      a.tries = 0;
      show('saved');
      return { id: a.id, title: snap.fields.title };
    }
    a.dirty = false;
    show('saving');
    const job = saveDeck(a.id ? { ...snap.fields, id: a.id } : snap.fields).then((data) => {
      const created = !a.id;
      a.id = data.id;
      a.sig = sig;
      a.tries = 0;
      a.onSaved?.(data, created, a.live);
      show(a.dirty ? 'saving' : 'saved');
      return data;
    }, (e) => {
      a.dirty = true;
      if (a.live) {
        later(RETRY_MS[Math.min(a.tries, RETRY_MS.length - 1)]);
        a.tries += 1;
        show('error');
      }
      throw e;
    });
    a.running = job.catch(() => {}).then(() => { a.running = null; });
    return job;
  }
  return {
    bind(snapshot, onSaved) { a.snapshot = snapshot; a.onSaved = onSaved; },
    // a real change: save once the presenter pauses
    touch() { a.dirty = true; show('saving'); later(SAVE_DELAY); },
    // save a waiting change now (page hidden, leaving, Cmd+S)
    flush() { return a.dirty || a.timer ? run() : (a.running || Promise.resolve(null)); },
    // save before going live, even with nothing new, and return the saved row
    saveNow: () => run(true),
    baseline(fields) { a.sig = JSON.stringify(fields); },
    id: () => a.id,
    unsaved: () => a.dirty || Boolean(a.running),
    attach() { a.live = true; },
    // leaving the editor: one last try for a waiting change, no retries after
    detach() {
      a.live = false;
      clearTimeout(a.timer);
      a.timer = 0;
      if (a.dirty) run().catch(() => {});
    },
  };
}

const SAVE_TEXT = { saving: 'Saving...', saved: 'Saved', error: 'Offline, will retry' };
const SAVE_ICON = { saving: CloudUpload, saved: CloudCheck, error: CloudOff };

// ---------- editor ----------

function Editor({ id: routeId, onCreated }) {
  const navigate = useNavigate();
  // The deck this editor opened with. A new deck gets its id from its first
  // save, and the URL follows without remounting (see DemoStudio).
  const [id] = useState(routeId);
  const fileRef = useRef(null);
  const [row, setRow] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [confirmDel, setConfirmDel] = useState('');
  const [extraText, setExtraText] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState(id ? 'saved' : 'idle');
  const [auto] = useState(() => createAutosave(id, setSaveState));
  const [selected, setSelected] = useState(0);
  // undo history (see setCues) and the latest row for it, kept above any early return
  const hist = useRef({ past: [], future: [], last: 0 });
  const liveRow = useRef(null);
  const undoRef = useRef({ undo: () => {}, redo: () => {} });
  // Design tab: the slide piece being styled (null = whole slide), the last one
  // clicked, and a counter that asks the cue card to open its Design tab.
  const [piece, setPiece] = useState(null);
  const [lastPiece, setLastPiece] = useState(null);
  const [designAsk, setDesignAsk] = useState(0);
  // Selection, like a design tool: one piece, several (Shift-click), or a whole
  // group (clicking any member; double-click picks inside it). `piece` is the
  // last one picked, which the Design tab edits when only one is selected.
  const [picks, setPicks] = useState([]);
  const [live, setLive] = useState(false);
  const selectPieces = (p, { add = false, deep = false } = {}) => {
    const look = liveRow.current?.deck?.cues?.[selected]?.look || {};
    const group = !deep && p ? (look.groups || []).find((g) => g.members.some((m) => m.part === p.part)) : null;
    let list = group ? group.members : p ? [p] : [];
    if (add && p) {
      setPicks((cur) => {
        const ids = new Set(cur.map((x) => x.part));
        const allIn = list.every((x) => ids.has(x.part));
        const next = allIn ? cur.filter((x) => !list.some((y) => y.part === x.part)) : [...cur, ...list.filter((x) => !ids.has(x.part))];
        const primary = next[next.length - 1] || null;
        setPiece(primary);
        if (primary) setLastPiece(primary);
        return next;
      });
      return;
    }
    list = list.filter(Boolean);
    setPicks(list);
    const primary = list[list.length - 1] || null;
    setPiece(primary);
    if (primary) setLastPiece(primary);
  };
  const pickPiece = (p, opts) => { selectPieces(p, opts); setDesignAsk((n) => n + 1); };
  useEffect(() => {
    const onKey = (e) => {
      // Cmd/Ctrl+S: changes save on their own; this only saves a waiting one now
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        auto.flush().catch(() => {});
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      if (e.shiftKey) undoRef.current.redo(); else undoRef.current.undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [auto]);
  useEffect(() => { setPiece(null); setLastPiece(null); setPicks([]); }, [selected]);
  const [crmOpen, setCrmOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [researchHint, setResearchHint] = useState(false);
  const [prospectTab, setProspectTab] = useState('who');
  const [materialTab, setMaterialTab] = useState('sell');
  const [importedFrom, setImportedFrom] = useState('');
  const [sellerBrand, setSellerBrand] = useState({ status: 'idle', error: '' });
  const [reading, setReading] = useState({ status: 'idle', error: '', filled: [] });
  const [research, setResearch] = useState({ status: 'idle', error: '', sources: [], filled: [] });
  const { currentUser } = useAuth();
  const firstRun = useFirstRun('studio', !id);
  // ?step=template|prospect|material|cues opens that step (the home screen tiles
  // link here). It wins over the step a saved draft remembers; the draft itself is kept.
  const askedStep = useRef(STEP_IDS.indexOf(new URLSearchParams(window.location.search).get('step')));
  const [stepIdx, setStepIdx] = useState(askedStep.current >= 0 ? askedStep.current : id ? 3 : 0);
  const [hasCrm, setHasCrm] = useState(false);
  const refreshCrm = useCallback(() => {
    postJson('/api/crm', { action: 'status' }).then((s) => setHasCrm(s.connections?.length > 0)).catch(() => setHasCrm(false));
  }, []);
  useEffect(() => { refreshCrm(); }, [refreshCrm]);
  useEffect(() => { listMaterials().then(setMaterials).catch(() => setMaterials([])); }, []);
  const [dir, setDir] = useState('fwd');
  // latest row for async work: research answers arrive while the closer keeps typing
  const rowRef = useRef(null);
  useEffect(() => { rowRef.current = row; });
  // The presenter's brand kit (website, product logo, colors) fills whatever a
  // deck is missing, so the logo is in place before the connections slide.
  // A deck on another website keeps its own logo, looked up once.
  const hasRow = Boolean(row);
  useEffect(() => {
    if (!hasRow) return undefined;
    let live = true;
    const bare = (u) => String(u || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
    const fill = (kit) => setRow((r) => {
      if (!r) return r;
      const s = r.seller || {};
      const site = s.website?.trim();
      if (site && kit.website && bare(site) !== bare(kit.website)) return r;
      const next = {
        ...s,
        website: site || kit.website,
        logo: s.logo || kit.logo,
        brandColors: s.brandColors?.length ? s.brandColors : kit.brandColors,
        product: s.product?.trim() ? s.product : kit.product,
      };
      return JSON.stringify(next) === JSON.stringify(s) ? r : { ...r, seller: next };
    });
    fill(cachedBrandKit());
    loadBrandKit({ email: currentUser?.email }).then((kit) => {
      if (!live) return;
      fill(kit);
      const s = rowRef.current?.seller;
      if (s?.website?.trim() && !s.logo) {
        postJson('/api/demo/brand', { website: s.website })
          .then(({ logo, colors }) => { if (live) setRow((r) => (r ? { ...r, seller: { ...r.seller, logo: r.seller?.logo || logo || '', brandColors: r.seller?.brandColors?.length ? r.seller.brandColors : (colors || []) } } : r)); })
          .catch(() => {});
      }
    }).catch(() => {});
    return () => { live = false; };
  }, [hasRow, currentUser?.email]);
  // What the presenter sets here becomes their brand for the next deck too.
  const sellerKey = row ? JSON.stringify([row.seller?.website || '', row.seller?.logo || '', row.seller?.brandColors || [], row.seller?.product || '']) : '';
  useEffect(() => {
    const s = rowRef.current?.seller;
    warmLogo(s?.logo);
    if (!s?.website?.trim() || !s.logo) return undefined;
    const t = setTimeout(() => { saveBrandKit({ website: s.website, logo: s.logo, brandColors: s.brandColors || [], product: s.product === SAMPLE.product ? '' : s.product || '' }); }, 1200);
    return () => clearTimeout(t);
  }, [sellerKey]);

  // Local draft so a reload (or a code change during development) never loses
  // your place: fields, step, and selected cue come back as they were. It is
  // also the safety net for autosave: a change that never reached the server
  // (offline, tab closed mid-save) is marked unsaved and goes up on reopen.
  const draftKey = `bell-demo-draft:${id || 'new'}`;
  useEffect(() => {
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(draftKey) || 'null'); } catch { /* unavailable */ }
    const restore = (base) => {
      if (draft?.row && (!id || draft.baseUpdatedAt === base?.updated_at)) {
        setRow(draft.row);
        if (askedStep.current < 0 && Number.isInteger(draft.stepIdx)) setStepIdx(draft.stepIdx);
        if (Number.isInteger(draft.selected)) setSelected(draft.selected);
        if (typeof draft.extraText === 'string') setExtraText(draft.extraText);
        if (draft.unsaved) auto.touch();
        return true;
      }
      return false;
    };
    if (!id) {
      if (restore(null)) return;
      const sample = new URLSearchParams(window.location.search).get('sample') === '1';
      setRow({
        title: '', template: TEMPLATES[0].id,
        prospect: sample ? { ...SAMPLE.prospect } : { ...EMPTY_PROSPECT },
        seller: { product: sample ? SAMPLE.product : '' }, deck: { cues: [] }, brief: '',
      });
      return;
    }
    getDeck(id).then((d) => {
      if (!d) throw new Error('That presentation was not found');
      if (d.owner_id && currentUser?.uid && d.owner_id !== currentUser.uid) throw new Error('This is a teammate’s presentation. Go back and choose Copy to make your own.');
      if (d.locked) throw new Error('This presentation is locked, so it can be presented but not edited. Go back and press Start demo.');
      const loaded = { ...d, materialIds: d.prospect?.materialIds || [], prospect: { ...EMPTY_PROSPECT, ...d.prospect }, seller: { product: d.prospect?.product || '', website: d.prospect?.sellerWebsite || '', brandColors: d.prospect?.sellerColors || [], logo: d.prospect?.sellerLogo || '' } };
      // what the server holds, so a change that puts it back needs no save
      auto.baseline(deckFields(loaded, d.prospect?.extraText || '', currentUser));
      if (!restore(d)) { setRow(loaded); setExtraText(d.prospect?.extraText || ''); }
    }).catch((e) => setError(e.message));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // An upload from before slides could move gets its motion the first time it is opened.
  useEffect(() => {
    if (!hasRow) return undefined;
    let live = true;
    (async () => {
      const waiting = (rowRef.current?.deck?.cues || []).filter((c) => c.variant === 'page' && c.extra?.page && !c.extra.pieces);
      if (!waiting.length) return;
      const { addMotion } = await import('./uploadDeck');
      const done = new Map();
      for (const c of waiting) {
        if (!live) return;
        try { done.set(c.extra.page, await addMotion(c.extra)); } catch { /* tried again next time it is opened */ }
      }
      if (!live || !done.size) return;
      setRow((r) => ({ ...r, deck: { ...r.deck, cues: r.deck.cues.map((c) => (c.variant === 'page' && done.has(c.extra?.page) ? { ...c, extra: { ...c.extra, ...done.get(c.extra.page) } } : c)) } }));
      auto.touch();
    })();
    return () => { live = false; };
  }, [hasRow, auto]);
  // drop ?step= once it has been used, so a reload returns to where you left off
  useEffect(() => {
    if (askedStep.current < 0) return;
    const q = new URLSearchParams(window.location.search);
    q.delete('step');
    const rest = q.toString();
    navigate(`${window.location.pathname}${rest ? `?${rest}` : ''}`, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!row) return undefined;
    const t = setTimeout(() => {
      try {
        // keyed by the deck's id once it has one, even before the URL catches up
        localStorage.setItem(`bell-demo-draft:${auto.id() || 'new'}`, JSON.stringify({
          row, stepIdx, selected, extraText, baseUpdatedAt: row.updated_at || null, unsaved: auto.unsaved(),
        }));
      } catch { /* storage full or blocked */ }
    }, 400);
    return () => clearTimeout(t);
  }, [row, stepIdx, selected, extraText, auto]);

  // ---------- autosave wiring ----------
  // The snapshot reads this render's row; the save callback moves a new deck to
  // its own URL. Rebound after every render, before any timer can fire.
  useEffect(() => {
    auto.bind(
      row ? () => ({ fields: deckFields(row, extraText, currentUser), worth: hasContent(row, extraText) }) : null,
      (data, created, live) => {
        if (!created) {
          if (live) setRow((r) => (r ? { ...r, updated_at: data.updated_at } : r));
          return;
        }
        try {
          localStorage.removeItem('bell-demo-draft:new');
          if (!live) {
            localStorage.setItem(`bell-demo-draft:${data.id}`, JSON.stringify({
              row: { ...rowRef.current, id: data.id, updated_at: data.updated_at }, stepIdx, selected, extraText, baseUpdatedAt: data.updated_at,
            }));
          }
        } catch { /* storage full or blocked */ }
        if (!live) return;
        setRow((r) => (r ? { ...r, id: data.id, updated_at: data.updated_at } : r));
        // same editor, same focus: only the address changes
        onCreated?.(data.id);
        navigate(`/demo/edit/${data.id}`, { replace: true });
      },
    );
  });
  // Hidden tab or closing page: save a waiting change now.
  useEffect(() => {
    auto.attach();
    const flush = () => { auto.flush().catch(() => {}); };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      auto.detach();
    };
  }, [auto]);

  // ---------- motion (GSAP) ----------
  const pageRef = useRef(null);
  const startRef = useRef(null);
  const ready = Boolean(row);
  const tabsKey = `${prospectTab}|${materialTab}`;
  const prevTabs = useRef(tabsKey);
  const prevTemplate = useRef(row?.template);
  // Start demo leans toward the pointer
  useGSAP(() => (ready ? magnetic(startRef.current, 0.2) : undefined), { scope: pageRef, dependencies: [ready] });
  // the step's content settles in just behind the wheel turn
  useGSAP(() => {
    const body = pageRef.current?.querySelector('.bd-wheel-body');
    if (!body) return;
    const items = stepIdx === 0 ? body.querySelectorAll('.bd-template')
      : stepIdx < 3 ? body.querySelectorAll(':scope > .bd-research, :scope > .bd-cuetabs, :scope > .bd-mats') : [];
    if (items.length) settle(reveal(items, { y: 0, scale: 0.97, stagger: 0.05, delay: 0.12 }));
  }, { scope: pageRef, dependencies: [stepIdx, ready] });
  // switching a tab springs the chosen tab's icon
  useGSAP(() => {
    const before = prevTabs.current;
    prevTabs.current = tabsKey;
    const icon = pageRef.current?.querySelector('.bd-wheel-body [role="tab"][aria-selected="true"] > svg');
    if (before !== tabsKey && icon) pop(icon, { from: 0.5 });
    return () => { prevTabs.current = before; };
  }, { scope: pageRef, dependencies: [tabsKey] });
  // picking a template springs its icon
  useGSAP(() => {
    const before = prevTemplate.current;
    prevTemplate.current = row?.template;
    const icon = pageRef.current?.querySelector('.bd-template.active .bd-template-icon');
    if (before && before !== row?.template && icon) pop(icon, { from: 0.6 });
    return () => { prevTemplate.current = before; };
  }, { scope: pageRef, dependencies: [row?.template] });

  const template = useMemo(() => templateById(row?.template), [row?.template]);
  if (!row) return <div className="bd-page"><div className="bd-loading">{error ? <p className="bd-error">{error}</p> : <Loader2 className="bd-spin" size={22} />}</div></div>;

  const cues = row.deck?.cues || [];
  const theme = deriveTheme(row.seller?.brandColors, row.prospect?.brandColors);
  // The prospect's values choose the presentation mode; role and industry suggest one.
  const suggestion = suggestMode(row.prospect);
  const mode = cleanMode(row.prospect.value) || suggestion.id;
  const { firstName, sellerName, prospectName, collab } = people(row, currentUser);
  const guestName = row.prospect.contact?.trim().split(/\s+/)[0] || 'Guest';
  const chrome = {
    roomTitle: prospectName ? `${sellerName} for ${prospectName}` : row.title || 'Your demo',
    count: 2, presenterName: firstName, guestName, guestInitials: initialsOf(row.prospect.contact || guestName),
  };
  // every real change goes through here; autosave picks it up
  const touch = () => auto.touch();
  const setProspect = (k, v) => { setRow((r) => ({ ...r, prospect: { ...r.prospect, [k]: v } })); touch(); };
  // Undo history for slide edits, like a design tool: changes within half a
  // second (a drag, a slider) count as one step.
  liveRow.current = row;
  const setCues = (fn) => {
    const h = hist.current;
    const now = Date.now();
    const before = liveRow.current?.deck?.cues;
    if (before && now - h.last > 500) { h.past.push(before); if (h.past.length > 100) h.past.shift(); }
    h.last = now;
    h.future = [];
    setRow((r) => ({ ...r, deck: { ...r.deck, cues: fn(r.deck.cues) } }));
    touch();
  };
  const travel = (from, to) => {
    const h = hist.current;
    const cur = liveRow.current?.deck?.cues;
    const prev = h[from].pop();
    if (!prev || !cur) return;
    h[to].push(cur);
    h.last = 0;
    setRow((r) => ({ ...r, deck: { ...r.deck, cues: prev } }));
    touch();
  };
  const undo = () => travel('past', 'future');
  const redo = () => travel('future', 'past');
  undoRef.current = { undo, redo };
  // choosing a mode by hand drops the research reason that belonged to the old one
  const setValue = (m) => { setRow((r) => ({ ...r, prospect: { ...r.prospect, value: m, valueWhy: m === r.prospect.value ? r.prospect.valueWhy : '' } })); touch(); };
  const valueWhy = row.prospect.value ? row.prospect.valueWhy : (suggestion.reason ? `Suggested from ${suggestion.reason}` : '');

  // Fill only the fields the closer left empty.
  const runResearch = async (base = row.prospect) => {
    setResearch({ status: 'busy', error: '', sources: [], filled: [] });
    try {
      const out = await postJson('/api/demo/research', { prospect: base, offer: row.seller?.product });
      // "empty" is judged when the answer arrives, so anything typed meanwhile is kept
      const live = rowRef.current?.prospect || {};
      const has = (p, k) => Boolean(String(p?.[k] || '').trim());
      const filled = Object.keys(out.prospect).filter((k) => out.prospect[k] && !has(live, k) && !has(base, k));
      setRow((r) => ({
        ...r,
        prospect: { ...r.prospect, ...Object.fromEntries(filled.filter((k) => !has(r.prospect, k)).map((k) => [k, out.prospect[k]])), ...(out.brandColors?.length ? { brandColors: out.brandColors } : {}), ...(out.brandLogo ? { logo: out.brandLogo } : {}), ...(out.value && !r.prospect.value ? { value: out.value, valueWhy: out.valueWhy || '' } : {}) },
      }));
      setResearch({ status: 'done', error: '', sources: out.sources || [], filled });
      touch();
    } catch (e) {
      setResearch({ status: 'idle', error: e.message, sources: [], filled: [] });
    }
  };
  // Material library: every upload is stored once (private bucket), labelled by
  // type, and offered as a pill next time. Selected pills feed the deck build.
  const selectedIds = row.materialIds || [];
  const fillFromMaterial = (m) => {
    const filled = [];
    setRow((r) => {
      if (m.product && !r.seller?.product?.trim()) { filled.push('product'); return { ...r, seller: { ...r.seller, product: m.product } }; }
      return r;
    });
    setExtraText((t) => {
      if (m.extra && !t.trim()) { filled.push('extra'); return m.extra; }
      return t;
    });
    return filled;
  };
  const toggleMaterial = (m) => {
    const on = selectedIds.includes(m.id);
    setRow((r) => {
      const ids = r.materialIds || [];
      return { ...r, materialIds: on ? ids.filter((x) => x !== m.id) : [...ids, m.id].slice(-3) };
    });
    if (!on) setReading({ status: 'done', error: '', filled: fillFromMaterial(m) });
    touch();
  };
  const onFile = async (f) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) { setReading({ status: 'idle', error: 'That file is larger than 20 MB', filled: [] }); return; }
    setReading({ status: 'busy', error: '', filled: [], name: f.name });
    try {
      // upload first, then send only the path: Vercel caps request bodies at 4.5 MB
      const path = await uploadMaterialFile(f);
      const out = await postJson('/api/demo/extract', { material: { name: f.name, path } });
      const m = await createMaterial({
        name: f.name.slice(0, 160), kind: out.kind || 'Other', title: out.title || '', storage_path: path,
        mime: f.type || '', size_bytes: f.size, product: out.product || '', extra: out.extra || '',
      });
      setMaterials((list) => [m, ...list]);
      setRow((r) => ({ ...r, materialIds: [...(r.materialIds || []).filter((x) => x !== m.id), m.id].slice(-3) }));
      setReading({ status: 'done', error: '', filled: fillFromMaterial(m) });
      touch();
    } catch (e) {
      setReading({ status: 'idle', error: e.message, filled: [] });
    }
  };
  const removeMaterial = async (m) => {
    if (confirmDel !== m.id) { setConfirmDel(m.id); setTimeout(() => setConfirmDel((c) => (c === m.id ? '' : c)), 3000); return; }
    setConfirmDel('');
    try {
      await deleteMaterial(m);
      setMaterials((list) => list.filter((x) => x.id !== m.id));
      setRow((r) => ({ ...r, materialIds: (r.materialIds || []).filter((x) => x !== m.id) }));
      if (selectedIds.includes(m.id)) touch();
    } catch (e) { setReading({ status: 'idle', error: e.message, filled: [] }); }
  };
  const pillLabel = (m) => (materials.filter((x) => x.kind === m.kind).length > 1 ? (m.title || m.kind) : m.kind);
  const applyCrm = (p, providerLabel) => {
    const fill = Object.fromEntries(Object.entries(p).filter(([, v]) => v));
    const merged = { ...row.prospect, ...fill };
    setRow((r) => ({ ...r, prospect: { ...r.prospect, ...fill } }));
    setImportedFrom(`${p.contact || p.company} from ${providerLabel}`);
    setCrmOpen(false);
    touch();
    if (merged.company || merged.website) runResearch(merged);
  };
  // notes of an earlier call: only empty fields are filled, and what was said is added under Notes
  const applyNotes = (p, label) => {
    const now = rowRef.current?.prospect || {};
    const has = (k) => Boolean(String(now[k] || '').trim());
    const fill = Object.fromEntries(Object.entries(p).filter(([k, v]) => v && !has(k)));
    if (p.notes && has('notes')) fill.notes = `${now.notes.trim()}\n${p.notes}`.slice(0, 4000);
    setRow((r) => ({ ...r, prospect: { ...r.prospect, ...fill } }));
    setResearch({ status: 'idle', error: '', sources: [], filled: Object.keys(fill) });
    setImportedFrom(label);
    setNotesOpen(false);
    touch();
  };
  const fetchSellerBrand = async (website) => {
    if (!website?.trim()) return;
    setSellerBrand({ status: 'busy', error: '' });
    try {
      const { colors, logo } = await postJson('/api/demo/brand', { website });
      setRow((r) => ({ ...r, seller: { ...r.seller, brandColors: colors?.length ? colors : (r.seller?.brandColors || []), logo: logo || r.seller?.logo || '' } }));
      setSellerBrand({ status: 'done', error: '' });
      touch();
    } catch (e) { setSellerBrand({ status: 'idle', error: e.message }); }
  };
  const aiClass = (k) => (research.filled.includes(k) ? ' ai-filled' : '');

  const done = {
    1: Boolean(row.template),
    2: Boolean(row.prospect.company.trim()),
    3: Boolean(row.seller?.product?.trim() || selectedIds.length),
    4: cues.length > 0,
  };
  const go = (i) => {
    if (i < 0 || i > 3 || i === stepIdx) return;
    setDir(i > stepIdx ? 'fwd' : 'back');
    setStepIdx(i);
    setCrmOpen(false);
  };

  const generate = async () => {
    setBusy('generate');
    setError('');
    try {
      const picked = materials.filter((m) => selectedIds.includes(m.id));
      const mats = picked.map((m) => ({ name: m.name, path: m.storage_path }));
      const out = await postJson('/api/demo/generate', {
        template: { name: template.name, structure: template.structure },
        mode,
        prospect: row.prospect, seller: row.seller, materials: mats, extraText,
      });
      setRow((r) => ({ ...r, title: out.title || r.title, brief: out.brief, deck: out.deck }));
      setSelected(0);
      touch();
      setDir('fwd');
      setStepIdx(3);
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  // Start demo saves first (waiting out any save in flight) so the room opens the latest deck.
  const startDemo = async () => {
    setBusy('start');
    setError('');
    try {
      const data = await auto.saveNow();
      navigate(`/demo/room/${await createRoom(row.prospect.company || data.title)}?deck=${data.id}`);
    } catch (e) { setError(e.message); setBusy(''); }
  };
  // Back to Presentations: save a waiting change first, but never hold the presenter for long.
  const leave = async () => {
    await Promise.race([auto.flush().catch(() => {}), new Promise((r) => { setTimeout(r, 4000); })]);
    navigate('/demo');
  };
  const shownSave = saveState === 'saving' && !auto.id() && !hasContent(row, extraText) ? 'idle' : saveState;
  const SaveIcon = SAVE_ICON[shownSave];

  const addCue = () => {
    setCues((c) => [...c, { id: `c${Date.now()}`, kind: 'title', eyebrow: '', title: 'New cue', body: '', notes: '', keywords: [] }]);
    setSelected(cues.length);
  };
  const move = (i, d) => {
    if (i + d < 0 || i + d >= cues.length) return;
    setCues((c) => {
      const next = [...c];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });
    setSelected(i + d);
  };

  return (
    <div className="bd-page editor" ref={pageRef}>
      <header className="bd-header sticky">
        <button type="button" className="bd-pill bd-back-pill" onClick={leave} aria-label="Presentations" title="Presentations"><ChevronLeft size={17} /> <span className="bd-lbl">Presentations</span></button>
        <input className="bd-title-input" placeholder="Name this presentation" value={row.title} onChange={(e) => { setRow((r) => ({ ...r, title: e.target.value })); touch(); }} />
        <div className="bd-header-actions">
          {/* autosave status: quiet text on desktop, an icon on phones; the live region speaks it */}
          {SaveIcon && (
            <span className={`bd-save-status ${shownSave}`} aria-hidden="true" title={shownSave === 'error' ? 'Could not save. Your changes are kept on this device and will save when the connection is back.' : SAVE_TEXT[shownSave]}>
              <SaveIcon size={16} /><span className="bd-save-text">{SAVE_TEXT[shownSave]}</span>
            </span>
          )}
          <span className="bd-sr-only" role="status" aria-live="polite">{SAVE_TEXT[shownSave] || ''}</span>
          <ThemeToggle />
          <button type="button" className="bd-pill" onClick={firstRun.reopen} aria-label="Guide" title="Guide"><CircleHelp size={17} /> <span className="bd-lbl">Guide</span></button>
          <button type="button" className="bd-pill" onClick={() => { selectPieces(null); setLive(true); }} disabled={!cues.length} title="See the deck full screen, exactly as guests will, before you start" aria-label="Preview">
            <Presentation size={15} /> <span className="bd-lbl">Preview</span>
          </button>
          <button type="button" ref={startRef} className="bd-pill primary bd-magnetic" onClick={startDemo} disabled={!!busy || !cues.length} aria-label="Start demo" title="Start demo">
            {busy === 'start' ? <Loader2 className="bd-spin" size={15} /> : <Play size={15} />} <span className="bd-lbl">Start demo</span>
          </button>
        </div>
      </header>
      {live && cues.length > 0 && (
        <LivePreview cues={cues} start={selected} onClose={() => setLive(false)} onStart={() => { setLive(false); startDemo(); }}
          slideProps={(c, n) => ({ cue: c, mode, theme: { primary: theme.primary, accent: theme.accent, secondary: theme.secondary }, collab, index: n, total: cues.length, layout: 'call', chrome })} />
      )}

      <div className="bd-split">
        <div className="bd-wizard">
          <Stepper done={done} current={stepIdx} onJump={go} />
          <div className="bd-wheel">
            {stepIdx > 0 && (
              <button type="button" className="bd-wheel-peek prev" key={`p${stepIdx}`} onClick={() => go(stepIdx - 1)}>
                <PrevIcon size={15} /> {STEP_META[stepIdx - 1].title}
              </button>
            )}
            <section className={`bd-wheel-card ${dir}`} key={stepIdx}>
              <div className="bd-step-head">
                <div>
                  <span className="bd-step-n">Step {stepIdx + 1} of 4</span>
                  <h2>{STEP_META[stepIdx].title}</h2>
                </div>
                {stepIdx === 3 && row.brief && (
                  <button type="button" className="bd-pill small bd-crm-btn" onClick={() => setBriefOpen(true)}><Sparkles size={15} /> Assistant brief</button>
                )}
                {stepIdx === 1 && (
              <div className="bd-crm-anchor bd-prospect-actions">
                <button type="button" className="bd-pill small bd-crm-btn" onClick={() => setCrmOpen((o) => !o)} aria-label="Import from CRM"><CrmLogoStack size={24} /> <span className="bd-lbl-long">Import from CRM</span><span className="bd-lbl-short">Import</span></button>
                <button type="button" className="bd-pill small bd-notes-btn" onClick={() => setNotesOpen(true)} aria-label="Import meeting notes" title="Bring in an earlier call from Fireflies, Fathom or Granola"><NotebookPen size={15} /> <span className="bd-lbl-long">Import notes</span></button>
                {/* one tap: AI researches the company or website and fills the rest */}
                <button type="button" className="bd-pill small primary bd-fill-ai" disabled={research.status === 'busy'}
                  title="Type a company or website, then let AI fill in the rest"
                  onClick={() => (row.prospect.company.trim() || row.prospect.website.trim() ? runResearch() : setResearchHint(true))}>
                  {research.status === 'busy' ? <Loader2 size={15} className="bd-spin" /> : <Sparkles size={15} />}
                  {research.status === 'busy' ? 'Filling' : research.status === 'done' ? 'Fill again' : 'Fill with AI'}
                </button>
                {notesOpen && <NotesPicker onClose={() => setNotesOpen(false)} onPick={applyNotes} />}
                {crmOpen && (
                  <CrmPicker onClose={() => { setCrmOpen(false); refreshCrm(); }} onPick={applyCrm} />
                )}
              </div>
                )}
              </div>
              <div className={`bd-wheel-body${stepIdx > 0 ? ' fill' : ''}`}>
          {stepIdx === 0 && (<>
            <div className="bd-templates">
              {TEMPLATES.map((t) => {
                const Icon = TEMPLATE_ICONS[t.icon] || Presentation;
                return (
                  <button type="button" key={t.id} className={`bd-template ${row.template === t.id ? 'active' : ''}`}
                    onClick={() => { if (t.id === row.template) return; setRow((r) => ({ ...r, template: t.id })); touch(); }}>
                    <span className="bd-template-icon"><Icon size={16} /></span>
                    <span className="bd-template-text"><strong>{t.name}</strong><span>{t.blurb}</span></span>
                  </button>
                );
              })}
            </div>
          </>)}

          {stepIdx === 1 && (<>
            {importedFrom && <p className="bd-imported"><Check size={14} /> Imported {importedFrom}.</p>}
            {research.status === 'busy' && <p className="bd-research-line"><Search size={14} className="bd-scan" /> Researching {row.prospect.website || row.prospect.company}, about 30 seconds</p>}
            {research.status === 'done' && <p className="bd-research-line done"><Check size={14} /> Filled {research.filled.length} field{research.filled.length === 1 ? '' : 's'} from the web. Check the highlighted ones before the call.</p>}
            {researchHint && research.status !== 'busy' && !(row.prospect.company.trim() || row.prospect.website.trim()) && <p className="bd-research-line">Type a company or website below, then tap Fill with AI.</p>}
            {research.error && <p className="bd-error">{research.error}</p>}
            <div className="bd-cuetabs" role="tablist" aria-label="Prospect details">
              {PROSPECT_TABS.map((t) => (
                <button type="button" key={t.id} role="tab" aria-selected={prospectTab === t.id} className={prospectTab === t.id ? 'on' : ''} onClick={() => setProspectTab(t.id)} aria-label={t.label} title={t.label}>
                  <t.Icon size={14} /> <span className="bd-lbl">{t.label}</span>
                  {prospectTab !== t.id && research.filled?.some((k) => t.keys.includes(k)) && <span className="bd-tab-dot" aria-label="Filled by AI" />}
                </button>
              ))}
            </div>
            {prospectTab === 'who' ? (
              <div className="bd-tabpanel" key="who">
                <div className="bd-row">
                  <CompanyLookup className={aiClass('company')} value={row.prospect.company} onChange={(v) => setProspect('company', v)} onPick={applyCrm} enabled={hasCrm} />
                  <Combobox className={aiClass('industry')} placeholder="Industry" value={row.prospect.industry} onChange={(v) => setProspect('industry', v)} options={INDUSTRIES} />
                </div>
                <div className="bd-row">
                  <input className={`bd-input${aiClass('contact')}`} placeholder="Contact name" value={row.prospect.contact} onChange={(e) => setProspect('contact', e.target.value)} />
                  <Combobox className={aiClass('role')} placeholder="Their role" value={row.prospect.role} onChange={(v) => setProspect('role', v)} options={ROLES} />
                </div>
                <input className={`bd-input${aiClass('website')}`} placeholder="Website" value={row.prospect.website} onChange={(e) => setProspect('website', e.target.value)} />
              </div>
            ) : PROSPECT_TABS.filter((t) => t.id === prospectTab).map((t) => (
              <div className="bd-tabpanel one" key={t.id}>
                <MultiSuggest rows={3} className={aiClass(t.id)} placeholder={t.placeholder} value={row.prospect[t.id]} onChange={(v) => setProspect(t.id, v)} options={t.options} />
              </div>
            ))}
            {/* phones only (demo.css): the "They value" picker lives here instead of above the card */}
            <div className="bd-valuefield">
              <span className="bd-valuefield-label" id="bd-valuefield-label">What do they value most?</span>
              <div className="bd-valuefield-opts" role="radiogroup" aria-labelledby="bd-valuefield-label">
                {pickable(mode, cues).map((m) => {
                  const Icon = MODE_ICONS[m.id];
                  return (
                    <button type="button" key={m.id} role="radio" aria-checked={mode === m.id} className={mode === m.id ? 'on' : ''} onClick={() => setValue(m.id)} title={`${m.blurb}. ${m.style} style.`}>
                      <Icon size={14} /> {m.label}
                    </button>
                  );
                })}
              </div>
              {valueWhy && <span className="bd-muted small bd-valuefield-why"><Sparkles size={12} /> {valueWhy}</span>}
            </div>
          </>)}

          {stepIdx === 2 && (<>
            <input ref={fileRef} type="file" accept={ACCEPT} hidden onChange={(e) => onFile(e.target.files?.[0] || null)} />
            <div className="bd-mats">
              <div className="bd-mat-pills" role="group" aria-label="Your saved material">
                {materials.map((m) => {
                  const on = selectedIds.includes(m.id);
                  const Icon = MATERIAL_ICONS[m.kind] || FileText;
                  return (
                    <span key={m.id} className={`bd-mat ${on ? 'on' : ''}`} title={`${m.title || m.kind}  (${m.name})`}>
                      <button type="button" className="bd-mat-main" onClick={() => toggleMaterial(m)} aria-pressed={on}>
                        <Icon size={15} /> {pillLabel(m)} {on && <Check size={14} />}
                      </button>
                      <button type="button" className={`bd-mat-x ${confirmDel === m.id ? 'confirm' : ''}`} onClick={() => removeMaterial(m)} aria-label={`Delete ${m.name}`}>
                        {confirmDel === m.id ? 'Delete?' : <X size={12} />}
                      </button>
                    </span>
                  );
                })}
                <button type="button" className="bd-pill small bd-mat-add" onClick={() => fileRef.current?.click()} disabled={reading.status === 'busy'}>
                  {reading.status === 'busy' ? <Loader2 className="bd-spin" size={15} /> : <FileUp size={15} />} {materials.length ? 'Upload more' : 'Upload a deck or doc'}
                </button>
              </div>
              <span className="bd-muted small">{materials.length ? 'Tap a document to use it for this deck. ' : ''}PDF, PowerPoint, Word, Excel, text or images, up to 20 MB.</span>
            </div>
            {reading.status === 'busy' && <p className="bd-reading"><Loader2 className="bd-spin" size={14} /> Reading {reading.name} and saving it to your material</p>}
            {reading.status === 'done' && reading.filled.length > 0 && <p className="bd-reading done"><Sparkles size={14} /> Filled from your material. Edit anything that is off.</p>}
            {reading.error && <p className="bd-error">{reading.error}</p>}
            <div className="bd-cuetabs" role="tablist" aria-label="Your material">
              {MATERIAL_TABS.map((t) => (
                <button type="button" key={t.id} role="tab" aria-selected={materialTab === t.id} className={materialTab === t.id ? 'on' : ''} onClick={() => setMaterialTab(t.id)} aria-label={t.label} title={t.label}>
                  <t.Icon size={14} /> <span className="bd-lbl">{t.label}</span>
                  {materialTab !== t.id && t.fill && reading.filled.includes(t.fill) && <span className="bd-tab-dot" aria-label="Filled by AI" />}
                </button>
              ))}
            </div>
            {materialTab === 'sell' && (
              <div className="bd-tabpanel one" key="sell">
                <AutoTextarea className={`bd-input${reading.filled.includes('product') ? ' ai-filled' : ''}`} rows={3} placeholder="What you are selling, the offer, pricing you are happy to share"
                  value={row.seller?.product || ''} onChange={(e) => { setRow((r) => ({ ...r, seller: { ...r.seller, product: e.target.value } })); touch(); }} />
              </div>
            )}
            {materialTab === 'proof' && (
              <div className="bd-tabpanel one" key="proof">
                <AutoTextarea className={`bd-input${reading.filled.includes('extra') ? ' ai-filled' : ''}`} rows={3} placeholder="Extra context (case study numbers, talking points)" value={extraText} onChange={(e) => { setExtraText(e.target.value); touch(); }} />
              </div>
            )}
            {materialTab === 'brand' && (
              <div className="bd-tabpanel" key="brand">
                <div className="bd-brand-row">
                  <input className="bd-input" placeholder="Your company website" value={row.seller?.website || ''}
                    onChange={(e) => { const v = e.target.value; setRow((r) => ({ ...r, seller: { ...r.seller, website: v } })); touch(); }}
                    onBlur={(e) => { if (e.target.value.trim() && !row.seller?.brandColors?.length) fetchSellerBrand(e.target.value); }} />
                  {row.seller?.logo ? <img className="bd-brand-logo" src={row.seller.logo} alt="Your product logo" /> : null}
                  {sellerBrand.status === 'busy' ? <Loader2 className="bd-spin" size={16} />
                    : row.seller?.brandColors?.length ? <Swatches colors={row.seller.brandColors} /> : null}
                  <button type="button" className="bd-pill small" onClick={() => fetchSellerBrand(row.seller?.website)} disabled={!row.seller?.website?.trim() || sellerBrand.status === 'busy'}>
                    <Palette size={14} /> {row.seller?.brandColors?.length ? 'Refresh' : 'Get colors'}
                  </button>
                </div>
                {sellerBrand.error && <p className="bd-error">{sellerBrand.error}</p>}
                <p className="bd-muted small">Your colors are the base of every slide and the prospect's color is the accent. Your logo sits at the centre of the connections slide.</p>
              </div>
            )}
            <button type="button" className="bd-pill primary wide" onClick={generate} disabled={!!busy || !done[2]}>
              {busy === 'generate' ? <Loader2 className="bd-spin" size={17} /> : <Wand2 size={17} />}
              {busy === 'generate' ? 'Building your presentation' : cues.length ? 'Rebuild with AI' : 'Build my presentation with AI'}
            </button>
            {!done[2] && <p className="bd-muted small">Add the prospect's company first so the deck can be personalized.</p>}
          </>)}

          {stepIdx === 3 && (<>
            <CueStep cues={cues} selected={selected} setSelected={setSelected}
              mode={mode} brand={[theme.primary, theme.accent, theme.secondary]} piece={piece} lastPiece={lastPiece} designAsk={designAsk}
              thumbFor={(c, n) => ({ cue: c, mode, theme: { primary: theme.primary, accent: theme.accent, secondary: theme.secondary }, collab, index: n, total: cues.length })}
              onPiece={(p, opts) => selectPieces(p, opts)} picks={picks}
              onChange={(i, next) => setCues((list) => list.map((x, j) => (j === i ? next : x)))}
              onMove={move}
              onUndo={undo} onRedo={redo} canUndo={hist.current.past.length > 0} canRedo={hist.current.future.length > 0}
              onDelete={(i) => { setCues((list) => list.filter((_, j) => j !== i)); setSelected(Math.max(0, i - 1)); }}
              onAdd={addCue} context={{ brief: row.brief, product: row.seller?.product }} />
          </>)}
              </div>
            </section>
            {stepIdx < 3 && (
              <button type="button" className="bd-wheel-peek next" key={`n${stepIdx}`} onClick={() => go(stepIdx + 1)}>
                <NextIcon size={15} /> {STEP_META[stepIdx + 1].title}
              </button>
            )}
          </div>
          {error && (
            <p className="bd-error bd-wizard-error" role="alert">
              <span>{error}</span>
              <button type="button" className="bd-icon" onClick={() => setError('')} aria-label="Dismiss"><X size={14} /></button>
            </p>
          )}
          <div className="bd-wizard-nav">
            <button type="button" className="bd-pill small ghost" onClick={() => go(stepIdx - 1)} disabled={stepIdx === 0}><ChevronLeft size={16} /> Back</button>
            <span className="bd-muted small">{STEP_META[stepIdx].hint(done)}</span>
            {stepIdx < 3 ? (
              <button type="button" className="bd-pill small primary" onClick={() => go(stepIdx + 1)}>Next <ChevronRight size={16} /></button>
            ) : (
              <button type="button" className="bd-pill small primary" onClick={startDemo} disabled={!!busy || !cues.length}><Play size={15} /> Start demo</button>
            )}
          </div>
        </div>

        <Preview cues={cues} selected={Math.min(selected, Math.max(0, cues.length - 1))} setSelected={setSelected} template={template} busy={busy === 'generate'} theme={theme}
          mode={mode} setMode={setValue} suggestedId={suggestion.id}
          picks={picks} onPick={pickPiece}
          onLook={(look) => setCues((list) => list.map((x, j) => { if (j !== selected) return x; const next = { ...x }; if (look) next.look = look; else delete next.look; return next; }))}
          why={valueWhy} collab={collab} headerLeft={prospectName ? `${sellerName} \u00d7 ${prospectName}` : sellerName} chrome={chrome} />
      </div>

      {briefOpen && <BriefModal value={row.brief || ''} onChange={(v) => { setRow((r) => ({ ...r, brief: v })); touch(); }} onClose={() => setBriefOpen(false)} />}
      {firstRun.open && <OnboardingGuide onClose={firstRun.close} onStart={firstRun.close} inEditor />}
    </div>
  );
}

export default function DemoStudio() {
  const { id } = useParams();
  // A deck the open editor just created keeps that editor when the URL moves
  // from /demo/new to /demo/edit/:id, so nothing remounts and focus stays put.
  // The router's location, not window.location: the address bar moves before
  // the router re-renders, and reading it early would flash the library.
  const [born, setBorn] = useState(null);
  const { pathname } = useLocation();
  const isEditor = pathname.startsWith('/demo/new') || Boolean(id);
  // The Plan tab over either page: asked for by the countdown, by the server when
  // a call needs a plan (api.js), or on the way back from Stripe (?plan=1).
  const [plan, setPlan] = useState(() => { const q = new URLSearchParams(window.location.search); return q.get('plan') === '1' ? { paid: q.get('paid') === '1' } : null; });
  const navigate = useNavigate();
  useEffect(() => {
    if (plan) navigate(window.location.pathname, { replace: true });
    const open = () => setPlan({});
    window.addEventListener('bell:plan', open);
    return () => window.removeEventListener('bell:plan', open);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {isEditor ? <Editor key={id && id === born ? 'new' : id || 'new'} id={id} onCreated={setBorn} /> : <Library />}
      {plan && <ProfileModal start="plan" paid={plan.paid} onClose={() => setPlan(null)} />}
    </>
  );
}
