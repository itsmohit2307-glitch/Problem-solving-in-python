export const STORAGE_KEY = 'skillswap_state_v1';
export const THEME_STORAGE_KEY = 'skillswap_theme_v1';

export const STARTING_CREDITS = 10;
export const MAX_ACTIVE_BOOKINGS = 3;
export const MIN_OFFER_CREDITS = 1;
export const MAX_OFFER_CREDITS = 5;
export const FULL_REFUND_THRESHOLD_MS = 2 * 60 * 60 * 1000; // 2 hours

export const SKILL_CATEGORIES = [
  'Coding & AI',
  'Design & Creative',
  'Music & Arts',
  'Math & Science',
  'Communication',
  'Productivity & Career',
] as const;

export type SkillCategory = (typeof SKILL_CATEGORIES)[number];
export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type SessionStatus = 'Booked' | 'Completed' | 'Cancelled';
export type LedgerEntryType = 'BOOKING_DEBIT' | 'CANCELLATION_REFUND' | 'MENTOR_EARNING';

export interface Member {
  id: string;
  name: string;
  rollNo?: string;
  msuId?: string;
  roleNote: string;
  headline: string;
  initials: string;
  accentGradient: string;
}

export interface OfferSlot {
  id: string;
  startTime: number;
  endTime: number;
  bookedBySessionId: string | null;
}

export interface SkillOffer {
  id: string;
  title: string;
  description: string;
  mentorId: string;
  mentorName: string;
  category: SkillCategory;
  level: SkillLevel;
  durationMinutes: 30 | 60;
  creditCost: number;
  tags: string[];
  baseRatingSum: number;
  baseRatingCount: number;
  slots: OfferSlot[];
  createdAt: number;
}

export interface SessionBooking {
  id: string;
  offerId: string;
  slotId: string;
  offerTitle: string;
  category: SkillCategory;
  mentorId: string;
  mentorName: string;
  learnerId: string;
  learnerName: string;
  startTime: number;
  endTime: number;
  durationMinutes: 30 | 60;
  creditCost: number;
  status: SessionStatus;
  createdAt: number;
  completedAt: number | null;
  cancelledAt: number | null;
  refundAmount: number | null;
  rating: number | null;
  ratedAt: number | null;
}

export interface LedgerEntry {
  transactionId: string;
  memberId: string;
  type: LedgerEntryType;
  amount: number;
  timestamp: number;
  relatedSessionId: string;
  relatedOfferId: string;
  description: string;
}

export interface SkillSwapState {
  version: number;
  activeMemberId: string;
  members: Member[];
  offers: SkillOffer[];
  sessions: SessionBooking[];
  ledger: LedgerEntry[];
  nextBookingSeq: number;
  nextTxSeq: number;
  nextOfferSeq: number;
  seededAt: number;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  message: string;
  state: SkillSwapState;
  data?: T;
}

export interface CancellationPreview {
  isFullRefund: boolean;
  refundAmount: number;
  refundPercent: 100 | 50;
  msUntilStart: number;
}

export interface CreateOfferInput {
  title: string;
  description: string;
  category: SkillCategory;
  level: SkillLevel;
  durationMinutes: 30 | 60;
  creditCost: number;
  tags: string[];
  slotStartTimes: number[];
}

export interface MentorLeaderboardEntry {
  mentorId: string;
  mentorName: string;
  initials: string;
  accentGradient: string;
  headline: string;
  completedSessions: number;
  averageRating: number;
  ratingCount: number;
  offerCount: number;
}

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

/**
 * Computes a member's credit balance strictly from STARTING_CREDITS + sum(ledger entries).
 * Balance is never stored as a separate writable field.
 */
export function computeMemberBalance(memberId: string, ledger: LedgerEntry[]): number {
  const delta = ledger
    .filter((entry) => entry.memberId === memberId)
    .reduce((sum, entry) => sum + entry.amount, 0);
  return STARTING_CREDITS + delta;
}

/**
 * Computes total credits currently held in escrow for a learner's active (Booked) sessions.
 */
export function computeEscrowCredits(memberId: string, sessions: SessionBooking[]): number {
  return sessions
    .filter((session) => session.learnerId === memberId && session.status === 'Booked')
    .reduce((sum, session) => sum + session.creditCost, 0);
}

/**
 * Computes dynamic average rating and count for an offer, combining historical
 * base reviews with live learner ratings recorded on completed sessions.
 */
export function computeOfferRating(
  offer: SkillOffer,
  sessions: SessionBooking[],
): { averageRating: number; ratingCount: number } {
  const liveRatings = sessions.filter(
    (s) => s.offerId === offer.id && s.status === 'Completed' && s.rating !== null,
  );
  const totalCount = offer.baseRatingCount + liveRatings.length;
  if (totalCount === 0) {
    return { averageRating: 0, ratingCount: 0 };
  }
  const totalSum =
    offer.baseRatingSum + liveRatings.reduce((sum, s) => sum + (s.rating ?? 0), 0);
  return {
    averageRating: Math.round((totalSum / totalCount) * 10) / 10,
    ratingCount: totalCount,
  };
}

/**
 * Returns open, future slots for an offer (available for booking right now).
 */
export function getOpenFutureSlots(offer: SkillOffer, now = Date.now()): OfferSlot[] {
  return offer.slots
    .filter((slot) => slot.bookedBySessionId === null && slot.startTime > now)
    .sort((a, b) => a.startTime - b.startTime);
}

/**
 * Returns active (Booked) sessions for a learner.
 */
export function getActiveLearnerBookings(
  learnerId: string,
  sessions: SessionBooking[],
): SessionBooking[] {
  return sessions.filter((s) => s.learnerId === learnerId && s.status === 'Booked');
}

/**
 * Computes refund preview before confirming cancellation.
 * >= 2 hours before start: 100% refund.
 * < 2 hours before start: 50% refund rounded down (Math.floor(cost / 2)).
 */
export function getCancellationPreview(
  session: SessionBooking,
  now = Date.now(),
): CancellationPreview {
  const msUntilStart = session.startTime - now;
  const isFullRefund = msUntilStart >= FULL_REFUND_THRESHOLD_MS;
  const refundAmount = isFullRefund
    ? session.creditCost
    : Math.floor(session.creditCost / 2);
  return {
    isFullRefund,
    refundAmount,
    refundPercent: isFullRefund ? 100 : 50,
    msUntilStart,
  };
}

export function formatSlotTime(timestamp: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diffMs = timestamp - now;
  const absMs = Math.abs(diffMs);
  const mins = Math.round(absMs / MIN);

  if (mins < 1) return 'just now';
  if (mins < 60) {
    return diffMs >= 0 ? `in ${mins}m` : `${mins}m ago`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) {
    const label = remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
    return diffMs >= 0 ? `in ${label}` : `${label} ago`;
  }
  const days = Math.round(hours / 24);
  return diffMs >= 0 ? `in ${days}d` : `${days}d ago`;
}

function makeSlot(
  offerId: string,
  index: number,
  startTime: number,
  durationMinutes: 30 | 60,
  bookedBySessionId: string | null = null,
): OfferSlot {
  return {
    id: `${offerId}-S${index}`,
    startTime,
    endTime: startTime + durationMinutes * MIN,
    bookedBySessionId,
  };
}

