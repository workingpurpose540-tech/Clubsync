import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { CLUBSYNC_EASE, RevealSection } from '../motion/MotionPrimitives';
import { ClubSyncBrandLogo } from './LandingNavbar';

export function FinalCtaAndFooter() {
  const shouldReduceMotion = useReducedMotion();

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <>
      {/* Final Call to Action */}
      <RevealSection className="relative overflow-hidden bg-[#0F0A10] text-[#FAF7FA] py-24 sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#EC4899]/55 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[320px] bg-[radial-gradient(ellipse_55%_55%_at_50%_110%,rgba(236,72,153,0.12),transparent)]"
        />

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-7">
          <h2 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#FAF7FA] leading-[1.08] text-balance">
            Run every club event with <span className="text-[#EC4899]">zero guesswork.</span>
          </h2>
          <p className="text-base sm:text-lg text-[#A8A0AA] max-w-xl mx-auto leading-relaxed">
            Bring your officers, deliverables, deadlines, and blocker tracking into one connected
            workspace.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <motion.div
              whileHover={shouldReduceMotion ? undefined : { y: -1.5 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
              transition={{ duration: 0.16, ease: CLUBSYNC_EASE }}
            >
              <Link
                to="/app"
                className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg whitespace-nowrap"
              >
                Launch ClubSync
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </motion.div>
          </div>
        </div>
      </RevealSection>

      {/* Minimal Dark Footer */}
      <footer className="bg-[#0F0A10] text-[#A8A0AA] border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="space-y-2.5">
              <Link
                to="/"
                onClick={() =>
                  window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' })
                }
                className="inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] rounded-lg"
              >
                <ClubSyncBrandLogo />
              </Link>
              <p className="text-xs text-[#A8A0AA]">
                Collaborative operations workspace for student organizations and event teams.
              </p>
            </div>

            <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-7 gap-y-3 text-sm">
              <a
                href="#product"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('product');
                }}
                className="hover:text-[#FAF7FA] transition-colors whitespace-nowrap"
              >
                Product
              </a>
              <a
                href="#features"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('features');
                }}
                className="hover:text-[#FAF7FA] transition-colors whitespace-nowrap"
              >
                Features
              </a>
              <a
                href="#solutions"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('solutions');
                }}
                className="hover:text-[#FAF7FA] transition-colors whitespace-nowrap"
              >
                Solutions
              </a>
              <a
                href="#how-it-works"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('how-it-works');
                }}
                className="hover:text-[#FAF7FA] transition-colors whitespace-nowrap"
              >
                How it works
              </a>
              <Link
                to="/auth"
                className="hover:text-[#FAF7FA] transition-colors whitespace-nowrap"
              >
                Log in
              </Link>
            </nav>
          </div>

          <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#A8A0AA]">
            <p>© {new Date().getFullYear()} ClubSync. All rights reserved.</p>
            <Link to="/app" className="text-[#F472B6] hover:text-[#F9A8D4] transition-colors">
              Open workspace →
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
