import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Coins,
  Lock,
  Plus,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import {
  CreateOfferInput,
  MAX_OFFER_CREDITS,
  MIN_OFFER_CREDITS,
  Member,
  SKILL_CATEGORIES,
  SessionBooking,
  SessionStatus,
  SkillCategory,
  SkillLevel,
  SkillOffer,
  computeOfferRating,
  formatRelativeTime,
  formatSlotTime,
  getOpenFutureSlots,
} from '../store/skillswapStore';

interface MentorDeskViewProps {
  activeMember: Member;
  offers: SkillOffer[];
  sessions: SessionBooking[];
  highlightedSessionId?: string | null;
  onCreateOffer: (input: CreateOfferInput) => boolean;
  onCompleteSession: (sessionId: string) => boolean;
}

const STATUS_STYLE: Record<SessionStatus, string> = {
  Booked:
    'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800',
  Completed:
    'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
  Cancelled:
    'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700',
};

function toDatetimeLocalValue(epochMs: number): string {
  const date = new Date(epochMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function MentorDeskView({
  activeMember,
  offers,
  sessions,
  highlightedSessionId = null,
  onCreateOffer,
  onCompleteSession,
}: MentorDeskViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SkillCategory>('Coding & AI');
  const [level, setLevel] = useState<SkillLevel>('Intermediate');
  const [durationMinutes, setDurationMinutes] = useState<30 | 60>(60);
  const [creditCost, setCreditCost] = useState<string>('2');
  const [tagsInput, setTagsInput] = useState('');
  const [slotInput, setSlotInput] = useState(() =>
    toDatetimeLocalValue(Date.now() + 3 * 60 * 60 * 1000),
  );
  const [slotTimes, setSlotTimes] = useState<number[]>(() => [
    Date.now() + 4 * 60 * 60 * 1000,
    Date.now() + 28 * 60 * 60 * 1000,
  ]);
  const [formError, setFormError] = useState<string | null>(null);

  const now = Date.now();

  const mentorOffers = useMemo(
    () => offers.filter((o) => o.mentorId === activeMember.id),
    [offers, activeMember.id],
  );

  // Bookings on mentor's offers sorted ascending by start time
  const mentorBookings = useMemo(
    () =>
      sessions
        .filter((s) => s.mentorId === activeMember.id)
        .sort((a, b) => a.startTime - b.startTime),
    [sessions, activeMember.id],
  );

  const handleAddSlotFromPicker = () => {
    setFormError(null);
    const parsed = new Date(slotInput).getTime();
    if (!Number.isFinite(parsed)) {
      setFormError('Please select a valid date and time for the slot.');
      return;
    }
    if (parsed <= Date.now()) {
      setFormError('Added time slot must be in the future.');
      return;
    }
    if (slotTimes.some((t) => Math.abs(t - parsed) < durationMinutes * 60 * 1000)) {
      setFormError('That slot overlaps with an already added slot.');
      return;
    }
    setSlotTimes((prev) => [...prev, parsed].sort((a, b) => a - b));
  };

  const handleAddPresetSlot = (hoursFromNow: number) => {
    setFormError(null);
    const candidate = Date.now() + hoursFromNow * 60 * 60 * 1000;
    if (slotTimes.some((t) => Math.abs(t - candidate) < durationMinutes * 60 * 1000)) {
      setFormError('Preset slot overlaps with an existing slot.');
      return;
    }
    setSlotTimes((prev) => [...prev, candidate].sort((a, b) => a - b));
  };

  const handleSubmitOffer = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedCost = Number(creditCost);
    if (!title.trim()) {
      setFormError('Offer title cannot be empty.');
      return;
    }
    if (!description.trim()) {
      setFormError('Offer description cannot be empty.');
      return;
    }
    if (
      !Number.isInteger(parsedCost) ||
      parsedCost < MIN_OFFER_CREDITS ||
      parsedCost > MAX_OFFER_CREDITS
    ) {
      setFormError(
        `Credit cost must be a whole number between ${MIN_OFFER_CREDITS} and ${MAX_OFFER_CREDITS} Credits.`,
      );
      return;
    }
    if (slotTimes.length === 0) {
      setFormError('Please include at least 1 upcoming open time slot.');
      return;
    }

    const ok = onCreateOffer({
      title,
      description,
      category,
      level,
      durationMinutes,
      creditCost: parsedCost,
      tags: tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      slotStartTimes: slotTimes,
    });

    if (ok) {
      setTitle('');
      setDescription('');
      setTagsInput('');
      setCreditCost('2');
      setSlotTimes([
        Date.now() + 4 * 60 * 60 * 1000,
        Date.now() + 28 * 60 * 60 * 1000,
      ]);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Left Column: Create New Offer Form */}
      <div className="lg:col-span-5">
        <div className="rounded-2xl border border-[#ECEAE4] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <CalendarPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Create Skill Offer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Publish a mentoring session (1–5 Credits)
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmitOffer} className="mt-5 space-y-4">
            {formError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Offer Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. FastAPI Microservices & Pydantic v2"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Description *
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will the learner walk away with in this session?"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SkillCategory)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {SKILL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Level
                </label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as SkillLevel)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Duration
                </label>
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) as 30 | 60)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value={30}>30 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Credit Cost (1–5 Credits)
                </label>
                <input
                  type="number"
                  value={creditCost}
                  onChange={(e) => setCreditCost(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Skill Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Python, APIs, Backend"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {/* Open Time Slots Builder */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Open Time Slots ({slotTimes.length})
                </span>
                <div className="flex gap-1">
                  {[3, 24, 48].map((hrs) => (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => handleAddPresetSlot(hrs)}
                      className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-slate-200 hover:bg-indigo-50 dark:bg-slate-800 dark:text-indigo-300 dark:ring-slate-700"
                    >
                      +{hrs}h
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-2.5 flex gap-2">
                <input
                  type="datetime-local"
                  value={slotInput}
                  onChange={(e) => setSlotInput(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleAddSlotFromPicker}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              {slotTimes.length === 0 ? (
                <p className="mt-2.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  0 slots added — at least 1 upcoming slot is required.
                </p>
              ) : (
                <div className="mt-2.5 space-y-1.5">
                  {slotTimes.map((ts) => (
                    <div
                      key={ts}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                    >
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {formatSlotTime(ts)} ({formatRelativeTime(ts, now)})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSlotTimes((prev) => prev.filter((item) => item !== ts))
                        }
                        aria-label="Remove slot"
                        className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#5B4BFF] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4A3AE8]"
            >
              Publish Skill Offer
            </button>
          </form>
        </div>
      </div>

      {/* Right Column: Mentor Bookings Queue & Published Offers */}
      <div className="space-y-6 lg:col-span-7">
        {/* Bookings on Mentor's Offers */}
        <div className="rounded-2xl border border-[#ECEAE4] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Bookings on Your Offers ({mentorBookings.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Sorted by start time. Sessions can be marked Completed only after their start time.
              </p>
            </div>
          </div>

          {mentorBookings.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center dark:border-slate-800">
              <Users className="h-9 w-9 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                No learner bookings on {activeMember.name}’s offers yet.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {mentorBookings.map((booking) => {
                const hasStarted = now >= booking.startTime;
                const isBooked = booking.status === 'Booked';
                const canCompleteNow = isBooked && hasStarted;
                const isHighlighted = highlightedSessionId === booking.id;

                return (
                  <div
                    key={booking.id}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition sm:flex-row sm:items-center ${
                      isHighlighted
                        ? 'border-[#5B4BFF] bg-indigo-50/40 ring-2 ring-[#5B4BFF]/25 dark:border-indigo-400 dark:bg-indigo-950/30 dark:ring-indigo-400/25'
                        : canCompleteNow
                          ? 'border-emerald-300/90 bg-emerald-50/40 dark:border-emerald-800/70 dark:bg-emerald-950/20'
                          : 'border-slate-200/80 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                          {booking.id}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ${STATUS_STYLE[booking.status]}`}
                        >
                          {booking.status}
                        </span>
                        {canCompleteNow && (
                          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            Ready to Complete
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {booking.offerTitle}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                        <span>
                          Learner: <strong>{booking.learnerName}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-indigo-500" />
                          {formatSlotTime(booking.startTime)} ({formatRelativeTime(booking.startTime, now)})
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-slate-900 dark:text-white">
                          <Coins className="h-3.5 w-3.5 text-amber-500" />
                          {booking.creditCost}{' '}
                          {booking.creditCost === 1 ? 'Credit' : 'Credits'}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isBooked ? (
                        <button
                          type="button"
                          onClick={() => onCompleteSession(booking.id)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                            canCompleteNow
                              ? 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600'
                              : 'border border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {canCompleteNow ? (
                            <>
                              <CheckCircle2 className="h-4 w-4" />
                              Mark Completed (+{booking.creditCost} Credits)
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5 text-amber-500" />
                              Locked until start ({formatRelativeTime(booking.startTime, now)})
                            </>
                          )}
                        </button>
                      ) : booking.status === 'Completed' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" />
                          +{booking.creditCost} Credits Paid
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-slate-400">
                          Cancelled by learner
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Mentor's Published Offers Summary */}
        <div className="rounded-2xl border border-[#ECEAE4] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Your Published Skill Offers ({mentorOffers.length})
          </h2>

          {mentorOffers.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              You haven’t published any offers yet. Use the form on the left to list your first skill!
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {mentorOffers.map((offer) => {
                const openCount = getOpenFutureSlots(offer, now).length;
                const { averageRating, ratingCount } = computeOfferRating(offer, sessions);
                return (
                  <div
                    key={offer.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {offer.category}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {ratingCount > 0 ? `${averageRating.toFixed(1)} (${ratingCount})` : 'New'}
                      </span>
                    </div>
                    <h3 className="mt-1 line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">
                      {offer.title}
                    </h3>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {offer.creditCost} {offer.creditCost === 1 ? 'Credit' : 'Credits'} •{' '}
                        {offer.durationMinutes}m
                      </span>
                      <span>
                        {openCount} open {openCount === 1 ? 'slot' : 'slots'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
