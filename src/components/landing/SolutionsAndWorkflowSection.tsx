import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import {
  CLUBSYNC_EASE,
  RevealBlock,
  RevealSection,
} from '../motion/MotionPrimitives';

const CLUB_SOLUTIONS = [
  {
    id: 'hackathons',
    index: '01',
    category: 'Technical Societies',
    title: 'Multi-track Hackathons & Sprints',
    description:
      'Coordinate venue booking, hardware checkouts, sponsor outreach, and judging rubrics across sub-teams without losing track of critical blockers.',
    outcome: 'Unified milestone readiness across every sub-team',
  },
  {
    id: 'workshops',
    index: '02',
    category: 'Academic & Lab Clubs',
    title: 'Hands-on Workshops & Weekly Labs',
    description:
      'Keep lab kits, slide decks, TA assignments, and room approvals synced before every weekly session so leads never scramble the morning of.',
    outcome: 'Clear deliverable deadlines for every coordinator',
  },
  {
    id: 'critiques',
    index: '03',
    category: 'Design & Product Collectives',
    title: 'Critiques, Showcases & Demo Days',
    description:
      'Pair alumni reviewers, stage AV setups, and student project teams inside one workspace with deterministic event health visibility.',
    outcome: 'Immediate escalation when campus approvals stall',
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Establish event ownership',
    description:
      'Define the event date, campus venue, target attendance, and single accountable lead in under a minute.',
  },
  {
    step: '02',
    title: 'Assign deliverables & deadlines',
    description:
      'Break preparation into prioritized Kanban tasks across To Do, In Progress, and Completed.',
  },
  {
    step: '03',
    title: 'Clear blockers before event night',
    description:
      'Attach stalled permits or vendor delays directly to affected tasks so event health updates automatically.',
  },
] as const;

export function SolutionsAndWorkflowSection() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <>
      {/* Club Management & Solutions (Asymmetric 12-column ledger) */}
      <RevealSection
        id="solutions"
        className="bg-[#0F0A10] py-20 sm:py-24 border-b border-white/10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-semibold text-[#F472B6] tracking-wide">
                Club management
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#FAF7FA] text-balance">
                Structured for executive boards. Fast enough for committee leads.
              </h2>
              <p className="text-sm text-[#A8A0AA] leading-relaxed">
                Replace buried spreadsheet tabs and pinned chat messages with a single operational
                system tailored to campus organizations.
              </p>
              <div className="pt-2">
                <Link
                  to="/app/events"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#F472B6] hover:text-[#F9A8D4] transition-colors whitespace-nowrap"
                >
                  Browse active events
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 border-t border-white/10 divide-y divide-white/10">
              {CLUB_SOLUTIONS.map((item, idx) => (
                <RevealBlock key={item.id} delay={idx * 0.06}>
                  <motion.article
                    whileHover={shouldReduceMotion ? undefined : { x: 4 }}
                    transition={{ duration: 0.16, ease: CLUBSYNC_EASE }}
                    className="py-7 first:pt-6 last:pb-2 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start"
                  >
                    <div className="sm:col-span-4 space-y-1">
                      <span className="font-mono text-xs font-semibold text-[#EC4899]">
                        {item.index}.
                      </span>
                      <p className="text-xs font-medium text-[#A8A0AA]">{item.category}</p>
                    </div>

                    <div className="sm:col-span-8 space-y-2.5">
                      <h3 className="font-display text-xl font-bold text-[#FAF7FA] tracking-tight">
                        {item.title}
                      </h3>
                      <p className="text-sm text-[#A8A0AA] leading-relaxed">
                        {item.description}
                      </p>
                      <p className="text-xs font-medium text-[#F9A8D4] pt-1">
                        {item.outcome}
                      </p>
                    </div>
                  </motion.article>
                </RevealBlock>
              ))}
            </div>
          </div>
        </div>
      </RevealSection>

      {/* How ClubSync Works (Horizontal Operational Sequence in Glass Container) */}
      <RevealSection
        id="how-it-works"
        className="bg-[#151016] py-20 sm:py-24 border-b border-white/10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-[#F472B6] tracking-wide">
              How ClubSync works
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#FAF7FA] text-balance">
              From kickoff agenda to event night in three steps.
            </h2>
            <p className="text-sm text-[#A8A0AA] leading-relaxed">
              Every officer and coordinator works from the same timeline, task queue, and risk
              status.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 rounded-xl glass-panel divide-y md:divide-y-0 md:divide-x divide-white/10">
            {WORKFLOW_STEPS.map((item, idx) => (
              <RevealBlock key={item.step} delay={idx * 0.06}>
                <div className="p-7 space-y-4 h-full">
                  <span className="inline-block font-mono text-xs font-semibold text-[#EC4899] tabular-nums">
                    {item.step}.
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#FAF7FA] tracking-tight">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#A8A0AA] leading-relaxed">{item.description}</p>
                </div>
              </RevealBlock>
            ))}
          </div>
        </div>
      </RevealSection>
    </>
  );
}
