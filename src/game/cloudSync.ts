import { supabase } from '../lib/supabase';
import { SavedProgress } from './storage';

export async function getCloudUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

export async function requestMagicLink(email: string) {
  if (!supabase) return { error: new Error('Online services are not configured.') };
  return supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin },
  });
}

export async function signOutCloud() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function saveCloudProgress(progress: SavedProgress) {
  const user = await getCloudUser();
  if (!user || !supabase) return;
  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    display_name: user.user_metadata?.name?.slice(0, 24) || 'Student',
    progress,
    updated_at: new Date().toISOString(),
  });
  if (error) console.warn('Cloud progress sync unavailable:', error.message);
}

export async function loadCloudProgress(): Promise<SavedProgress | null> {
  const user = await getCloudUser();
  if (!user || !supabase) return null;
  const { data } = await supabase.from('profiles').select('progress').eq('id', user.id).maybeSingle();
  return (data?.progress as SavedProgress | null | undefined) ?? null;
}