/**
 * Generates fresh relative-time seed data anchored to `now`.
 * All balances strictly derive from STARTING_CREDITS + ledger entries.
 */
export function createSeedState(now = Date.now()): SkillSwapState {
  const members: Member[] = [
    {
      id: 'mohit',
      name: 'Mohit Vishwakarma',
      rollNo: '2601070059',
      msuId: '261812200027',
      roleNote: 'Primary Evaluator • Balanced Learner & Mentor',
      headline: 'Full-Stack React & UI/UX Prototyping Mentor',
      initials: 'MV',
      accentGradient: 'from-indigo-500 to-violet-600',
    },
    {
      id: 'aarav',
      name: 'Aarav Mehta',
      roleNote: 'Low Credits (2 Credits) • Budget Guard Test',
      headline: 'Backend Systems & SQL Enthusiast',
      initials: 'AM',
      accentGradient: 'from-amber-500 to-orange-600',
    },
    {
      id: 'priya',
      name: 'Priya Sharma',
      roleNote: '3 Active Bookings • Cap & Overlap Test',
      headline: 'Acoustic Fingerstyle & Applied Math Mentor',
      initials: 'PS',
      accentGradient: 'from-emerald-500 to-teal-600',
    },
    {
      id: 'kabir',
      name: 'Kabir Nair',
      roleNote: 'Active Mentor • Completion Ready',
      headline: 'Python, Linear Algebra & SQL Performance Mentor',
      initials: 'KN',
      accentGradient: 'from-sky-500 to-blue-600',
    },
    {
      id: 'ananya',
      name: 'Ananya Iyer',
      roleNote: 'Fresh Learner • 10 Credits, 0 Bookings',
      headline: 'Design Systems & Public Speaking Coach',
      initials: 'AI',
      accentGradient: 'from-rose-500 to-pink-600',
    },
  ];

  const offers: SkillOffer[] = [
    {
      id: 'OFF-101',
      title: 'Python Data Structures & Fast Problem Solving',
      description:
        'Master trees, heaps, sliding windows, and clean Pythonic patterns through live whiteboard coding.',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      category: 'Coding & AI',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 2,
      tags: ['Python', 'Algorithms', 'DSA'],
      baseRatingSum: 4.9 * 10,
      baseRatingCount: 10,
      createdAt: now - 10 * 24 * HOUR,
      slots: [
        makeSlot('OFF-101', 1, now + 45 * MIN, 60, null), // < 2h open slot
        makeSlot('OFF-101', 2, now + 5 * HOUR, 60, null), // >= 2h open slot
        makeSlot('OFF-101', 3, now - 2 * HOUR, 60, null), // past slot for guard testing
        makeSlot('OFF-101', 4, now + 26 * HOUR, 60, null),
      ],
    },
    {
      id: 'OFF-102',
      title: 'UI/UX Prototyping with Figma Auto-Layout',
      description:
        'Build responsive component libraries, interactive micro-flows, and developer-ready design specs.',
      mentorId: 'mohit',
      mentorName: 'Mohit Vishwakarma',
      category: 'Design & Creative',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 3,
      tags: ['Figma Prototyping', 'UI/UX Prototyping', 'Figma'],
      baseRatingSum: 4.9 * 11,
      baseRatingCount: 11,
      createdAt: now - 9 * 24 * HOUR,
      slots: [
        makeSlot('OFF-102', 1, now - 35 * MIN, 60, 'BK-1001'), // ready for Mohit to complete
        makeSlot('OFF-102', 2, now + 4 * HOUR, 60, 'BK-1002'), // upcoming in Mohit's Mentor Desk
        makeSlot('OFF-102', 3, now + 28 * HOUR, 60, null),
        makeSlot('OFF-102', 4, now + 52 * HOUR, 60, null),
      ],
    },
    {
      id: 'OFF-103',
      title: 'Acoustic Guitar Fingerstyle Foundations',
      description:
        'Learn alternating bass thumb independence, clean chord transitions, and rhythmic groove.',
      mentorId: 'priya',
      mentorName: 'Priya Sharma',
      category: 'Music & Arts',
      level: 'Beginner',
      durationMinutes: 30,
      creditCost: 2,
      tags: ['Acoustic Guitar', 'Guitar', 'Fingerstyle'],
      baseRatingSum: 4.8 * 8,
      baseRatingCount: 8,
      createdAt: now - 8 * 24 * HOUR,
      slots: [
        makeSlot('OFF-103', 1, now + 45 * MIN, 30, 'BK-1003'), // Mohit < 2h refund test
        makeSlot('OFF-103', 2, now + 30 * HOUR, 30, null),
        makeSlot('OFF-103', 3, now + 72 * HOUR, 30, null),
      ],
    },
    {
      id: 'OFF-104',
      title: 'Linear Algebra Intuition: Eigenvalues & SVD',
      description:
        'Geometric intuition behind matrix transformations, spectral decomposition, and ML applications.',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      category: 'Math & Science',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 3,
      tags: ['Linear Algebra', 'Math', 'ML Foundations'],
      baseRatingSum: 4.9 * 14,
      baseRatingCount: 14,
      createdAt: now - 8 * 24 * HOUR,
      slots: [
        makeSlot('OFF-104', 1, now + 5 * HOUR, 60, 'BK-1004'), // Mohit >= 2h 100% refund test
        makeSlot('OFF-104', 2, now + 25 * HOUR, 60, null),
        makeSlot('OFF-104', 3, now + 49 * HOUR, 60, null),
      ],
    },
    {
      id: 'OFF-105',
      title: 'Public Speaking & High-Impact Storytelling',
      description:
        'Structure crisp 3-minute demos, eliminate filler words, and command stage presence online or live.',
      mentorId: 'ananya',
      mentorName: 'Ananya Iyer',
      category: 'Communication',
      level: 'Beginner',
      durationMinutes: 30,
      creditCost: 2,
      tags: ['Public Speaking', 'Pitching', 'Storytelling'],
      baseRatingSum: 4.7 * 8,
      baseRatingCount: 8,
      createdAt: now - 7 * 24 * HOUR,
      slots: [
        makeSlot('OFF-105', 1, now + 45 * MIN, 30, 'BK-1005'), // Priya booking 2
        makeSlot('OFF-105', 2, now + 6 * HOUR, 30, null),
        makeSlot('OFF-105', 3, now + 50 * HOUR, 30, null),
      ],
    },
    {
      id: 'OFF-106',
      title: 'React 19 + TypeScript State Architecture',
      description:
        'Design predictable stores, typed reducer invariants, and zero-flicker client persistence patterns.',
      mentorId: 'mohit',
      mentorName: 'Mohit Vishwakarma',
      category: 'Coding & AI',
      level: 'Advanced',
      durationMinutes: 60,
      creditCost: 3,
      tags: ['React', 'TypeScript', 'Architecture'],
      baseRatingSum: 5.0 * 9,
      baseRatingCount: 9,
      createdAt: now - 7 * 24 * HOUR,
      slots: [
        makeSlot('OFF-106', 1, now - 26 * HOUR, 60, 'BK-1006'),
        makeSlot('OFF-106', 2, now + 29 * HOUR, 60, null),
        makeSlot('OFF-106', 3, now + 55 * HOUR, 60, null),
      ],
    },
    {
      id: 'OFF-107',
      title: 'SQL Query Tuning & Indexing Deep Dive',
      description:
        'Read EXPLAIN ANALYZE plans, design composite B-Tree indexes, and eliminate N+1 bottlenecks.',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      category: 'Coding & AI',
      level: 'Advanced',
      durationMinutes: 60,
      creditCost: 4,
      tags: ['SQL', 'PostgreSQL', 'Performance'],
      baseRatingSum: 4.8 * 11,
      baseRatingCount: 11,
      createdAt: now - 6 * 24 * HOUR,
      slots: [
        makeSlot('OFF-107', 1, now - 35 * MIN, 60, 'BK-1007'), // ready for Kabir to complete
        makeSlot('OFF-107', 2, now + 3 * HOUR, 60, 'BK-1008'), // Aarav booking (upcoming)
        makeSlot('OFF-107', 3, now + 32 * HOUR, 60, null),
        makeSlot('OFF-107', 4, now + 80 * HOUR, 60, null),
      ],
    },
    {
      id: 'OFF-108',
      title: 'Design Systems & Tailwind Token Architecture',
      description:
        'Craft accessible dark/light color scales, spacing rhythms, and reusable UI primitives.',
      mentorId: 'ananya',
      mentorName: 'Ananya Iyer',
      category: 'Design & Creative',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 3,
      tags: ['Tailwind CSS', 'Design Systems', 'Tokens'],
      baseRatingSum: 4.8 * 7,
      baseRatingCount: 7,
      createdAt: now - 6 * 24 * HOUR,
      slots: [
        makeSlot('OFF-108', 3, now + 50 * MIN, 60, null), // < 2h open 3-Credit slot (tests floor(3/2)=1 & overlap)
        makeSlot('OFF-108', 1, now + 7 * HOUR, 60, null),
        makeSlot('OFF-108', 2, now + 36 * HOUR, 60, null),
      ],
    },
    {
      id: 'OFF-109',
      title: 'Calculus & Differential Equations Clinic',
      description:
        'Hands-on problem-solving clinic covering integration tricks, ODEs, and series convergence.',
      mentorId: 'priya',
      mentorName: 'Priya Sharma',
      category: 'Math & Science',
      level: 'Beginner',
      durationMinutes: 30,
      creditCost: 1,
      tags: ['Calculus', 'ODEs', 'Problem Solving'],
      baseRatingSum: 4.6 * 6,
      baseRatingCount: 6,
      createdAt: now - 5 * 24 * HOUR,
      slots: [
        makeSlot('OFF-109', 1, now + 24 * HOUR, 30, null),
        makeSlot('OFF-109', 2, now + 48 * HOUR, 30, null),
        makeSlot('OFF-109', 3, now + 96 * HOUR, 30, null),
      ],
    },
    {
      id: 'OFF-110',
      title: 'Technical Interview Mock & Resume Tear-Down',
      description:
        'Real-time mock interview with calibrated rubric feedback and bullet-by-bullet resume polish.',
      mentorId: 'ananya',
      mentorName: 'Ananya Iyer',
      category: 'Productivity & Career',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 2,
      tags: ['Interviews', 'Resume', 'Career'],
      baseRatingSum: 4.9 * 15,
      baseRatingCount: 15,
      createdAt: now - 5 * 24 * HOUR,
      slots: [
        // Intentionally 0 open future slots so this offer renders as "Fully Booked"
        makeSlot('OFF-110', 1, now + 8 * HOUR, 60, 'BK-1010'),
      ],
    },
    {
      id: 'OFF-111',
      title: 'Vocal Warmups & Stage Confidence Lab',
      description:
        'Breath control, projection exercises, and overcoming mic anxiety for singers and speakers.',
      mentorId: 'priya',
      mentorName: 'Priya Sharma',
      category: 'Music & Arts',
      level: 'Intermediate',
      durationMinutes: 30,
      creditCost: 2,
      tags: ['Vocals', 'Breathwork', 'Performance'],
      baseRatingSum: 4.7 * 5,
      baseRatingCount: 5,
      createdAt: now - 4 * 24 * HOUR,
      slots: [
        makeSlot('OFF-111', 1, now - 50 * HOUR, 30, 'BK-1015'),
        makeSlot('OFF-111', 2, now + 10 * HOUR, 30, null),
        makeSlot('OFF-111', 3, now + 58 * HOUR, 30, null),
      ],
    },
    {
      id: 'OFF-112',
      title: 'Notion Second Brain & Study Workflows',
      description:
        'Organize semester notes, spaced-repetition trackers, and sprint boards in one clean workspace.',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      category: 'Productivity & Career',
      level: 'Beginner',
      durationMinutes: 30,
      creditCost: 1,
      tags: ['Notion', 'Productivity', 'Study Systems'],
      baseRatingSum: 4.5 * 6,
      baseRatingCount: 6,
      createdAt: now - 3 * 24 * HOUR,
      slots: [
        makeSlot('OFF-112', 1, now - 60 * HOUR, 30, 'BK-1013'),
        makeSlot('OFF-112', 2, now + 2 * HOUR, 30, null),
        makeSlot('OFF-112', 3, now + 27 * HOUR, 30, null),
      ],
    },
    {
      id: 'OFF-113',
      title: 'Prompt Engineering & Eval Harness Design',
      description:
        'Build systematic prompt benchmarks, structured JSON outputs, and hallucination regression suites.',
      mentorId: 'mohit',
      mentorName: 'Mohit Vishwakarma',
      category: 'Coding & AI',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 5,
      tags: ['LLM Evals', 'Prompting', 'AI Agents'],
      baseRatingSum: 4.9 * 8,
      baseRatingCount: 8,
      createdAt: now - 2 * 24 * HOUR,
      slots: [
        makeSlot('OFF-113', 1, now + 34 * HOUR, 60, null),
        makeSlot('OFF-113', 2, now + 76 * HOUR, 60, null),
      ],
    },
    {
      id: 'OFF-114',
      title: 'Debate Structure & Persuasive Pitching',
      description:
        'Learn rebuttal framing, evidence signposting, and executive Q&A defense under time pressure.',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      category: 'Communication',
      level: 'Advanced',
      durationMinutes: 30,
      creditCost: 2,
      tags: ['Debate', 'Persuasion', 'Public Speaking'],
      baseRatingSum: 4.8 * 8,
      baseRatingCount: 8,
      createdAt: now - 2 * 24 * HOUR,
      slots: [
        makeSlot('OFF-114', 1, now - 48 * HOUR, 30, 'BK-1009'),
        makeSlot('OFF-114', 2, now + 45 * MIN, 30, null), // < 2h open slot
        makeSlot('OFF-114', 3, now + 20 * HOUR, 30, null),
        makeSlot('OFF-114', 4, now + 66 * HOUR, 30, null),
      ],
    },
  ];

  // Add completed historical slots referenced by BK-1011 & BK-1014 cleanly
  offers[0].slots.push(makeSlot('OFF-101', 5, now - 72 * HOUR, 60, 'BK-1014'));
  offers[2].slots.push(makeSlot('OFF-103', 4, now - 80 * HOUR, 30, 'BK-1011'));

  const sessions: SessionBooking[] = [
    {
      id: 'BK-1001',
      offerId: 'OFF-102',
      slotId: 'OFF-102-S1',
      offerTitle: 'UI/UX Prototyping with Figma Auto-Layout',
      category: 'Design & Creative',
      mentorId: 'mohit',
      mentorName: 'Mohit Vishwakarma',
      learnerId: 'kabir',
      learnerName: 'Kabir Nair',
      startTime: now - 35 * MIN,
      endTime: now + 25 * MIN,
      durationMinutes: 60,
      creditCost: 3,
      status: 'Booked',
      createdAt: now - 20 * HOUR,
      completedAt: null,
      cancelledAt: null,
      refundAmount: null,
      rating: null,
      ratedAt: null,
    },
    {
      id: 'BK-1002',
      offerId: 'OFF-102',
      slotId: 'OFF-102-S2',
      offerTitle: 'UI/UX Prototyping with Figma Auto-Layout',
      category: 'Design & Creative',
      mentorId: 'mohit',
      mentorName: 'Mohit Vishwakarma',
      learnerId: 'priya',
      learnerName: 'Priya Sharma',
      startTime: now + 4 * HOUR,
      endTime: now + 5 * HOUR,
      durationMinutes: 60,
      creditCost: 3,
      status: 'Booked',
      createdAt: now - 16 * HOUR,
      completedAt: null,
      cancelledAt: null,
      refundAmount: null,
      rating: null,
      ratedAt: null,
    },
    {
      id: 'BK-1003',
      offerId: 'OFF-103',
      slotId: 'OFF-103-S1',
      offerTitle: 'Acoustic Guitar Fingerstyle Foundations',
      category: 'Music & Arts',
      mentorId: 'priya',
      mentorName: 'Priya Sharma',
      learnerId: 'mohit',
      learnerName: 'Mohit Vishwakarma',
      startTime: now + 45 * MIN,
      endTime: now + 75 * MIN,
      durationMinutes: 30,
      creditCost: 2,
      status: 'Booked',
      createdAt: now - 12 * HOUR,
      completedAt: null,
      cancelledAt: null,
      refundAmount: null,
      rating: null,
      ratedAt: null,
    },
    {
      id: 'BK-1004',
      offerId: 'OFF-104',
      slotId: 'OFF-104-S1',
      offerTitle: 'Linear Algebra Intuition: Eigenvalues & SVD',
      category: 'Math & Science',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      learnerId: 'mohit',
      learnerName: 'Mohit Vishwakarma',
      startTime: now + 5 * HOUR,
      endTime: now + 6 * HOUR,
      durationMinutes: 60,
      creditCost: 3,
      status: 'Booked',
      createdAt: now - 10 * HOUR,
      completedAt: null,
      cancelledAt: null,
      refundAmount: null,
      rating: null,
      ratedAt: null,
    },
    {
      id: 'BK-1005',
      offerId: 'OFF-105',
      slotId: 'OFF-105-S1',
      offerTitle: 'Public Speaking & High-Impact Storytelling',
      category: 'Communication',
      mentorId: 'ananya',
      mentorName: 'Ananya Iyer',
      learnerId: 'priya',
      learnerName: 'Priya Sharma',
      startTime: now + 45 * MIN,
      endTime: now + 75 * MIN,
      durationMinutes: 30,
      creditCost: 2,
      status: 'Booked',
      createdAt: now - 9 * HOUR,
      completedAt: null,
      cancelledAt: null,
      refundAmount: null,
      rating: null,
      ratedAt: null,
    },
    {
      id: 'BK-1006',
      offerId: 'OFF-106',
      slotId: 'OFF-106-S1',
      offerTitle: 'React 19 + TypeScript State Architecture',
      category: 'Coding & AI',
      mentorId: 'mohit',
      mentorName: 'Mohit Vishwakarma',
      learnerId: 'aarav',
      learnerName: 'Aarav Mehta',
      startTime: now - 26 * HOUR,
      endTime: now - 25 * HOUR,
      durationMinutes: 60,
      creditCost: 3,
      status: 'Completed',
      createdAt: now - 48 * HOUR,
      completedAt: now - 25 * HOUR,
      cancelledAt: null,
      refundAmount: null,
      rating: 5,
      ratedAt: now - 24 * HOUR,
    },
    {
      id: 'BK-1007',
      offerId: 'OFF-107',
      slotId: 'OFF-107-S1',
      offerTitle: 'SQL Query Tuning & Indexing Deep Dive',
      category: 'Coding & AI',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      learnerId: 'priya',
      learnerName: 'Priya Sharma',
      startTime: now - 35 * MIN,
      endTime: now + 25 * MIN,
      durationMinutes: 60,
      creditCost: 4,
      status: 'Booked',
      createdAt: now - 15 * HOUR,
      completedAt: null,
      cancelledAt: null,
      refundAmount: null,
      rating: null,
      ratedAt: null,
    },
    {
      id: 'BK-1008',
      offerId: 'OFF-107',
      slotId: 'OFF-107-S2',
      offerTitle: 'SQL Query Tuning & Indexing Deep Dive',
      category: 'Coding & AI',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      learnerId: 'aarav',
      learnerName: 'Aarav Mehta',
      startTime: now + 3 * HOUR,
      endTime: now + 4 * HOUR,
      durationMinutes: 60,
      creditCost: 4,
      status: 'Booked',
      createdAt: now - 8 * HOUR,
      completedAt: null,
      cancelledAt: null,
      refundAmount: null,
      rating: null,
      ratedAt: null,
    },
    {
      id: 'BK-1009',
      offerId: 'OFF-114',
      slotId: 'OFF-114-S1',
      offerTitle: 'Debate Structure & Persuasive Pitching',
      category: 'Communication',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      learnerId: 'mohit',
      learnerName: 'Mohit Vishwakarma',
      startTime: now - 48 * HOUR,
      endTime: now - 47.5 * HOUR,
      durationMinutes: 30,
      creditCost: 2,
      status: 'Completed',
      createdAt: now - 70 * HOUR,
      completedAt: now - 47 * HOUR,
      cancelledAt: null,
      refundAmount: null,
      rating: null, // Unrated so Mohit can test rating 1-5 immediately
      ratedAt: null,
    },
    {
      id: 'BK-1010',
      offerId: 'OFF-110',
      slotId: 'OFF-110-S1',
      offerTitle: 'Technical Interview Mock & Resume Tear-Down',
      category: 'Productivity & Career',
      mentorId: 'ananya',
      mentorName: 'Ananya Iyer',
      learnerId: 'kabir',
      learnerName: 'Kabir Nair',
      startTime: now + 8 * HOUR,
      endTime: now + 9 * HOUR,
      durationMinutes: 60,
      creditCost: 2,
      status: 'Booked',
      createdAt: now - 6 * HOUR,
      completedAt: null,
      cancelledAt: null,
      refundAmount: null,
      rating: null,
      ratedAt: null,
    },
    {
      id: 'BK-1011',
      offerId: 'OFF-103',
      slotId: 'OFF-103-S4',
      offerTitle: 'Acoustic Guitar Fingerstyle Foundations',
      category: 'Music & Arts',
      mentorId: 'priya',
      mentorName: 'Priya Sharma',
      learnerId: 'kabir',
      learnerName: 'Kabir Nair',
      startTime: now - 80 * HOUR,
      endTime: now - 79.5 * HOUR,
      durationMinutes: 30,
      creditCost: 2,
      status: 'Completed',
      createdAt: now - 100 * HOUR,
      completedAt: now - 79 * HOUR,
      cancelledAt: null,
      refundAmount: null,
      rating: 5,
      ratedAt: now - 78 * HOUR,
    },
    {
      id: 'BK-1013',
      offerId: 'OFF-112',
      slotId: 'OFF-112-S1',
      offerTitle: 'Notion Second Brain & Study Workflows',
      category: 'Productivity & Career',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      learnerId: 'aarav',
      learnerName: 'Aarav Mehta',
      startTime: now - 60 * HOUR,
      endTime: now - 59.5 * HOUR,
      durationMinutes: 30,
      creditCost: 1,
      status: 'Completed',
      createdAt: now - 84 * HOUR,
      completedAt: now - 59 * HOUR,
      cancelledAt: null,
      refundAmount: null,
      rating: 4,
      ratedAt: now - 58 * HOUR,
    },
    {
      id: 'BK-1014',
      offerId: 'OFF-101',
      slotId: 'OFF-101-S5',
      offerTitle: 'Python Data Structures & Fast Problem Solving',
      category: 'Coding & AI',
      mentorId: 'kabir',
      mentorName: 'Kabir Nair',
      learnerId: 'mohit',
      learnerName: 'Mohit Vishwakarma',
      startTime: now - 72 * HOUR,
      endTime: now - 71 * HOUR,
      durationMinutes: 60,
      creditCost: 2,
      status: 'Completed',
      createdAt: now - 96 * HOUR,
      completedAt: now - 71 * HOUR,
      cancelledAt: null,
      refundAmount: null,
      rating: 5,
      ratedAt: now - 70 * HOUR,
    },
    {
      id: 'BK-1015',
      offerId: 'OFF-111',
      slotId: 'OFF-111-S1',
      offerTitle: 'Vocal Warmups & Stage Confidence Lab',
      category: 'Music & Arts',
      mentorId: 'priya',
      mentorName: 'Priya Sharma',
      learnerId: 'kabir',
      learnerName: 'Kabir Nair',
      startTime: now - 50 * HOUR,
      endTime: now - 49.5 * HOUR,
      durationMinutes: 30,
      creditCost: 2,
      status: 'Completed',
      createdAt: now - 74 * HOUR,
      completedAt: now - 49 * HOUR,
      cancelledAt: null,
      refundAmount: null,
      rating: 5,
      ratedAt: now - 48 * HOUR,
    },
  ];

  // Ledger strictly mirrors every booking debit & completed mentor earning
  const ledger: LedgerEntry[] = [
    {
      transactionId: 'TX-5001',
      memberId: 'mohit',
      type: 'BOOKING_DEBIT',
      amount: -2,
      timestamp: now - 96 * HOUR,
      relatedSessionId: 'BK-1014',
      relatedOfferId: 'OFF-101',
      description: 'Booked "Python Data Structures & Fast Problem Solving" with Kabir Nair',
    },
    {
      transactionId: 'TX-5002',
      memberId: 'kabir',
      type: 'MENTOR_EARNING',
      amount: 2,
      timestamp: now - 71 * HOUR,
      relatedSessionId: 'BK-1014',
      relatedOfferId: 'OFF-101',
      description: 'Mentored "Python Data Structures & Fast Problem Solving" for Mohit Vishwakarma',
    },
    {
      transactionId: 'TX-5003',
      memberId: 'kabir',
      type: 'BOOKING_DEBIT',
      amount: -2,
      timestamp: now - 100 * HOUR,
      relatedSessionId: 'BK-1011',
      relatedOfferId: 'OFF-103',
      description: 'Booked "Acoustic Guitar Fingerstyle Foundations" with Priya Sharma',
    },
    {
      transactionId: 'TX-5004',
      memberId: 'priya',
      type: 'MENTOR_EARNING',
      amount: 2,
      timestamp: now - 79 * HOUR,
      relatedSessionId: 'BK-1011',
      relatedOfferId: 'OFF-103',
      description: 'Mentored "Acoustic Guitar Fingerstyle Foundations" for Kabir Nair',
    },
    {
      transactionId: 'TX-5005',
      memberId: 'aarav',
      type: 'BOOKING_DEBIT',
      amount: -1,
      timestamp: now - 84 * HOUR,
      relatedSessionId: 'BK-1013',
      relatedOfferId: 'OFF-112',
      description: 'Booked "Notion Second Brain & Study Workflows" with Kabir Nair',
    },
    {
      transactionId: 'TX-5006',
      memberId: 'kabir',
      type: 'MENTOR_EARNING',
      amount: 1,
      timestamp: now - 59 * HOUR,
      relatedSessionId: 'BK-1013',
      relatedOfferId: 'OFF-112',
      description: 'Mentored "Notion Second Brain & Study Workflows" for Aarav Mehta',
    },
    {
      transactionId: 'TX-5007',
      memberId: 'kabir',
      type: 'BOOKING_DEBIT',
      amount: -2,
      timestamp: now - 74 * HOUR,
      relatedSessionId: 'BK-1015',
      relatedOfferId: 'OFF-111',
      description: 'Booked "Vocal Warmups & Stage Confidence Lab" with Priya Sharma',
    },
    {
      transactionId: 'TX-5008',
      memberId: 'priya',
      type: 'MENTOR_EARNING',
      amount: 2,
      timestamp: now - 49 * HOUR,
      relatedSessionId: 'BK-1015',
      relatedOfferId: 'OFF-111',
      description: 'Mentored "Vocal Warmups & Stage Confidence Lab" for Kabir Nair',
    },
    {
      transactionId: 'TX-5009',
      memberId: 'mohit',
      type: 'BOOKING_DEBIT',
      amount: -2,
      timestamp: now - 70 * HOUR,
      relatedSessionId: 'BK-1009',
      relatedOfferId: 'OFF-114',
      description: 'Booked "Debate Structure & Persuasive Pitching" with Kabir Nair',
    },
    {
      transactionId: 'TX-5010',
      memberId: 'kabir',
      type: 'MENTOR_EARNING',
      amount: 2,
      timestamp: now - 47 * HOUR,
      relatedSessionId: 'BK-1009',
      relatedOfferId: 'OFF-114',
      description: 'Mentored "Debate Structure & Persuasive Pitching" for Mohit Vishwakarma',
    },
    {
      transactionId: 'TX-5011',
      memberId: 'aarav',
      type: 'BOOKING_DEBIT',
      amount: -3,
      timestamp: now - 48 * HOUR,
      relatedSessionId: 'BK-1006',
      relatedOfferId: 'OFF-106',
      description: 'Booked "React 19 + TypeScript State Architecture" with Mohit Vishwakarma',
    },
    {
      transactionId: 'TX-5012',
      memberId: 'mohit',
      type: 'MENTOR_EARNING',
      amount: 3,
      timestamp: now - 25 * HOUR,
      relatedSessionId: 'BK-1006',
      relatedOfferId: 'OFF-106',
      description: 'Mentored "React 19 + TypeScript State Architecture" for Aarav Mehta',
    },
    {
      transactionId: 'TX-5013',
      memberId: 'kabir',
      type: 'BOOKING_DEBIT',
      amount: -3,
      timestamp: now - 20 * HOUR,
      relatedSessionId: 'BK-1001',
      relatedOfferId: 'OFF-102',
      description: 'Booked "UI/UX Prototyping with Figma Auto-Layout" with Mohit Vishwakarma',
    },
    {
      transactionId: 'TX-5014',
      memberId: 'priya',
      type: 'BOOKING_DEBIT',
      amount: -3,
      timestamp: now - 16 * HOUR,
      relatedSessionId: 'BK-1002',
      relatedOfferId: 'OFF-102',
      description: 'Booked "UI/UX Prototyping with Figma Auto-Layout" with Mohit Vishwakarma',
    },
    {
      transactionId: 'TX-5015',
      memberId: 'priya',
      type: 'BOOKING_DEBIT',
      amount: -4,
      timestamp: now - 15 * HOUR,
      relatedSessionId: 'BK-1007',
      relatedOfferId: 'OFF-107',
      description: 'Booked "SQL Query Tuning & Indexing Deep Dive" with Kabir Nair',
    },
    {
      transactionId: 'TX-5016',
      memberId: 'mohit',
      type: 'BOOKING_DEBIT',
      amount: -2,
      timestamp: now - 12 * HOUR,
      relatedSessionId: 'BK-1003',
      relatedOfferId: 'OFF-103',
      description: 'Booked "Acoustic Guitar Fingerstyle Foundations" with Priya Sharma',
    },
    {
      transactionId: 'TX-5017',
      memberId: 'mohit',
      type: 'BOOKING_DEBIT',
      amount: -3,
      timestamp: now - 10 * HOUR,
      relatedSessionId: 'BK-1004',
      relatedOfferId: 'OFF-104',
      description: 'Booked "Linear Algebra Intuition: Eigenvalues & SVD" with Kabir Nair',
    },
    {
      transactionId: 'TX-5018',
      memberId: 'priya',
      type: 'BOOKING_DEBIT',
      amount: -2,
      timestamp: now - 9 * HOUR,
      relatedSessionId: 'BK-1005',
      relatedOfferId: 'OFF-105',
      description: 'Booked "Public Speaking & High-Impact Storytelling" with Ananya Iyer',
    },
    {
      transactionId: 'TX-5019',
      memberId: 'aarav',
      type: 'BOOKING_DEBIT',
      amount: -4,
      timestamp: now - 8 * HOUR,
      relatedSessionId: 'BK-1008',
      relatedOfferId: 'OFF-107',
      description: 'Booked "SQL Query Tuning & Indexing Deep Dive" with Kabir Nair',
    },
    {
      transactionId: 'TX-5020',
      memberId: 'kabir',
      type: 'BOOKING_DEBIT',
      amount: -2,
      timestamp: now - 6 * HOUR,
      relatedSessionId: 'BK-1010',
      relatedOfferId: 'OFF-110',
      description: 'Booked "Technical Interview Mock & Resume Tear-Down" with Ananya Iyer',
    },
  ];

  return {
    version: 1,
    activeMemberId: 'mohit',
    members,
    offers,
    sessions,
    ledger,
    nextBookingSeq: 1016,
    nextTxSeq: 5021,
    nextOfferSeq: 115,
    seededAt: now,
  };
}

