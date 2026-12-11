import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { CLUBSYNC_EASE, CLUBSYNC_SPRING } from '../motion/MotionPrimitives';

const NAV_LINKS = [
  { id: 'product', label: 'Product' },
  { id: 'features', label: 'Features' },
  { id: 'solutions', label: 'Solutions' },
  { id: 'how-it-works', label: 'How it works' },
] as const;

export function ClubSyncBrandLogo() {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="0.5"
          y="0.5"
          width="27"
          height="27"
          rx="6.5"
          fill="#151016"
          stroke="rgba(255,255,255,0.14)"
        />
        <path
          d="M8.5 14C8.5 10.9624 10.9624 8.5 14 8.5H19.5V11.75H14C12.7574 11.75 11.75 12.7574 11.75 14C11.75 15.2426 12.7574 16.25 14 16.25H19.5V19.5H14C10.9624 19.5 8.5 17.0376 8.5 14Z"
          fill="#FAF7FA"
        />
        <circle cx="18.25" cy="14" r="1.75" fill="#EC4899" />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight text-[#FAF7FA]">
        ClubSync
      </span>
    </span>
  );
}

export function LandingNavbar() {
  const shouldReduceMotion = useReducedMotion();
  const [activeSection, setActiveSection] = useState<string>('product');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 16);

      const scrollOffset = window.scrollY + 140;
      let current = 'product';
      for (const item of NAV_LINKS) {
        const el = document.getElementById(item.id);
        if (el && el.offsetTop <= scrollOffset) {
          current = item.id;
        }
      }
      setActiveSection(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (sectionId: string) => {
    setMobileOpen(false);
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-200 glass-nav ${
        scrolled ? 'shadow-[0_8px_30px_rgba(236,72,153,0.08)]' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Left: ClubSync Logo */}
        <Link
          to="/"
          onClick={() =>
            window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' })
          }
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] rounded-lg"
        >
          <ClubSyncBrandLogo />
        </Link>

        {/* Middle: Clean Section Links */}
        <nav
          aria-label="Landing navigation"
          onMouseLeave={() => setHoveredId(null)}
          className="hidden md:flex items-center gap-7"
        >
          {NAV_LINKS.map((item) => {
            const isHighlighted = (hoveredId ?? activeSection) === item.id;
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onMouseEnter={() => setHoveredId(item.id)}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.id);
                }}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-[#F9A8D4]'
                    : 'text-[#A8A0AA] hover:text-[#FAF7FA]'
                }`}
              >
                {item.label}
                {isHighlighted && (
                  <motion.span
                    layoutId="landing-nav-underline"
                    transition={shouldReduceMotion ? { duration: 0.01 } : CLUBSYNC_SPRING}
                    className="absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full bg-[#EC4899]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Right: Log in + Launch workspace */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <Link
            to="/auth"
            className="px-3.5 py-2 text-sm font-medium text-[#A8A0AA] hover:text-[#FAF7FA] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Log in
          </Link>
          <motion.div
            whileHover={shouldReduceMotion ? undefined : { y: -1 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
            transition={{ duration: 0.16, ease: CLUBSYNC_EASE }}
          >
            <Link
              to="/app"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg whitespace-nowrap shrink-0"
            >
              Launch workspace
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </motion.div>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          className="md:hidden h-10 w-10 rounded-lg text-[#A8A0AA] hover:text-[#FAF7FA] hover:bg-white/[0.06] border border-transparent hover:border-white/10 flex items-center justify-center transition-colors shrink-0"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown Navigation */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: shouldReduceMotion ? 0.01 : 0.18, ease: CLUBSYNC_EASE }}
            className="md:hidden border-t border-white/10 bg-[#151016]/95 backdrop-blur-xl px-4 py-4 space-y-3"
          >
            <div className="grid grid-cols-2 gap-2">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.id);
                  }}
                  className={`px-3 py-2.5 text-sm font-medium rounded-lg border transition-colors ${
                    activeSection === item.id
                      ? 'text-[#F9A8D4] bg-white/[0.06] border-[#EC4899]/50'
                      : 'text-[#A8A0AA] border-white/10 hover:text-[#FAF7FA] hover:bg-white/[0.045]'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="pt-3 border-t border-white/10 flex items-center gap-3">
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2.5 px-4 text-sm font-medium text-[#FAF7FA] glass-btn-secondary rounded-lg transition-colors"
              >
                Log in
              </Link>
              <Link
                to="/app"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2.5 px-4 text-sm font-semibold text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors"
              >
                Launch workspace
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
