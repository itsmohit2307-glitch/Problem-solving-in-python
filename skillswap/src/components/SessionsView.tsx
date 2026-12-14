import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  ShieldAlert,
  Star,
  XCircle,
} from 'lucide-react';
import {
  MAX_ACTIVE_BOOKINGS,
  Member,
  SessionBooking,
  SessionStatus,
  formatRelativeTime,
  formatSlotTime,
  getCancellationPreview,
} from '../store/skillswapStore';

interface SessionsViewProps {
  activeMember: Member;
  sessions: SessionBooking[];
  highlightedSessionId?: string | null;
  autoCancelRequest?: { sessionId: string; nonce: number } | null;
  onCancelSession: (sessionId: string) => boolean;
  onRateSession: (sessionId: string, rating: number) => boolean;
}

const STATUS_BADGE: Record<SessionStatus, string> = {
  Booked:
    'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800',
  Completed:
    'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
  Cancelled:
    'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700',
};

export function SessionsView({
  activeMember,
  sessions,
  highlightedSessionId = null,
  autoCancelRequest = null,
  onCancelSession,
  onRateSession,
}: SessionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | SessionStatus>('All');
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [hoveredRating, setHoveredRating] = useState<Record<string, number>>({});

  useEffect(() => {
    if (autoCancelRequest) {
      setStatusFilter('All');
      setCancelTargetId(autoCancelRequest.sessionId);
    }
  }, [autoCancelRequest]);

  useEffect(() => {
    if (highlightedSessionId) {
      setStatusFilter('All');
    }
  }, [highlightedSessionId]);

  const now = Date.now();

  const mySessions = useMemo(
    () =>
      sessions
        .filter((s) => s.learnerId === activeMember.id)
        .sort((a, b) => b.startTime - a.startTime),
    [sessions, activeMember.id],
  );

  const activeBookedCount = mySessions.filter((s) => s.status === 'Booked').length;

  const visibleSessions = useMemo(
    () =>
      statusFilter === 'All'
        ? mySessions
        : mySessions.filter((s) => s.status === statusFilter),
    [mySessions, statusFilter],
  );

  const cancelTarget = cancelTargetId
    ? mySessions.find((s) => s.id === cancelTargetId) ?? null
    : null;
  const cancelPreview = cancelTarget ? getCancellationPreview(cancelTarget, now) : null;

  return (
    <div className="space-y-6">
      {/* Header Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ECEAE4] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            My Learning Sessions
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Cancellation Policy: <strong>&ge; 2 hours</strong> before start ={' '}
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              100% Refund
            </span>{' '}
            • <strong>&lt; 2 hours</strong> before start ={' '}
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              50% Refund (rounded down)
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
            <span className="text-slate-500 dark:text-slate-400">Active Bookings: </span>
            <strong
              className={
                activeBookedCount >= MAX_ACTIVE_BOOKINGS
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-indigo-600 dark:text-indigo-400'
              }
            >
              {activeBookedCount} / {MAX_ACTIVE_BOOKINGS}
            </strong>
          </div>

          <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
            {(['All', 'Booked', 'Completed', 'Cancelled'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  statusFilter === tab
                    ? 'bg-white text-indigo-700 shadow-2xs dark:bg-slate-900 dark:text-indigo-300'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sessions List */}
      {visibleSessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <Calendar className="h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            No {statusFilter === 'All' ? '' : statusFilter.toLowerCase()} sessions yet
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            Browse the Skill Marketplace to book a peer learning session using your Credits.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {visibleSessions.map((session) => {
            const isBooked = session.status === 'Booked';
            const isCompleted = session.status === 'Completed';
            const preview = isBooked ? getCancellationPreview(session, now) : null;
            const currentHover = hoveredRating[session.id] ?? 0;

            const isHighlighted = highlightedSessionId === session.id;

            return (
              <motion.div
                layout
                key={session.id}
                className={`flex flex-col justify-between gap-4 rounded-2xl border bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] transition sm:flex-row sm:items-center dark:bg-slate-900 ${
                  isHighlighted
                    ? 'border-[#5B4BFF] ring-2 ring-[#5B4BFF]/25 dark:border-indigo-400 dark:ring-indigo-400/25'
                    : 'border-[#ECEAE4] dark:border-slate-800'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {session.id}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${STATUS_BADGE[session.status]}`}
                    >
                      {session.status}
                    </span>
                    <span className="rounded-md bg-indigo-50/70 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                      {session.category}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {session.offerTitle}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Mentor: <strong>{session.mentorName}</strong> • {session.durationMinutes} min
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-indigo-500" />
                      {formatSlotTime(session.startTime)} ({formatRelativeTime(session.startTime, now)})
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-slate-900 dark:text-white">
                      <Coins className="h-3.5 w-3.5 text-amber-500" />
                      {session.creditCost} {session.creditCost === 1 ? 'Credit' : 'Credits'}
                    </span>
                    {session.status === 'Cancelled' && session.refundAmount !== null && (
                      <span className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400">
                        Refunded {session.refundAmount}{' '}
                        {session.refundAmount === 1 ? 'Credit' : 'Credits'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions Column */}
                <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                  {isBooked && preview && (
                    <>
                      <div
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          preview.isFullRefund
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                        }`}
                      >
                        Cancel window: {preview.refundPercent}% refund ({preview.refundAmount}{' '}
                        {preview.refundAmount === 1 ? 'Credit' : 'Credits'})
                      </div>
                      <button
                        type="button"
                        onClick={() => setCancelTargetId(session.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                      >
                        <XCircle className="h-4 w-4" />
                        Cancel Session
                      </button>
                    </>
                  )}

                  {isCompleted && (
                    <div className="flex flex-col items-start gap-1.5 sm:items-end">
                      {session.rating !== null ? (
                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Rated {session.rating}/5
                          </div>
                          <button
                            type="button"
                            onClick={() => onRateSession(session.id, session.rating!)}
                            title="Test duplicate rating guard"
                            className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                          >
                            Locked (1 max)
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-start gap-1 sm:items-end">
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            Rate this completed session (1–5):
                          </span>
                          <div
                            className="flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 dark:border-amber-800/70 dark:bg-amber-950/30"
                            onMouseLeave={() =>
                              setHoveredRating((prev) => ({ ...prev, [session.id]: 0 }))
                            }
                          >
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                aria-label={`Rate ${star} stars`}
                                onMouseEnter={() =>
                                  setHoveredRating((prev) => ({ ...prev, [session.id]: star }))
                                }
                                onClick={() => onRateSession(session.id, star)}
                                className="p-0.5 transition-transform hover:scale-110"
                              >
                                <Star
                                  className={`h-4 w-4 ${
                                    star <= currentHover
                                      ? 'fill-amber-400 text-amber-500'
                                      : 'text-amber-300 dark:text-amber-700'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {session.status === 'Cancelled' && (
                    <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                      Cancelled • Slot released
                    </span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Refund Preview Confirmation Modal */}
      <AnimatePresence>
        {cancelTarget && cancelPreview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Confirm Session Cancellation
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Review your refund calculation before releasing slot{' '}
                    <span className="font-mono font-semibold">{cancelTarget.id}</span>.
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/60">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Session</span>
                  <span className="text-right font-semibold text-slate-900 dark:text-white">
                    {cancelTarget.offerTitle}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Time Until Start</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {cancelPreview.msUntilStart > 0
                      ? formatRelativeTime(cancelTarget.startTime, now)
                      : `Started (${formatRelativeTime(cancelTarget.startTime, now)})`}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Refund Tier</span>
                  <span
                    className={`font-bold ${
                      cancelPreview.isFullRefund
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {cancelPreview.isFullRefund
                      ? '>= 2 hours before start (100%)'
                      : '< 2 hours before start (50% rounded down)'}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-700">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Credits to Refund
                  </span>
                  <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                    +{cancelPreview.refundAmount}{' '}
                    {cancelPreview.refundAmount === 1 ? 'Credit' : 'Credits'} (of{' '}
                    {cancelTarget.creditCost}{' '}
                    {cancelTarget.creditCost === 1 ? 'Credit' : 'Credits'})
                  </span>
                </div>
              </div>

              {!cancelPreview.isFullRefund && (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>
                    Late cancellation (&lt; 2h): floor({cancelTarget.creditCost} / 2) ={' '}
                    {cancelPreview.refundAmount}{' '}
                    {cancelPreview.refundAmount === 1 ? 'Credit' : 'Credits'} returned.
                  </span>
                </div>
              )}

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCancelTargetId(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Keep Booking
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCancelSession(cancelTarget.id);
                    setCancelTargetId(null);
                  }}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-700"
                >
                  Confirm Cancel &amp; Refund
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