/**
 * Loads persisted state from localStorage or generates fresh relative seed data.
 */
export function loadPersistedState(): SkillSwapState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      savePersistedState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as SkillSwapState;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.members) ||
      !Array.isArray(parsed.offers) ||
      !Array.isArray(parsed.sessions) ||
      !Array.isArray(parsed.ledger)
    ) {
      const seed = createSeedState();
      savePersistedState(seed);
      return seed;
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

export function savePersistedState(state: SkillSwapState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

/**
 * Validates and books a slot for a learner, enforcing all 5 booking invariants.
 */
export function bookSessionTransition(
  state: SkillSwapState,
  learnerId: string,
  offerId: string,
  slotId: string,
  now = Date.now(),
): ActionResult<SessionBooking> {
  const learner = state.members.find((m) => m.id === learnerId);
  if (!learner) {
    return { ok: false, message: 'Active member could not be found.', state };
  }

  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, message: 'Selected skill offer does not exist.', state };
  }

  // Rule: Learner cannot book their own offer
  if (offer.mentorId === learnerId) {
    return {
      ok: false,
      message: 'Self-booking blocked: you cannot book your own skill offer.',
      state,
    };
  }

  const slot = offer.slots.find((s) => s.id === slotId);
  if (!slot) {
    return { ok: false, message: 'Selected time slot could not be found.', state };
  }

  // Rule: Slot is already taken
  if (slot.bookedBySessionId !== null) {
    return {
      ok: false,
      message: 'Slot unavailable: this time slot is already booked by another learner.',
      state,
    };
  }

  // Rule: Slot is in the past
  if (slot.startTime <= now) {
    return {
      ok: false,
      message: 'Past slot blocked: cannot book a time slot that has already started or passed.',
      state,
    };
  }

  const activeBookings = getActiveLearnerBookings(learnerId, state.sessions);

  // Rule: Maximum 3 active (Booked) sessions
  if (activeBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      message: `Maximum 3 active bookings allowed: ${learner.name} already has ${MAX_ACTIVE_BOOKINGS} active (Booked) sessions. Cancel or complete one before booking another.`,
      state,
    };
  }

  // Rule: No time overlap with another active (Booked) session
  const overlapping = activeBookings.find(
    (existing) => slot.startTime < existing.endTime && slot.endTime > existing.startTime,
  );
  if (overlapping) {
    return {
      ok: false,
      message: `Time overlap blocked: this slot (${formatSlotTime(slot.startTime)}) overlaps with "${overlapping.offerTitle}" (${overlapping.id}).`,
      state,
    };
  }

  // Rule: Sufficient Credits
  const balance = computeMemberBalance(learnerId, state.ledger);
  if (balance < offer.creditCost) {
    return {
      ok: false,
      message: `Insufficient Credits: "${offer.title}" requires ${offer.creditCost} Credits, but ${learner.name} currently has ${balance} Credits.`,
      state,
    };
  }

  const bookingId = `BK-${state.nextBookingSeq}`;
  const transactionId = `TX-${state.nextTxSeq}`;

  const newSession: SessionBooking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    offerTitle: offer.title,
    category: offer.category,
    mentorId: offer.mentorId,
    mentorName: offer.mentorName,
    learnerId: learner.id,
    learnerName: learner.name,
    startTime: slot.startTime,
    endTime: slot.endTime,
    durationMinutes: offer.durationMinutes,
    creditCost: offer.creditCost,
    status: 'Booked',
    createdAt: now,
    completedAt: null,
    cancelledAt: null,
    refundAmount: null,
    rating: null,
    ratedAt: null,
  };

  const debitEntry: LedgerEntry = {
    transactionId,
    memberId: learner.id,
    type: 'BOOKING_DEBIT',
    amount: -offer.creditCost,
    timestamp: now,
    relatedSessionId: bookingId,
    relatedOfferId: offer.id,
    description: `Booked "${offer.title}" with ${offer.mentorName}`,
  };

  const nextState: SkillSwapState = {
    ...state,
    offers: state.offers.map((o) =>
      o.id === offer.id
        ? {
            ...o,
            slots: o.slots.map((s) =>
              s.id === slot.id ? { ...s, bookedBySessionId: bookingId } : s,
            ),
          }
        : o,
    ),
    sessions: [newSession, ...state.sessions],
    ledger: [debitEntry, ...state.ledger],
    nextBookingSeq: state.nextBookingSeq + 1,
    nextTxSeq: state.nextTxSeq + 1,
  };

  return {
    ok: true,
    message: `Booked "${offer.title}" (${bookingId}) for ${offer.creditCost} Credits.`,
    state: nextState,
    data: newSession,
  };
}

