import { useState, useRef, useEffect } from 'react';
import {
  Briefcase,
  CalendarCheck2,
  ChevronDown,
  Coins,
  Compass,
  Infinity as InfinityIcon,
  Moon,
  RotateCcw,
  Sun,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { Member, LedgerEntry, computeMemberBalance } from '../store/skillswapStore';

export type WorkspaceTab = 'marketplace' | 'sessions' | 'wallet' | 'mentor';

interface NavbarProps {
  members: Member[];
  activeMember: Member;
  ledger: LedgerEntry[];
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  isDark: boolean;
  onToggleDark: () => void;
  onSelectMember: (memberId: string) => void;
  onResetDemo: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: typeof Compass }[] = [
  { id: 'marketplace', label: 'Marketplace', icon: Compass },
  { id: 'wallet', label: 'Credit Wallet', icon: Wallet },
  { id: 'sessions', label: 'My Sessions', icon: CalendarCheck2 },
  { id: 'mentor', label: 'Mentor Desk', icon: Briefcase },
];

export function Navbar({
  members,
  activeMember,
  ledger,
  activeTab,
  onSelectTab,
  isDark,
  onToggleDark,
  onSelectMember,
  onResetDemo,
}: NavbarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeBalance = computeMemberBalance(activeMember.id, ledger);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-[#ECEAE4] bg-[#FCFBF9]/95 backdrop-blur-xl transition-colors dark:border-slate-800/80 dark:bg-[#0B0F17]/95">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2 sm:px-5">
        {/* Left: Logo + Brand + Sticky Identity Pill */}
        <div className="flex min-w-0 items-center gap-2">
          <a
            href="#top"
            className="group flex shrink-0 items-center gap-2 focus:outline-none"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF7849] via-[#EC4899] to-[#5B4BFF] text-white shadow-sm transition-transform group-hover:scale-105">
              <InfinityIcon className="h-4.5 w-4.5" />
            </div>
            <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              SkillSwap
            </span>
          </a>

          {/* Sticky Identity Pill (Responsive, always visible in single row) */}
          <div
            title="Mohit Vishwakarma • Roll No: 2601070059 • MSU ID: 261812200027"
            className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-[#ECEAE4] bg-white px-2.5 py-1 text-[10px] shadow-2xs dark:border-slate-700/80 dark:bg-slate-900"
          >
            <UserCheck className="hidden h-3 w-3 shrink-0 text-[#5B4BFF] sm:inline dark:text-indigo-400" />
            <span className="hidden truncate font-bold text-slate-900 xl:inline dark:text-white">
              Mohit Vishwakarma
            </span>
            <span className="inline font-bold text-slate-900 xl:hidden dark:text-white">
              MV
            </span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="whitespace-nowrap font-semibold text-[#5B4BFF] dark:text-indigo-300">
              <span className="hidden sm:inline">Roll: </span>2601070059
            </span>
            <span className="hidden text-slate-300 sm:inline dark:text-slate-600">•</span>
            <span className="hidden whitespace-nowrap font-semibold text-[#EC4899] sm:inline dark:text-pink-300">
              MSU: 261812200027
            </span>
          </div>
        </div>

        {/* Center: Unified Pill Container for 4 Navigation Tabs */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center justify-center lg:flex"
        >
          <div className="inline-flex items-center gap-0.5 rounded-full border border-[#ECEAE4] bg-[#F4F2ED] p-1 dark:border-slate-800 dark:bg-slate-900">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition xl:px-3 xl:text-xs ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      isActive ? 'text-[#5B4BFF] dark:text-indigo-400' : ''
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Right: Demo Member Switcher, Coral Reset Demo, Dark Mode Pill */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Demo Member Switcher Pill */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              aria-expanded={dropdownOpen}
              aria-label="Demo Member Switcher"
              className="flex items-center gap-1.5 rounded-full border border-[#ECEAE4] bg-white py-1 pr-2 pl-1.5 text-left shadow-2xs transition hover:border-[#5B4BFF]/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-indigo-500"
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${activeMember.accentGradient} text-[10px] font-bold text-white`}
              >
                {activeMember.initials}
              </span>
              <span className="hidden max-w-[115px] truncate text-xs font-semibold text-slate-900 md:inline dark:text-white">
                {activeMember.name}
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Coins className="h-3 w-3" />
                {activeBalance} Credits
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 mt-2 w-80 origin-top-right rounded-2xl border border-[#ECEAE4] bg-white p-2 shadow-xl ring-1 ring-slate-900/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/10">
                <div className="px-2.5 py-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase dark:text-slate-500">
                  Demo Member Switcher
                </div>
                <div className="space-y-1">
                  {members.map((member) => {
                    const bal = computeMemberBalance(member.id, ledger);
                    const isActive = member.id === activeMember.id;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          onSelectMember(member.id);
                          setDropdownOpen(false);
                        }}
                        className={`flex w-full items-start gap-2.5 rounded-xl p-2.5 text-left transition ${
                          isActive
                            ? 'bg-indigo-50 ring-1 ring-indigo-200 dark:bg-indigo-950/50 dark:ring-indigo-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${member.accentGradient} text-xs font-bold text-white`}
                        >
                          {member.initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {member.name}
                            </span>
                            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              {bal} Credits
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {member.roleNote}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Coral-Orange Reset Demo Button */}
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FF6B4A] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#F25838] active:scale-[0.98]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset Demo</span>
          </button>

          {/* Dark Mode Pill Toggle */}
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#ECEAE4] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden xl:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-slate-600" />
                <span className="hidden xl:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
