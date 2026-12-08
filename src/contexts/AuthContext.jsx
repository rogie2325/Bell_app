import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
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

// Components read the same user fields they always have (uid, displayName, photoURL, ...)
const toAppUser = (user, profile) => ({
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
        emailRedirectTo: window.location.origin
      }
    });
    if (signupError) {
      console.error('Signup error:', signupError);
      throw signupError;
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
      options: { redirectTo: window.location.origin }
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
      redirectTo: window.location.origin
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

    const { error: updateError } = await supabase
      .from('profiles')
      .update(row)
      .eq('id', currentUser.uid);
    if (updateError) {
      console.error('Profile update error:', updateError);
      throw updateError;
    }

    setCurrentUser((prevUser) => ({ ...prevUser, ...updates }));
  };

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