/**
 * Cancels a Booked session, frees the slot, and records a 100% or 50% (floor) refund ledger entry.
 */
export function cancelSessionTransition(
  state: SkillSwapState,
  learnerId: string,
  sessionId: string,
  now = Date.now(),
): ActionResult<{ refundAmount: number; isFullRefund: boolean }> {
  const session = state.sessions.find((s) => s.id === sessionId);
  if (!session) {
    return { ok: false, message: 'Session booking could not be found.', state };
  }
  if (session.learnerId !== learnerId) {
    return {
      ok: false,
      message: 'Only the learner who booked this session can cancel it.',
      state,
    };
  }
  if (session.status !== 'Booked') {
    return {
      ok: false,
      message: `Cancellation blocked: only 'Booked' sessions can be cancelled (current status is ${session.status}).`,
      state,
    };
  }

  const preview = getCancellationPreview(session, now);
  const transactionId = `TX-${state.nextTxSeq}`;

  const refundEntry: LedgerEntry = {
    transactionId,
    memberId: learnerId,
    type: 'CANCELLATION_REFUND',
    amount: preview.refundAmount,
    timestamp: now,
    relatedSessionId: session.id,
    relatedOfferId: session.offerId,
    description: `${preview.refundPercent}% cancellation refund for "${session.offerTitle}" (${session.id})`,
  };

  const nextState: SkillSwapState = {
    ...state,
    offers: state.offers.map((o) =>
      o.id === session.offerId
        ? {
            ...o,
            slots: o.slots.map((slot) =>
              slot.id === session.slotId ? { ...slot, bookedBySessionId: null } : slot,
            ),
          }
        : o,
    ),
    sessions: state.sessions.map((s) =>
      s.id === session.id
        ? {
            ...s,
            status: 'Cancelled',
            cancelledAt: now,
            refundAmount: preview.refundAmount,
          }
        : s,
    ),
    ledger: [refundEntry, ...state.ledger],
    nextTxSeq: state.nextTxSeq + 1,
  };

  return {
    ok: true,
    message: `Cancelled ${session.id}. Refunded ${preview.refundAmount} Credits (${preview.refundPercent}% policy) and freed the time slot.`,
    state: nextState,
    data: { refundAmount: preview.refundAmount, isFullRefund: preview.isFullRefund },
  };
}

