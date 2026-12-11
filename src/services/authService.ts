import type { Session, User } from '@supabase/supabase-js';
import {
  readLocalSession,
  signInLocal,
  signUpLocal,
  writeLocalSession,
} from './localStorageService';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import type { MemberRole, ServiceResult, TeamMember } from '../types/clubsync';

const NOT_CONFIGURED_MESSAGE =
  'Supabase Auth is not connected yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment to authenticate against Supabase.';

function notConfiguredAuthResult<T>(): ServiceResult<T> {
  return {
    data: null,
    error: NOT_CONFIGURED_MESSAGE,
    code: 'SUPABASE_NOT_CONFIGURED',
  };
}

export interface AuthSessionData {
  session: Session | null;
  user: User | null;
}

export async function getCurrentSession(): Promise<ServiceResult<AuthSessionData>> {
  if (!isSupabaseConfigured || !supabase) {
    return notConfiguredAuthResult();
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) {
    return { data: null, error: error.message, code: 'AUTH_ERROR' };
  }

  return {
    data: { session: data.session, user: data.session?.user ?? null },
    error: null,
  };
}

export function getLocalAuthState(members: TeamMember[]) {
  return readLocalSession(members);
}

export async function signInLocalMember(
  email: string
): Promise<ServiceResult<TeamMember>> {
  const res = await signInLocal(email);
  if (res.error || !res.data) {
    return { data: null, error: res.error ?? 'Sign in failed.', code: res.code };
  }
  return { data: res.data.member, error: null };
}

export async function signUpLocalMember(params: {
  email: string;
  fullName: string;
  role: MemberRole;
}): Promise<ServiceResult<TeamMember>> {
  const res = await signUpLocal(params);
  if (res.error || !res.data) {
    return { data: null, error: res.error ?? 'Registration failed.', code: res.code };
  }
  return { data: res.data.member, error: null };
}

export function persistLocalSignOut(currentUserId: string): ServiceResult<boolean> {
  const res = writeLocalSession({ isAuthenticated: false, currentUserId });
  if (res.error) {
    return { data: null, error: res.error, code: res.code };
  }
  return { data: true, error: null };
}

export function persistLocalSessionRestore(currentUserId: string): ServiceResult<boolean> {
  const res = writeLocalSession({ isAuthenticated: true, currentUserId });
  if (res.error) {
    return { data: null, error: res.error, code: res.code };
  }
  return { data: true, error: null };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<ServiceResult<AuthSessionData>> {
  if (!isSupabaseConfigured || !supabase) {
    return notConfiguredAuthResult();
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return { data: null, error: error.message, code: 'AUTH_ERROR' };
  }

  return {
    data: { session: data.session, user: data.user },
    error: null,
  };
}

export async function signUpWithEmail(params: {
  email: string;
  password: string;
  fullName: string;
  role: string;
}): Promise<ServiceResult<AuthSessionData>> {
  if (!isSupabaseConfigured || !supabase) {
    return notConfiguredAuthResult();
  }

  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: {
        full_name: params.fullName.trim(),
        role: params.role,
      },
    },
  });

  if (error) {
    return { data: null, error: error.message, code: 'AUTH_ERROR' };
  }

  return {
    data: { session: data.session, user: data.user },
    error: null,
  };
}

export async function signOutFromSupabase(): Promise<ServiceResult<boolean>> {
  if (!isSupabaseConfigured || !supabase) {
    return notConfiguredAuthResult();
  }

  const { error } = await supabase.auth.signOut();
  if (error) {
    return { data: null, error: error.message, code: 'AUTH_ERROR' };
  }

  return { data: true, error: null };
}

export function subscribeToAuthChanges(
  callback: (session: Session | null) => void
): () => void {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });

  return () => subscription.unsubscribe();
}
