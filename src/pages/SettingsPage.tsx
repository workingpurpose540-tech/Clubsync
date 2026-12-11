import React, { useEffect, useState } from 'react';
import { Database, RotateCcw, Save } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorBanner, WorkspaceSkeleton } from '../components/ui/StateViews';
import { EMAIL_PATTERN } from '../utils/formatters';

export function SettingsPage() {
  const {
    settings,
    dataMode,
    isLoading,
    loadError,
    retryLoad,
    saveSettings,
    resetWorkspaceData,
  } = useWorkspace();

  const [clubName, setClubName] = useState(settings.clubName);
  const [description, setDescription] = useState(settings.description ?? '');
  const [university, setUniversity] = useState(settings.university);
  const [academicTerm, setAcademicTerm] = useState(settings.academicTerm);
  const [contactEmail, setContactEmail] = useState(settings.contactEmail);
  const [weeklySyncSchedule, setWeeklySyncSchedule] = useState(settings.weeklySyncSchedule);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  useEffect(() => {
    setClubName(settings.clubName);
    setDescription(settings.description ?? '');
    setUniversity(settings.university);
    setAcademicTerm(settings.academicTerm);
    setContactEmail(settings.contactEmail);
    setWeeklySyncSchedule(settings.weeklySyncSchedule);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const nextErrors: Record<string, string> = {};
    if (clubName.trim().length < 2) nextErrors.clubName = 'Enter a club name.';
    if (university.trim().length < 2) nextErrors.university = 'Enter a university name.';
    if (academicTerm.trim().length < 2) nextErrors.academicTerm = 'Enter the current term.';
    if (!EMAIL_PATTERN.test(contactEmail.trim())) {
      nextErrors.contactEmail = 'Enter a valid secretary contact email.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSaving(true);
    const res = await saveSettings({
      id: settings.id,
      clubName: clubName.trim(),
      description: description.trim(),
      university: university.trim(),
      academicTerm: academicTerm.trim(),
      contactEmail: contactEmail.trim(),
      weeklySyncSchedule: weeklySyncSchedule.trim(),
    });
    setIsSaving(false);

    if (!res.ok) {
      setSubmitError(res.error ?? 'Could not save club settings.');
    }
  };

  const handleResetWorkspaceData = async () => {
    setResetError(null);
    setIsResetting(true);
    const res = await resetWorkspaceData();
    setIsResetting(false);
    if (!res.ok) {
      setResetError(res.error ?? 'Could not reset workspace data.');
      return;
    }
    setResetOpen(false);
  };

  if (isLoading) return <WorkspaceSkeleton />;
  if (loadError) return <ErrorBanner message={loadError} onRetry={() => void retryLoad()} />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-[#FAF7FA] tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-[#A8A0AA]">
          Manage your club workspace profile and review data persistence configuration.
        </p>
      </div>

      {/* Club Profile Form */}
      <section className="glass-panel rounded-lg p-6">
        <h2 className="text-base font-semibold text-[#FAF7FA]">Club Workspace Profile</h2>
        <p className="mt-0.5 text-xs text-[#A8A0AA]">
          Shown across the sidebar and dashboard summaries for all members.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {submitError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {submitError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-club-name" className="block text-sm font-medium text-[#FAF7FA] mb-1">
                Club name
              </label>
              <input
                id="set-club-name"
                type="text"
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              />
              {errors.clubName && <p className="mt-1 text-xs text-rose-400">{errors.clubName}</p>}
            </div>

            <div>
              <label htmlFor="set-university" className="block text-sm font-medium text-[#FAF7FA] mb-1">
                University or college
              </label>
              <input
                id="set-university"
                type="text"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              />
              {errors.university && (
                <p className="mt-1 text-xs text-rose-400">{errors.university}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="set-description" className="block text-sm font-medium text-[#FAF7FA] mb-1">
              Club description
            </label>
            <textarea
              id="set-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe your club mission and main events..."
              className="w-full px-3.5 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-term" className="block text-sm font-medium text-[#FAF7FA] mb-1">
                Academic term
              </label>
              <input
                id="set-term"
                type="text"
                value={academicTerm}
                onChange={(e) => setAcademicTerm(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              />
              {errors.academicTerm && (
                <p className="mt-1 text-xs text-rose-400">{errors.academicTerm}</p>
              )}
            </div>

            <div>
              <label htmlFor="set-email" className="block text-sm font-medium text-[#FAF7FA] mb-1">
                Secretary contact email
              </label>
              <input
                id="set-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] focus:border-[#EC4899] focus:outline-none"
              />
              {errors.contactEmail && (
                <p className="mt-1 text-xs text-rose-400">{errors.contactEmail}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="set-sync" className="block text-sm font-medium text-[#FAF7FA] mb-1">
              Weekly sync schedule
            </label>
            <input
              id="set-sync"
              type="text"
              value={weeklySyncSchedule}
              onChange={(e) => setWeeklySyncSchedule(e.target.value)}
              placeholder="e.g., Thursdays at 6:30 PM · Engineering Hall 204"
              className="w-full px-3.5 py-2 text-sm bg-[#151016] border border-white/10 rounded-lg text-[#FAF7FA] placeholder:text-[#A8A0AA]/60 focus:border-[#EC4899] focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-white/10 flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Save className="h-4 w-4" />
              {isSaving ? 'Saving...' : 'Save Workspace Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Workspace Storage Status */}
      <section className="glass-panel rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-[#EC4899]/10 border border-[#EC4899]/25 text-[#F472B6] flex items-center justify-center shrink-0">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#FAF7FA]">Workspace Storage</h2>
              <p className="mt-0.5 text-sm text-[#A8A0AA]">
                {dataMode === 'supabase'
                  ? 'Connected to Supabase PostgreSQL for workspace data storage.'
                  : 'Browser localStorage is currently active. All workspace data is stored locally in the current browser.'}
              </p>
            </div>
          </div>

          {dataMode === 'preview' && (
            <button
              type="button"
              onClick={() => {
                setResetError(null);
                setResetOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FAF7FA] glass-btn-secondary rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Workspace Data
            </button>
          )}
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/10 text-sm">
          <div>
            <dt className="text-xs text-[#A8A0AA]">Active Storage</dt>
            <dd className="mt-1 font-medium text-[#FAF7FA] inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#EC4899] shadow-[0_0_8px_rgba(236,72,153,0.75)]"
              />
              {dataMode === 'supabase'
                ? 'Supabase PostgreSQL (Active)'
                : 'Browser localStorage (Active)'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#A8A0AA]">Data Persistence</dt>
            <dd className="mt-1 text-sm text-[#FAF7FA]/90">
              {dataMode === 'supabase'
                ? 'Saved to your configured Supabase project'
                : 'Saved locally in this browser (no external sync)'}
            </dd>
          </div>
        </dl>
      </section>

      <ConfirmDialog
        isOpen={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => void handleResetWorkspaceData()}
        title="Reset Workspace Data"
        description="Clear all events, tasks, team members, blockers, and club settings stored in localStorage? This resets the workspace to an empty state."
        confirmLabel="Reset Data"
        isBusy={isResetting}
        error={resetError}
      />
    </div>
  );
}