/**
 * Records a 1..5 rating once on a Completed session; blocks duplicates or non-completed sessions.
 */
export function rateSessionTransition(
  state: SkillSwapState,
  learnerId: string,
  sessionId: string,
  rating: number,
  now = Date.now(),
): ActionResult {
  const session = state.sessions.find((s) => s.id === sessionId);
  if (!session) {
    return { ok: false, message: 'Session booking could not be found.', state };
  }
  if (session.learnerId !== learnerId) {
    return {
      ok: false,
      message: 'Only the learner who attended this session can rate it.',
      state,
    };
  }
  if (session.status !== 'Completed') {
    return {
      ok: false,
      message: 'Rating blocked: you can only rate a session after it is marked Completed.',
      state,
    };
  }
  if (session.rating !== null) {
    return {
      ok: false,
      message: `Duplicate rating blocked: you already rated ${session.id} (${session.rating}/5).`,
      state,
    };
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return {
      ok: false,
      message: 'Rating must be a whole number from 1 to 5.',
      state,
    };
  }

  const nextState: SkillSwapState = {
    ...state,
    sessions: state.sessions.map((s) =>
      s.id === session.id ? { ...s, rating, ratedAt: now } : s,
    ),
  };

  return {
    ok: true,
    message: `Thanks! Rated "${session.offerTitle}" ${rating}/5. Offer average rating updated.`,
    state: nextState,
  };
}

