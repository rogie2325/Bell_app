// Sign-up is open. Set VITE_INVITE_ONLY=true (and switch public sign-up off in
// Supabase) to make Bell Live invite only again: the app then stops offering
// sign-up and points people to their invitation email.
export const INVITE_ONLY = import.meta.env.VITE_INVITE_ONLY === 'true';
