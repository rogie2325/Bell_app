// Bell Live is invite only: public sign-up is switched off in Supabase, so the
// app does not offer it. Set VITE_INVITE_ONLY=false to bring sign-up back.
export const INVITE_ONLY = import.meta.env.VITE_INVITE_ONLY !== 'false';