/**
 * Validates and creates a new Mentor skill offer.
 */
export function createOfferTransition(
  state: SkillSwapState,
  mentorId: string,
  input: CreateOfferInput,
  now = Date.now(),
): ActionResult<SkillOffer> {
  const mentor = state.members.find((m) => m.id === mentorId);
  if (!mentor) {
    return { ok: false, message: 'Active mentor could not be found.', state };
  }

  const title = input.title.trim();
  const description = input.description.trim();

  if (!title) {
    return { ok: false, message: 'Offer title cannot be empty.', state };
  }
  if (!description) {
    return { ok: false, message: 'Offer description cannot be empty.', state };
  }
  if (!SKILL_CATEGORIES.includes(input.category)) {
    return { ok: false, message: 'Please choose a valid skill category.', state };
  }
  if (input.durationMinutes !== 30 && input.durationMinutes !== 60) {
    return { ok: false, message: 'Session duration must be 30 or 60 minutes.', state };
  }
  if (
    !Number.isInteger(input.creditCost) ||
    input.creditCost < MIN_OFFER_CREDITS ||
    input.creditCost > MAX_OFFER_CREDITS
  ) {
    return {
      ok: false,
      message: `Credit cost must be a whole number between ${MIN_OFFER_CREDITS} and ${MAX_OFFER_CREDITS} Credits.`,
      state,
    };
  }
  if (!input.slotStartTimes || input.slotStartTimes.length === 0) {
    return {
      ok: false,
      message: 'Please add at least 1 upcoming open time slot.',
      state,
    };
  }

  const sortedTimes = [...input.slotStartTimes].sort((a, b) => a - b);
  for (let i = 0; i < sortedTimes.length; i++) {
    const start = sortedTimes[i];
    if (!Number.isFinite(start) || start <= now) {
      return {
        ok: false,
        message: 'All time slots must be valid dates/times in the future.',
        state,
      };
    }
    if (i > 0) {
      const prevEnd = sortedTimes[i - 1] + input.durationMinutes * MIN;
      if (start < prevEnd) {
        return {
          ok: false,
          message: 'Time slots in the same offer cannot overlap each other.',
          state,
        };
      }
    }
  }

  const offerId = `OFF-${state.nextOfferSeq}`;
  const cleanTags = input.tags
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 4);

  const newOffer: SkillOffer = {
    id: offerId,
    title,
    description,
    mentorId: mentor.id,
    mentorName: mentor.name,
    category: input.category,
    level: input.level,
    durationMinutes: input.durationMinutes,
    creditCost: input.creditCost,
    tags: cleanTags.length > 0 ? cleanTags : [input.category],
    baseRatingSum: 0,
    baseRatingCount: 0,
    createdAt: now,
    slots: sortedTimes.map((start, idx) =>
      makeSlot(offerId, idx + 1, start, input.durationMinutes, null),
    ),
  };

  const nextState: SkillSwapState = {
    ...state,
    offers: [newOffer, ...state.offers],
    nextOfferSeq: state.nextOfferSeq + 1,
  };

  return {
    ok: true,
    message: `Published "${newOffer.title}" (${newOffer.creditCost} Credits, ${newOffer.slots.length} open slot${newOffer.slots.length > 1 ? 's' : ''}).`,
    state: nextState,
    data: newOffer,
  };
}

