import { Suspense, lazy } from 'react';
import { ScrollProgressBar } from '../components/motion/MotionPrimitives';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { HeroSection } from '../components/landing/HeroSection';
import { FinalCtaAndFooter } from '../components/landing/FinalCtaAndFooter';

const ProductDemoSection = lazy(() =>
  import('../components/landing/ProductDemoSection').then((mod) => ({
    default: mod.ProductDemoSection,
  }))
);

const FeatureShowcase = lazy(() =>
  import('../components/landing/FeatureShowcase').then((mod) => ({
    default: mod.FeatureShowcase,
  }))
);

const SolutionsAndWorkflowSection = lazy(() =>
  import('../components/landing/SolutionsAndWorkflowSection').then((mod) => ({
    default: mod.SolutionsAndWorkflowSection,
  }))
);

function SectionLoadingFallback({ heightClass = 'min-h-[380px]' }: { heightClass?: string }) {
  return (
    <div className={`bg-[#0F0A10] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 ${heightClass}`}>
      <div className="h-full min-h-[280px] rounded-xl glass-panel" />
    </div>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0F0A10] text-[#FAF7FA] flex flex-col">
      <ScrollProgressBar />
      <LandingNavbar />
      <main className="flex-1">
        <HeroSection />

        <Suspense fallback={<SectionLoadingFallback heightClass="min-h-[520px]" />}>
          <ProductDemoSection />
        </Suspense>

        <Suspense fallback={<SectionLoadingFallback heightClass="min-h-[720px]" />}>
          <FeatureShowcase />
        </Suspense>

        <Suspense fallback={<SectionLoadingFallback heightClass="min-h-[420px]" />}>
          <SolutionsAndWorkflowSection />
        </Suspense>

        <FinalCtaAndFooter />
      </main>
    </div>
  );
}
