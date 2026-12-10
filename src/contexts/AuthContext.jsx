import React, { createContext, useCallback, useContext, useState, useEffect, useRef } from 'react';
import { supabase } from '../supabase';

const AuthContext = createContext({});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const PROFILE_COLUMNS = {
  displayName: 'display_name',
  photoURL: 'photo_url',
  bio: 'bio',
  location: 'location',
  interests: 'interests',
  favoriteGenres: 'favorite_genres',
  socialHandle: 'social_handle',
  profileTheme: 'profile_theme'
};

const getIdToken = async () => {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error('No user authenticated');
  return data.session.access_token;
};

// Work details that have no column in profiles (company, title, links) live in
// the member's auth metadata, like the brand kit, so they follow them everywhere.
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const link = (v) => {
  const raw = text(v, 300);
  if (!raw) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.toString() : '';
  } catch { return ''; }
};
const cleanWork = (w) => ({
  company: text(w?.company, 80),
  title: text(w?.title, 80),
  links: { website: link(w?.links?.website), linkedin: link(w?.links?.linkedin), booking: link(w?.links?.booking) },
});

// Accounts made before this date used Bell Live before setup and the guides were
// remembered on the account, so they are never introduced to it again.
const KNOWN_BEFORE = Date.parse('2026-12-10T00:00:00Z');
const isKnown = (user) => Date.parse(user.created_at) < KNOWN_BEFORE;

// The guides that open by themselves the first time, and where each is remembered.
const GUIDES = { studio: 'bell_seen_studio_guide', room: 'bell_seen_room_tips' };