/**
 * Marks a Booked session as Completed only after its start time (now >= session.startTime)
 * and credits the mentor's wallet via a MENTOR_EARNING ledger entry.
 */
export function completeSessionTransition(
  state: SkillSwapState,
  mentorId: string,
  sessionId: string,
  now = Date.now(),
): ActionResult<{ earned: number }> {
  const session = state.sessions.find((s) => s.id === sessionId);
  if (!session) {
    return { ok: false, message: 'Session booking could not be found.', state };
  }
  if (session.mentorId !== mentorId) {
    return {
      ok: false,
      message: 'Only the mentor of this offer can mark the session as Completed.',
      state,
    };
  }
  if (session.status === 'Cancelled') {
    return {
      ok: false,
      message: 'Completion blocked: Cancelled sessions cannot be marked Completed.',
      state,
    };
  }
  if (session.status === 'Completed') {
    return {
      ok: false,
      message: `Session ${session.id} is already marked Completed.`,
      state,
    };
  }
  if (now < session.startTime) {
    return {
      ok: false,
      message: `Completion blocked: cannot complete before start time (${formatSlotTime(session.startTime)}, ${formatRelativeTime(session.startTime, now)}).`,
      state,
    };
  }

  const transactionId = `TX-${state.nextTxSeq}`;
  const earningEntry: LedgerEntry = {
    transactionId,
    memberId: mentorId,
    type: 'MENTOR_EARNING',
    amount: session.creditCost,
    timestamp: now,
    relatedSessionId: session.id,
    relatedOfferId: session.offerId,
    description: `Mentored "${session.offerTitle}" for ${session.learnerName}`,
  };

  const nextState: SkillSwapState = {
    ...state,
    sessions: state.sessions.map((s) =>
      s.id === session.id ? { ...s, status: 'Completed', completedAt: now } : s,
    ),
    ledger: [earningEntry, ...state.ledger],
    nextTxSeq: state.nextTxSeq + 1,
  };

  return {
    ok: true,
    message: `Marked ${session.id} Completed! +${session.creditCost} Credits earned in your wallet.`,
    state: nextState,
    data: { earned: session.creditCost },
  };
}

