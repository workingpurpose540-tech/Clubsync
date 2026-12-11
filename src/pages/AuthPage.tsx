import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { EMAIL_PATTERN } from '../utils/formatters';
import type { MemberRole } from '../types/clubsync';

export function AuthPage() {
  const { dataMode, signIn, signUp, enterPreviewMode } = useWorkspace();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<MemberRole>('Club Secretary');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (mode === 'signup' && fullName.trim().length < 2) {
      next.fullName = 'Enter your full name.';
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (password.length < 6) {
      next.password = 'Password must be at least 6 characters.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!validate()) return;

    setIsSubmitting(true);
    const res =
      mode === 'signin'
        ? await signIn(email, password)
        : await signUp({ email, password, fullName, role });
    setIsSubmitting(false);

    if (!res.ok) {
      setAuthError(res.error ?? 'Authentication failed.');
      return;
    }

    navigate('/app');
  };

  return (
    <div className="min-h-screen bg-[#0F0A10] text-[#FAF7FA] flex flex-col lg:flex-row">
      {/* Brand Left Panel */}
      <div className="relative overflow-hidden lg:w-[44%] bg-[#151016] border-b lg:border-b-0 lg:border-r border-white/10 p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[280px] bg-[radial-gradient(ellipse_75%_65%_at_25%_0%,rgba(236,72,153,0.14),transparent)]"
        />

        <Link
          to="/"
          className="relative inline-flex items-center gap-3 w-fit text-[#FAF7FA] hover:opacity-90 transition-opacity"
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 28 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <rect
              x="0.5"
              y="0.5"
              width="27"
              height="27"
              rx="6.5"
              fill="#0F0A10"
              stroke="rgba(255,255,255,0.14)"
            />
            <path
              d="M8.5 14C8.5 10.9624 10.9624 8.5 14 8.5H19.5V11.75H14C12.7574 11.75 11.75 12.7574 11.75 14C11.75 15.2426 12.7574 16.25 14 16.25H19.5V19.5H14C10.9624 19.5 8.5 17.0376 8.5 14Z"
              fill="#FAF7FA"
            />
            <circle cx="18.25" cy="14" r="1.75" fill="#EC4899" />
          </svg>
          <span className="font-display text-xl font-bold tracking-tight">ClubSync</span>
        </Link>

        <div className="relative my-12 lg:my-0 space-y-5 max-w-md">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-balance text-[#FAF7FA]">
            Run every college club event without{' '}
            <span className="text-[#EC4899]">scattered group chats.</span>
          </h1>
          <p className="text-sm sm:text-base text-[#A8A0AA] leading-relaxed">
            Centralize event timelines, Kanban task ownership, team workloads, and campus approval
            blockers in one shared workspace.
          </p>
        </div>

        <p className="relative text-xs text-[#A8A0AA]">
          Built for student secretaries, event leads, and technical coordinators.
        </p>
      </div>

      {/* Form Panel */}
      <div className="relative flex-1 flex items-center justify-center p-6 sm:p-12 bg-[#0F0A10]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_50%_40%,rgba(236,72,153,0.08),transparent)]"
        />

        <div className="relative w-full max-w-md glass-panel rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-[#FAF7FA] tracking-tight">
              {mode === 'signin' ? 'Sign in to ClubSync' : 'Create your club account'}
            </h2>
            <p className="text-sm text-[#A8A0AA]">
              {dataMode === 'supabase'
                ? mode === 'signin'
                  ? 'Authenticate with your Supabase club credentials.'
                  : 'Register your university email to coordinate with your club team.'
                : mode === 'signin'
                  ? 'Sign in with a registered club member email, or open the workspace directly.'
                  : 'Create a local member profile saved in browser storage.'}
            </p>
          </div>

          {/* Mode Toggle */}
          <div role="tablist" className="grid grid-cols-2 p-1 bg-[#151016] border border-white/10 rounded-lg">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => {
                setMode('signin');
                setAuthError(null);
                setErrors({});
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'signin'
                  ? 'bg-[#EC4899] text-white shadow-[0_2px_12px_rgba(236,72,153,0.3)]'
                  : 'text-[#A8A0AA] hover:text-[#FAF7FA]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setAuthError(null);
                setErrors({});
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'signup'
                  ? 'bg-[#EC4899] text-white shadow-[0_2px_12px_rgba(236,72,153,0.3)]'
                  : 'text-[#A8A0AA] hover:text-[#FAF7FA]'
              }`}
            >
              Create Account
            </button>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'signup' && (
              <>
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="block text-sm font-medium text-[#FAF7FA] mb-1.5"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/90 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/70 focus:border-[#EC4899] focus:outline-none"
                  />
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-rose-400">{errors.fullName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-role"
                    className="block text-sm font-medium text-[#FAF7FA] mb-1.5"
                  >
                    Club role
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as MemberRole)}
                    className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/90 border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
                  >
                    <option value="Club Secretary">Club Secretary</option>
                    <option value="Events Lead">Events Lead</option>
                    <option value="Technical Lead">Technical Lead</option>
                    <option value="Design Lead">Design Lead</option>
                    <option value="Operations Coordinator">Operations Coordinator</option>
                    <option value="Treasury Lead">Treasury Lead</option>
                    <option value="Member">Member</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-[#FAF7FA] mb-1.5">
                University email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@university.edu"
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/90 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/70 focus:border-[#EC4899] focus:outline-none"
              />
              {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email}</p>}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-[#FAF7FA] mb-1.5"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2 text-sm bg-[#0F0A10]/90 border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/70 focus:border-[#EC4899] focus:outline-none"
              />
              {errors.password && <p className="mt-1 text-xs text-rose-400">{errors.password}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg disabled:opacity-60"
            >
              {isSubmitting
                ? 'Please wait...'
                : mode === 'signin'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>

          {dataMode === 'preview' && (
            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <p className="text-xs text-[#A8A0AA] leading-relaxed">
                Running in local prototype mode. Your events, tasks, team, and settings are saved
                automatically in browser localStorage.
              </p>
              <button
                type="button"
                onClick={() => {
                  enterPreviewMode();
                  navigate('/app');
                }}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-[#FAF7FA] glass-btn-secondary rounded-lg transition-colors"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
