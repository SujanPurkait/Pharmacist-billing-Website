import { createClient, SupabaseClient, Session } from '@supabase/supabase-js';

// Keys come from build-time env (GitHub Actions secrets -> VITE_*).
// Only the anon/public key is used in the browser; security is enforced by
// Supabase Row Level Security (see supabase-setup.sql). Never put the
// service_role key here.
const url = ((import.meta as any).env?.VITE_SUPABASE_URL as string | undefined) || 'https://sxsjjppdiialttspicab.supabase.co';
const anonKey = ((import.meta as any).env?.VITE_SUPABASE_ANON_KEY as string | undefined) || 'sb_publishable_nmOcgl2xqshr4KI5M-ja1Q_VaR7Imic';

export const cloudConfigured = Boolean(url && anonKey);
export const supabase: SupabaseClient | null = cloudConfigured ? createClient(url!, anonKey!) : null;

export interface TrustMedsState {
  medicines: unknown[];
  customers: unknown[];
  invoices: unknown[];
  expenses: unknown[];
  returnLogs: unknown[];
  shopSettings: Record<string, unknown>;
  suppliers?: unknown[];
}

export async function getSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export function onAuthChange(cb: (s: Session | null) => void) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_e, s) => cb(s));
  return () => data.subscription.unsubscribe();
}

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Cloud sync is not configured yet.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

export async function signUp(email: string, password: string) {
  if (!supabase) throw new Error('Cloud sync is not configured yet.');
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data.session; // may be null if email confirmation is enabled
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut();
}

/** Pull this user's saved state, or null if none saved yet. RLS ensures only own row. */
export async function pullState(userId: string): Promise<TrustMedsState | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('trustmeds_state')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data?.data as TrustMedsState) ?? null;
}

/** Save (upsert) this user's whole state. */
export async function pushState(userId: string, state: TrustMedsState) {
  if (!supabase) return;
  const { error } = await supabase
    .from('trustmeds_state')
    .upsert({ user_id: userId, data: state, updated_at: new Date().toISOString() });
  if (error) throw error;
}

/** Email OTP: sends a code (and/or magic link, per Supabase email template). */
export async function sendEmailOtp(email: string) {
  if (!supabase) throw new Error('Cloud sync is not configured yet.');
  const { error } = await supabase.auth.signInWithOtp({
    email, options: { shouldCreateUser: true, emailRedirectTo: window.location.href },
  });
  if (error) throw error;
}
export async function verifyEmailOtp(email: string, token: string) {
  if (!supabase) throw new Error('Cloud sync is not configured yet.');
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
  return data.session;
}
/** Phone SMS OTP: code-ready, but Supabase needs a paid SMS provider
 *  (Twilio/MessageBird/Vonage/Textlocal) configured in Auth settings. */
export async function sendPhoneOtp(phone: string) {
  if (!supabase) throw new Error('Cloud sync is not configured yet.');
  const { error } = await supabase.auth.signInWithOtp({ phone });
  if (error) throw error;
}
export async function verifyPhoneOtp(phone: string, token: string) {
  if (!supabase) throw new Error('Cloud sync is not configured yet.');
  const { data, error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  if (error) throw error;
  return data.session;
}