/**
 * Computes Recommended Categories and Offers based on categories the member has booked or completed.
 */
export function getRecommendedForMember(
  memberId: string,
  offers: SkillOffer[],
  sessions: SessionBooking[],
  now = Date.now(),
): { preferredCategories: SkillCategory[]; offers: SkillOffer[] } {
  const memberHistory = sessions.filter(
    (s) => s.learnerId === memberId && (s.status === 'Booked' || s.status === 'Completed'),
  );
  const categoryScores = new Map<SkillCategory, number>();
  for (const s of memberHistory) {
    categoryScores.set(s.category, (categoryScores.get(s.category) ?? 0) + 1);
  }

  const preferredCategories = Array.from(categoryScores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cat]) => cat);

  const bookable = offers.filter(
    (o) => o.mentorId !== memberId && getOpenFutureSlots(o, now).length > 0,
  );

  if (preferredCategories.length === 0) {
    // Fresh learner: recommend top-rated offers across varied categories
    const topRated = [...bookable]
      .sort(
        (a, b) =>
          computeOfferRating(b, sessions).averageRating -
          computeOfferRating(a, sessions).averageRating,
      )
      .slice(0, 3);
    return { preferredCategories: [], offers: topRated };
  }

  const preferredSet = new Set(preferredCategories);
  const matched = bookable
    .filter((o) => preferredSet.has(o.category))
    .sort((a, b) => {
      const catRankDiff =
        preferredCategories.indexOf(a.category) - preferredCategories.indexOf(b.category);
      if (catRankDiff !== 0) return catRankDiff;
      return (
        computeOfferRating(b, sessions).averageRating -
        computeOfferRating(a, sessions).averageRating
      );
    })
    .slice(0, 3);

  return { preferredCategories, offers: matched };
}

/**
 * Computes Top Mentors Leaderboard ranked by completed sessions and average rating.
 */
export function getTopMentorsLeaderboard(
  members: Member[],
  offers: SkillOffer[],
  sessions: SessionBooking[],
): MentorLeaderboardEntry[] {
  return members
    .map((member) => {
      const mentorOffers = offers.filter((o) => o.mentorId === member.id);
      const completedSessions = sessions.filter(
        (s) => s.mentorId === member.id && s.status === 'Completed',
      ).length;

      let ratingSum = 0;
      let ratingCount = 0;
      for (const offer of mentorOffers) {
        const { averageRating, ratingCount: count } = computeOfferRating(offer, sessions);
        ratingSum += averageRating * count;
        ratingCount += count;
      }

      const averageRating =
        ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0;

      return {
        mentorId: member.id,
        mentorName: member.name,
        initials: member.initials,
        accentGradient: member.accentGradient,
        headline: member.headline,
        completedSessions,
        averageRating,
        ratingCount,
        offerCount: mentorOffers.length,
      };
    })
    .filter((entry) => entry.offerCount > 0)
    .sort((a, b) => {
      if (b.completedSessions !== a.completedSessions) {
        return b.completedSessions - a.completedSessions;
      }
      if (b.averageRating !== a.averageRating) {
        return b.averageRating - a.averageRating;
      }
      return b.ratingCount - a.ratingCount;
    });
}

/**
 * Generates RFC-4180 compliant CSV text for a member's credit ledger.
 */
export function buildLedgerCsv(memberName: string, entries: LedgerEntry[]): string {
  const header = [
    'Transaction ID',
    'Member',
    'Type',
    'Credits',
    'Timestamp (ISO)',
    'Related Session ID',
    'Related Offer ID',
    'Description',
  ];

  const escapeCell = (val: string | number): string => {
    const str = String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((e) => [
    e.transactionId,
    memberName,
    e.type,
    `${e.amount >= 0 ? `+${e.amount}` : e.amount} Credits`,
    new Date(e.timestamp).toISOString(),
    e.relatedSessionId,
    e.relatedOfferId,
    e.description,
  ]);

  return [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
}
