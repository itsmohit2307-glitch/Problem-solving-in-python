import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Briefcase,
  CalendarCheck2,
  CheckCircle2,
  Compass,
  FlaskConical,
  Wallet,
  X,
} from 'lucide-react';
import { Navbar, WorkspaceTab } from './components/Navbar';
import { InkHero } from './components/InkHero';
import { MarketplaceView } from './components/MarketplaceView';
import { SessionsView } from './components/SessionsView';
import { WalletView } from './components/WalletView';
import { MentorDeskView } from './components/MentorDeskView';
import {
  CreateOfferInput,
  FULL_REFUND_THRESHOLD_MS,
  SkillSwapState,
  THEME_STORAGE_KEY,
  bookSessionTransition,
  cancelSessionTransition,
  completeSessionTransition,
  computeMemberBalance,
  createOfferTransition,
  createSeedState,
  formatRelativeTime,
  getActiveLearnerBookings,
  getCancellationPreview,
  getOpenFutureSlots,
  loadPersistedState,
  rateSessionTransition,
  savePersistedState,
} from './store/skillswapStore';

interface ToastNotification {
  id: number;
  kind: 'success' | 'error';
  message: string;
}

export function App() {
  const [state, setState] = useState<SkillSwapState>(() => loadPersistedState());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('marketplace');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<ToastNotification | null>(null);
  const [highlightedSessionId, setHighlightedSessionId] = useState<string | null>(null);
  const [autoCancelRequest, setAutoCancelRequest] = useState<{
    sessionId: string;
    nonce: number;
  } | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  // Persist state to localStorage on every transition
  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Auto-dismiss toast after 5.5s
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showFeedback = (kind: 'success' | 'error', message: string) => {
    setToast({ id: Date.now(), kind, message });
  };

  const activeMember = useMemo(
    () =>
      state.members.find((m) => m.id === state.activeMemberId) ?? state.members[0],
    [state.members, state.activeMemberId],
  );

  const activeBalance = computeMemberBalance(activeMember.id, state.ledger);
  const activeLearnerBookingCount = getActiveLearnerBookings(
    activeMember.id,
    state.sessions,
  ).length;
  const readyMentorCompletionsCount = state.sessions.filter(
    (s) =>
      s.mentorId === activeMember.id &&
      s.status === 'Booked' &&
      Date.now() >= s.startTime,
  ).length;

  const navigateToTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectMember = (memberId: string) => {
    const target = state.members.find((m) => m.id === memberId);
    if (!target) return;
    setHighlightedSessionId(null);
    setAutoCancelRequest(null);
    setState((prev) => ({ ...prev, activeMemberId: memberId }));
    showFeedback(
      'success',
      `Switched active member to ${target.name} (${computeMemberBalance(target.id, state.ledger)} Credits).`,
    );
  };

  const handleResetDemo = () => {
    const fresh = createSeedState(Date.now());
    setState(fresh);
    setSearchQuery('');
    setHighlightedSessionId(null);
    setAutoCancelRequest(null);
    showFeedback(
      'success',
      'Demo reset: fresh relative-time seed data restored (10 starting Credits invariant active).',
    );
  };

  const handleBookSlot = (offerId: string, slotId: string): boolean => {
    const result = bookSessionTransition(
      state,
      activeMember.id,
      offerId,
      slotId,
      Date.now(),
    );
    if (!result.ok) {
      showFeedback('error', result.message);
      return false;
    }
    setState(result.state);
    showFeedback('success', result.message);
    return true;
  };

  const handleCancelSession = (sessionId: string): boolean => {
    const result = cancelSessionTransition(
      state,
      activeMember.id,
      sessionId,
      Date.now(),
    );
    if (!result.ok) {
      showFeedback('error', result.message);
      return false;
    }
    setState(result.state);
    showFeedback('success', result.message);
    return true;
  };

  const handleRateSession = (sessionId: string, rating: number): boolean => {
    const result = rateSessionTransition(
      state,
      activeMember.id,
      sessionId,
      rating,
      Date.now(),
    );
    if (!result.ok) {
      showFeedback('error', result.message);
      return false;
    }
    setState(result.state);
    showFeedback('success', result.message);
    return true;
  };

  const handleCreateOffer = (input: CreateOfferInput): boolean => {
    const result = createOfferTransition(state, activeMember.id, input, Date.now());
    if (!result.ok) {
      showFeedback('error', result.message);
      return false;
    }
    setState(result.state);
    showFeedback('success', result.message);
    return true;
  };

  const handleCompleteSession = (sessionId: string): boolean => {
    const result = completeSessionTransition(
      state,
      activeMember.id,
      sessionId,
      Date.now(),
    );
    if (!result.ok) {
      showFeedback('error', result.message);
      return false;
    }
    setState(result.state);
    showFeedback('success', result.message);
    return true;
  };

  // Hardened 1-click Quick-Test Hub scenarios
  const triggerLessThan2hRefundTest = () => {
    const now = Date.now();
    const candidates = ['mohit', 'priya'];
    for (const memberId of candidates) {
      const target = state.sessions.find(
        (s) =>
          s.learnerId === memberId &&
          s.status === 'Booked' &&
          s.startTime - now < FULL_REFUND_THRESHOLD_MS,
      );
      if (target) {
        const preview = getCancellationPreview(target, now);
        setState((prev) => ({ ...prev, activeMemberId: memberId }));
        setActiveTab('sessions');
        setHighlightedSessionId(target.id);
        setAutoCancelRequest({ sessionId: target.id, nonce: now });
        showFeedback(
          'success',
          `Opened < 2h refund preview for ${target.id} (50% rounded down: ${preview.refundAmount} of ${target.creditCost} Credits).`,
        );
        return;
      }
    }
    setState((prev) => ({ ...prev, activeMemberId: 'mohit' }));
    setActiveTab('sessions');
    showFeedback(
      'error',
      'No < 2h Booked session remaining. Click "Reset Demo" to restore the 45-minute slot.',
    );
  };

  const triggerFullRefundTest = () => {
    const now = Date.now();
    const candidates = ['mohit', 'aarav', 'priya', 'kabir'];
    for (const memberId of candidates) {
      const target = state.sessions.find(
        (s) =>
          s.learnerId === memberId &&
          s.status === 'Booked' &&
          s.startTime - now >= FULL_REFUND_THRESHOLD_MS,
      );
      if (target) {
        setState((prev) => ({ ...prev, activeMemberId: memberId }));
        setActiveTab('sessions');
        setHighlightedSessionId(target.id);
        setAutoCancelRequest({ sessionId: target.id, nonce: now });
        showFeedback(
          'success',
          `Opened >= 2h refund preview for ${target.id} (100% full refund: ${target.creditCost} Credits).`,
        );
        return;
      }
    }
    setState((prev) => ({ ...prev, activeMemberId: 'mohit' }));
    setActiveTab('sessions');
    showFeedback(
      'error',
      'No >= 2h Booked session remaining. Click "Reset Demo" to restore the 5-hour slot.',
    );
  };

  const triggerMentorCompletionTest = () => {
    const now = Date.now();
    const candidates = ['mohit', 'kabir'];
    for (const memberId of candidates) {
      const target = state.sessions.find(
        (s) =>
          s.mentorId === memberId &&
          s.status === 'Booked' &&
          now >= s.startTime,
      );
      if (target) {
        setState((prev) => ({ ...prev, activeMemberId: memberId }));
        setActiveTab('mentor');
        setHighlightedSessionId(target.id);
        setAutoCancelRequest(null);
        showFeedback(
          'success',
          `Ready for mentor completion: ${target.id} started ${formatRelativeTime(target.startTime, now)}. Click "Mark Completed" to earn +${target.creditCost} Credits.`,
        );
        return;
      }
    }
    setState((prev) => ({ ...prev, activeMemberId: 'mohit' }));
    setActiveTab('mentor');
    showFeedback(
      'error',
      'All started mentor sessions are already completed. Click "Reset Demo" to test again.',
    );
  };

  const triggerRateSessionTest = () => {
    const target =
      state.sessions.find(
        (s) =>
          s.learnerId === 'mohit' &&
          s.status === 'Completed' &&
          s.rating === null,
      ) ??
      state.sessions.find(
        (s) => s.learnerId === 'mohit' && s.status === 'Completed',
      );

    setState((prev) => ({ ...prev, activeMemberId: 'mohit' }));
    setActiveTab('sessions');
    setAutoCancelRequest(null);

    if (target) {
      setHighlightedSessionId(target.id);
      showFeedback(
        'success',
        target.rating === null
          ? `Highlighted completed session ${target.id}. Pick 1–5 stars to rate & update the offer average.`
          : `Session ${target.id} is already rated ${target.rating}/5—click "Locked (1 max)" to verify duplicate rating block.`,
      );
    } else {
      showFeedback('error', 'No completed session found. Click "Reset Demo" to restore.');
    }
  };

  const triggerCapGuardTest = () => {
    const now = Date.now();
    const switchedState: SkillSwapState = { ...state, activeMemberId: 'priya' };
    setState(switchedState);
    setActiveTab('marketplace');
    setHighlightedSessionId(null);
    setAutoCancelRequest(null);

    // Find an open future slot Priya does not mentor and attempt to book it
    const candidateOffer = switchedState.offers.find(
      (o) => o.mentorId !== 'priya' && getOpenFutureSlots(o, now).length > 0,
    );
    if (candidateOffer) {
      const slot = getOpenFutureSlots(candidateOffer, now)[0];
      const result = bookSessionTransition(
        switchedState,
        'priya',
        candidateOffer.id,
        slot.id,
        now,
      );
      if (!result.ok) {
        showFeedback('error', result.message);
        return;
      }
      setState(result.state);
      showFeedback('success', result.message);
      return;
    }
    showFeedback(
      'error',
      'Switched to Priya Sharma (3/3 active bookings). Click "Reset Demo" if no open slots remain.',
    );
  };

  const triggerLowCreditsGuardTest = () => {
    const now = Date.now();
    const aaravBalance = computeMemberBalance('aarav', state.ledger);
    const switchedState: SkillSwapState = { ...state, activeMemberId: 'aarav' };
    setState(switchedState);
    setActiveTab('marketplace');
    setHighlightedSessionId(null);
    setAutoCancelRequest(null);

    // Pick an offer costing strictly more than Aarav's current balance
    const expensiveOffer = switchedState.offers
      .filter(
        (o) =>
          o.mentorId !== 'aarav' &&
          o.creditCost > aaravBalance &&
          getOpenFutureSlots(o, now).length > 0,
      )
      .sort((a, b) => b.creditCost - a.creditCost)[0];

    if (expensiveOffer) {
      const slot = getOpenFutureSlots(expensiveOffer, now)[0];
      const result = bookSessionTransition(
        switchedState,
        'aarav',
        expensiveOffer.id,
        slot.id,
        now,
      );
      showFeedback(result.ok ? 'success' : 'error', result.message);
      return;
    }
    showFeedback(
      'error',
      `Switched to Aarav Mehta (${aaravBalance} Credits). Try booking a higher-cost offer to trigger the credit guard.`,
    );
  };

  const quickTestScenarios = [
    {
      label: '< 2h Refund (50%)',
      hint: 'Opens < 2h 50% rounded-down refund preview',
      action: triggerLessThan2hRefundTest,
    },
    {
      label: '>= 2h Refund (100%)',
      hint: 'Opens >= 2h 100% full refund preview',
      action: triggerFullRefundTest,
    },
    {
      label: 'Mentor Completion',
      hint: 'Highlights started session ready to complete',
      action: triggerMentorCompletionTest,
    },
    {
      label: 'Rate Session',
      hint: 'Highlights completed session for 1–5 rating',
      action: triggerRateSessionTest,
    },
    {
      label: 'Cap (3) Guard',
      hint: 'Tests 4th booking block on Priya (3/3 active)',
      action: triggerCapGuardTest,
    },
    {
      label: 'Low Credits Guard',
      hint: 'Tests insufficient credits block on Aarav (2 Credits)',
      action: triggerLowCreditsGuardTest,
    },
  ];

  const tabs: {
    id: WorkspaceTab;
    label: string;
    icon: typeof Compass;
    badge?: string | number;
    badgeTone?: 'indigo' | 'emerald';
  }[] = [
    {
      id: 'marketplace',
      label: 'Skill Marketplace',
      icon: Compass,
      badge: state.offers.length,
    },
    {
      id: 'sessions',
      label: 'My Sessions',
      icon: CalendarCheck2,
      badge: `${activeLearnerBookingCount}/3`,
    },
    {
      id: 'wallet',
      label: 'Credit Wallet',
      icon: Wallet,
      badge: `${activeBalance} Credits`,
      badgeTone: 'emerald',
    },
    {
      id: 'mentor',
      label: 'Mentor Desk',
      icon: Briefcase,
      badge: readyMentorCompletionsCount > 0 ? `${readyMentorCompletionsCount} ready` : undefined,
      badgeTone: 'emerald',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FCFBF9] text-slate-900 transition-colors dark:bg-[#0B0F17] dark:text-slate-100">
      <Navbar
        members={state.members}
        activeMember={activeMember}
        ledger={state.ledger}
        activeTab={activeTab}
        onSelectTab={navigateToTab}
        isDark={isDark}
        onToggleDark={() => setIsDark((d) => !d)}
        onSelectMember={handleSelectMember}
        onResetDemo={handleResetDemo}
      />

      <InkHero onExploreMarketplace={() => navigateToTab('marketplace')} />

      {/* Main Workspace */}
      <main
        ref={workspaceRef}
        className="mx-auto max-w-[1380px] scroll-mt-16 px-4 py-8 sm:px-6"
      >
        {/* Balanced Evaluator Quick-Test Hub */}
        <div className="mb-5 rounded-2xl border border-[#ECEAE4] border-l-4 border-l-[#5B4BFF] bg-white p-3.5 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:border-l-[#818CF8] dark:bg-slate-900">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <FlaskConical className="h-3.5 w-3.5 text-[#5B4BFF] dark:text-indigo-400" />
              <span>Evaluator Quick-Test Hub</span>
            </div>
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              One-click live scenario triggers
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {quickTestScenarios.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                title={item.hint}
                className="inline-flex items-center justify-center rounded-full border border-[#ECEAE4] bg-[#FCFBF9] px-3 py-1.5 text-center text-[11px] font-semibold text-slate-700 transition hover:border-[#5B4BFF]/50 hover:bg-indigo-50/70 hover:text-[#5B4BFF] active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:text-indigo-300"
              >
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Workspace Tab Bar (Single Horizontal Row on Desktop) + Docked Status Bar */}
        <div className="mb-6 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <nav
            aria-label="Workspace Modules"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#ECEAE4] bg-[#F4F2ED] p-1.5 shadow-2xs lg:inline-flex lg:flex-nowrap lg:rounded-full dark:border-slate-800 dark:bg-slate-900"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition lg:rounded-full sm:text-sm ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#5B4BFF] dark:text-indigo-400' : ''
                    }`}
                  />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? 'bg-indigo-50 text-[#5B4BFF] dark:bg-indigo-950/60 dark:text-indigo-300'
                          : tab.badgeTone === 'emerald'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-white/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Docked Status Bar with Active Bookings Progress Indicator */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ECEAE4] bg-white px-4 py-2 text-xs text-slate-600 shadow-2xs xl:justify-end dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <div>
              Acting as{' '}
              <strong className="text-slate-900 dark:text-white">
                {activeMember.name}
              </strong>{' '}
              •{' '}
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {activeBalance} Credits
              </span>
            </div>

            <span className="hidden h-4 w-px bg-[#ECEAE4] sm:inline-block dark:bg-slate-700" />

            <button
              type="button"
              onClick={() => setActiveTab('sessions')}
              className="inline-flex items-center gap-2 font-semibold text-slate-700 transition hover:text-[#5B4BFF] dark:text-slate-200 dark:hover:text-indigo-400"
            >
              <span className="flex items-center gap-1">
                {[0, 1, 2].map((idx) => (
                  <span
                    key={idx}
                    className={`h-2 w-3.5 rounded-full transition-colors ${
                      idx < activeLearnerBookingCount
                        ? activeLearnerBookingCount >= 3
                          ? 'bg-[#FF6B4A]'
                          : 'bg-[#5B4BFF]'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                ))}
              </span>
              <span>
                Active Bookings:{' '}
                <strong
                  className={
                    activeLearnerBookingCount >= 3
                      ? 'text-[#FF6B4A]'
                      : 'text-[#5B4BFF] dark:text-indigo-400'
                  }
                >
                  {activeLearnerBookingCount} / 3
                </strong>
              </span>
            </button>
          </div>
        </div>

        {/* Module Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {activeTab === 'marketplace' && (
              <MarketplaceView
                activeMember={activeMember}
                members={state.members}
                offers={state.offers}
                sessions={state.sessions}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onBookSlot={handleBookSlot}
              />
            )}

            {activeTab === 'sessions' && (
              <SessionsView
                activeMember={activeMember}
                sessions={state.sessions}
                highlightedSessionId={highlightedSessionId}
                autoCancelRequest={autoCancelRequest}
                onCancelSession={handleCancelSession}
                onRateSession={handleRateSession}
              />
            )}

            {activeTab === 'wallet' && (
              <WalletView
                activeMember={activeMember}
                ledger={state.ledger}
                sessions={state.sessions}
                onExportSuccess={(filename) =>
                  showFeedback('success', `Downloaded credit ledger CSV (${filename}).`)
                }
              />
            )}

            {activeTab === 'mentor' && (
              <MentorDeskView
                activeMember={activeMember}
                offers={state.offers}
                sessions={state.sessions}
                highlightedSessionId={highlightedSessionId}
                onCreateOffer={handleCreateOffer}
                onCompleteSession={handleCompleteSession}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-[#ECEAE4] bg-white/80 py-6 text-xs text-slate-500 dark:border-slate-800/80 dark:bg-[#0B0F17] dark:text-slate-400">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <p>
            <strong className="text-slate-800 dark:text-slate-200">SkillSwap</strong> — Peer
            Skill Exchange &amp; Time-Credit Platform • Built by{' '}
            <strong className="text-[#5B4BFF] dark:text-indigo-400">
              Mohit Vishwakarma (Roll No: 2601070059 • MSU ID: 261812200027)
            </strong>
          </p>
          <p>
            State persisted in browser <code className="font-mono">localStorage</code> • Balance = 10
            Starting Credits + Ledger Sum
          </p>
        </div>
      </footer>

      {/* Floating Feedback Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            role="status"
            aria-live="polite"
            className="fixed right-5 bottom-5 left-5 z-50 mx-auto max-w-md sm:left-auto"
          >
            <div
              className={`flex items-start gap-3 rounded-2xl border p-4 shadow-2xl backdrop-blur-md ${
                toast.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50/95 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/95 dark:text-emerald-100'
                  : 'border-rose-200 bg-rose-50/95 text-rose-950 dark:border-rose-800 dark:bg-rose-950/95 dark:text-rose-100'
              }`}
            >
              {toast.kind === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              <p className="flex-1 text-xs leading-relaxed font-semibold">{toast.message}</p>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="rounded-lg p-1 opacity-60 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
