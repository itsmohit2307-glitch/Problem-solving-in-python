import { ArrowDown, Sparkles, UserCheck } from 'lucide-react';
import InkBackground from '@/components/kokonutui/ink-background';

interface InkHeroProps {
  onExploreMarketplace: () => void;
}

const INK_GRADIENT: [string, string, string] = ['#FF7849', '#EC4899', '#5B4BFF'];

export function InkHero({ onExploreMarketplace }: InkHeroProps) {
  return (
    <section
      id="top"
      className="relative flex min-h-[82vh] flex-col justify-center border-b border-[#ECEAE4] bg-[#FCFBF9] dark:border-slate-800/80 dark:bg-[#0B0F17]"
    >
      {/* Subtle interactive stirring hint */}
      <div className="pointer-events-none absolute inset-x-0 top-6 z-10 flex justify-center px-4">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#ECEAE4] bg-white/85 px-3.5 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-300">
          <Sparkles className="h-3 w-3 text-[#FF7849]" />
          <span>Move or click anywhere to stir the ink</span>
        </div>
      </div>

      <InkBackground
        text="SkillSwap"
        gradient={INK_GRADIENT}
        accent="#FF6B4A"
        interactive
        className="min-h-[82vh]"
      >
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 text-center">
          {/* Crisp 1-line subtitle */}
          <p className="rounded-full bg-white/75 px-4 py-1 text-xs font-medium text-slate-600 backdrop-blur-xs sm:text-sm dark:bg-slate-950/65 dark:text-slate-300">
            Peer-to-peer time-credit exchange • 10 starting Credits • No cash
          </p>

          {/* Identity Badge */}
          <div className="pointer-events-auto inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-full border border-[#ECEAE4] bg-white/90 px-4 py-2 text-xs shadow-sm backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-900/90">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900 dark:text-white">
              <UserCheck className="h-3.5 w-3.5 text-[#5B4BFF] dark:text-indigo-400" />
              Mohit Vishwakarma
            </span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="font-bold text-[#5B4BFF] dark:text-indigo-300">
              Roll No: 2601070059
            </span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="font-bold text-[#EC4899] dark:text-pink-300">
              MSU ID: 261812200027
            </span>
          </div>

          {/* Explore Marketplace CTA */}
          <button
            type="button"
            onClick={onExploreMarketplace}
            className="pointer-events-auto mt-1 inline-flex items-center gap-2 rounded-full bg-[#5B4BFF] px-6 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:-translate-y-0.5 hover:bg-[#4A3AE8] active:scale-[0.98] sm:text-sm"
          >
            <span>Explore Marketplace</span>
            <ArrowDown className="h-4 w-4" />
          </button>
        </div>
      </InkBackground>
    </section>
  );
}