// Components read the same user fields they always have (uid, displayName, photoURL, ...)
const toAppUser = (user, profile) => ({
  ...(() => { const w = cleanWork(user.user_metadata?.bell_profile); return { company: w.company || null, title: w.title || null, links: w.links }; })(),
  // invited by email and not through the welcome step yet (name, password, 18+)
  needsWelcome: Boolean(user.invited_at) && !user.user_metadata?.invite_accepted,
  // the first-run setup (name, company, first deck) has been finished or skipped
  onboarded: Boolean(user.user_metadata?.bell_onboarded) || isKnown(user),
  // guides this account has already been shown, on any device
  seen: Object.fromEntries(Object.entries(GUIDES).map(([id, key]) => [id, Boolean(user.user_metadata?.[key]) || isKnown(user)])),
  uid: user.id,
  email: user.email,
  displayName: profile?.display_name || user.user_metadata?.full_name || null,
  photoURL: profile?.photo_url || null,
  bio: profile?.bio || null,
  location: profile?.location || null,
  interests: profile?.interests || null,
  favoriteGenres: profile?.favorite_genres || null,
  socialHandle: profile?.social_handle || null,
  profileTheme: profile?.profile_theme || 'default',
  getIdToken
});

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const loadedUserId = useRef(null);

  // Sign up with email and password
  const signup = async (email, password, displayName) => {
    const { data, error: signupError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName, age_confirmed: true },
        emailRedirectTo: `${window.location.origin}/demo`
      }
    });
    if (signupError) {
      console.error('Signup error:', signupError);
      throw signupError;
    }
    // An address that already has a confirmed account gets no error and no
    // email from Supabase (so sign-up cannot be used to test who has an
    // account). It answers with a user that has no identities; say so instead
    // of telling the person to wait for an email that will never come.
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      const exists = new Error('User already registered');
      exists.code = 'user_already_exists';
      throw exists;
    }
    return data;
  };

  // Sign in with email and password
  const login = async (email, password) => {
    const { data, error: loginError } = await supabase.auth.signInWithPassword({ email, password });
    if (loginError) {
      console.error('Login error:', loginError);
      throw loginError;
    }
    return data;
  };

  // Sign in with Google
  const signInWithGoogle = async () => {
    const { error: googleError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/demo` }
    });
    if (googleError) {
      console.error('Google sign-in error:', googleError);
      throw googleError;
    }
  };

  // Sign out
  const logout = async () => {
    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) {
      console.error('Logout error:', logoutError);
      throw logoutError;
    }
  };

  // Send the reset email; the link returns here and opens the new password form
  const resetPassword = async (email) => {
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/demo`
    });
    if (resetError) {
      console.error('Password reset error:', resetError);
      throw resetError;
    }
  };

  const updatePassword = async (password) => {
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      console.error('Password update error:', updateError);
      throw updateError;
    }
    setPasswordRecovery(false);
  };

  // Update user profile
  const updateUserProfile = async (updates) => {
    if (!currentUser) return;

    const row = {};
    Object.entries(updates).forEach(([key, value]) => {
      if (PROFILE_COLUMNS[key]) row[PROFILE_COLUMNS[key]] = value;
    });

    const { data: updated, error: updateError } = await supabase
      .from('profiles')
      .update(row)
      .eq('id', currentUser.uid)
      .select('id');
    if (updateError) {
      console.error('Profile update error:', updateError);
      throw updateError;
    }
    // an account with no profile row yet (it is normally made at sign-up) gets one now
    if (!updated?.length) {
      const { error: insertError } = await supabase.from('profiles').insert({ id: currentUser.uid, ...row });
      if (insertError) {
        console.error('Profile insert error:', insertError);
        throw insertError;
      }
    }

    setCurrentUser((prevUser) => ({ ...prevUser, ...updates }));
  };

  // Save the whole account card: name and photo (profiles row), then company,
  // title and links (auth metadata)
  const updateAccount = async ({ displayName, photoURL, company, title, links }) => {
    if (!currentUser) return;
    await updateUserProfile({ displayName: text(displayName, 60) || null, photoURL: photoURL || null });
    const work = cleanWork({ company, title, links });
    const { error: metaError } = await supabase.auth.updateUser({ data: { bell_profile: work } });
    if (metaError) {
      console.error('Account update error:', metaError);
      throw metaError;
    }
    setCurrentUser((prevUser) => ({ ...prevUser, company: work.company || null, title: work.title || null, links: work.links }));
  };

  // An invited person's first visit: they choose a password, give their name and
  // confirm they are 18 or over. Then the studio opens.
  const completeInvite = async ({ displayName, password }) => {
    if (!currentUser) return;
    const name = text(displayName, 60);
    const { error: passError } = await supabase.auth.updateUser({ password, data: { display_name: name, invite_accepted: true } });
    if (passError) throw passError;
    const row = { display_name: name, age_confirmed_at: new Date().toISOString() };
    const { data: updated, error: rowError } = await supabase.from('profiles').update(row).eq('id', currentUser.uid).select('id');
    if (rowError) throw rowError;
    if (!updated?.length) {
      const { error: insertError } = await supabase.from('profiles').insert({ id: currentUser.uid, ...row });
      if (insertError) throw insertError;
    }
    setCurrentUser((prevUser) => ({ ...prevUser, displayName: name, needsWelcome: false }));
  };

  // The first-run setup: save what was filled in (null when it was skipped) and
  // remember on the account that setup is done, so it never shows again.
  // `guideDone` also settles the studio guide, for someone going straight to a deck.
  const completeOnboarding = async (fields, { guideDone = false } = {}) => {
    if (!currentUser) return;
    let work = null;
    if (fields) {
      await updateUserProfile({ displayName: text(fields.displayName, 60) || null, photoURL: fields.photoURL || null });
      work = cleanWork({ company: fields.company, title: fields.title, links: { ...currentUser.links, website: fields.website } });
    }
    const { error: metaError } = await supabase.auth.updateUser({ data: { ...(work ? { bell_profile: work } : {}), bell_onboarded: true, ...(guideDone ? { [GUIDES.studio]: true } : {}) } });
    if (metaError) throw metaError;
    setCurrentUser((prevUser) => ({ ...prevUser, ...(work ? { company: work.company || null, title: work.title || null, links: work.links } : {}), onboarded: true, ...(guideDone ? { seen: { ...prevUser.seen, studio: true } } : {}) }));
  };

  // A guide was shown: remember it on the account, so no other browser or device
  // shows it again. A failed save only means it may show once more.
  const markSeen = useCallback((id) => {
    if (!GUIDES[id]) return;
    setCurrentUser((prevUser) => (prevUser && !prevUser.seen?.[id] ? { ...prevUser, seen: { ...prevUser.seen, [id]: true } } : prevUser));
    supabase.auth.updateUser({ data: { [GUIDES[id]]: true } })
      .then(({ error: seenError }) => { if (seenError) console.error('Guide state error:', seenError); })
      .catch((seenError) => console.error('Guide state error:', seenError));
  }, []);

  // Update user bio
  const updateUserBio = async (bio) => updateUserProfile({ bio });

  // Get fresh authentication token for secure operations
  const getAuthToken = async () => {
    if (!currentUser) {
      throw new Error('No user authenticated');
    }
    return getIdToken();
  };

  const loadUser = async (user) => {
    // A network failure here used to leave loading=true forever (blank screen)
    let profile = null;
    try {
      const { data, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (profileError) throw profileError;
      profile = data;
    } catch (profileError) {
      console.error('Profile load error:', profileError);
      setError(profileError.message || 'Could not load your profile');
    }
    setCurrentUser(toAppUser(user, profile));
    setLoading(false);
  };

  // Listen for auth state changes
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
      }

      if (!session?.user) {
        loadedUserId.current = null;
        setCurrentUser(null);
        setLoading(false);
        return;
      }

      // These events also fire on token refresh and tab focus
      if (loadedUserId.current === session.user.id) return;
      loadedUserId.current = session.user.id;

      // Supabase can deadlock if it is called from inside this callback
      setTimeout(() => loadUser(session.user), 0);
    });

    return () => subscription.unsubscribe();
  }, []);

  const value = {
    currentUser,
    loading,
    error,
    passwordRecovery,
    signup,
    login,
    logout,
    resetPassword,
    updatePassword,
    updateUserProfile,
    updateAccount,
    completeInvite,
    completeOnboarding,
    markSeen,
    updateUserBio,
    signInWithGoogle,
    getAuthToken
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
