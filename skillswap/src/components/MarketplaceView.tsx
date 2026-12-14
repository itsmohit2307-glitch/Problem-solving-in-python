import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUpDown,
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coins,
  Filter,
  Lock,
  Search,
  Sparkles,
  Star,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  Member,
  SKILL_CATEGORIES,
  SessionBooking,
  SkillCategory,
  SkillLevel,
  SkillOffer,
  computeOfferRating,
  formatRelativeTime,
  formatSlotTime,
  getOpenFutureSlots,
  getRecommendedForMember,
  getTopMentorsLeaderboard,
} from '../store/skillswapStore';

type SortOption = 'rating-desc' | 'credits-asc' | 'credits-desc' | 'slots-desc';

interface MarketplaceViewProps {
  activeMember: Member;
  members: Member[];
  offers: SkillOffer[];
  sessions: SessionBooking[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onBookSlot: (offerId: string, slotId: string) => boolean;
}

const LEVEL_BADGE_COLORS: Record<SkillLevel, string> = {
  Beginner:
    'bg-emerald-50 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/70',
  Intermediate:
    'bg-indigo-50 text-[#5B4BFF] ring-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800/70',
  Advanced:
    'bg-purple-50 text-purple-700 ring-purple-200/80 dark:bg-purple-950/60 dark:text-purple-300 dark:ring-purple-800/70',
};

const CATEGORY_TOP_BAR: Record<SkillCategory, string> = {
  'Coding & AI': 'from-[#5B4BFF] via-indigo-500 to-violet-500',
  'Design & Creative': 'from-[#EC4899] via-fuchsia-500 to-rose-500',
  'Music & Arts': 'from-[#FF7849] via-amber-500 to-yellow-500',
  'Math & Science': 'from-emerald-500 via-teal-500 to-cyan-500',
  Communication: 'from-sky-500 via-blue-500 to-[#5B4BFF]',
  'Productivity & Career': 'from-[#FF6B4A] via-[#EC4899] to-violet-500',
};

export function MarketplaceView({
  activeMember,
  members,
  offers,
  sessions,
  searchQuery,
  onSearchChange,
  onBookSlot,
}: MarketplaceViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | SkillCategory>('All');
  const [selectedLevel, setSelectedLevel] = useState<'All' | SkillLevel>('All');
  const [sortBy, setSortBy] = useState<SortOption>('rating-desc');
  const [expandedOfferId, setExpandedOfferId] = useState<string | null>(null);

  const now = Date.now();

  const recommendations = useMemo(
    () => getRecommendedForMember(activeMember.id, offers, sessions, now),
    [activeMember.id, offers, sessions, now],
  );

  const formattedPreferredCategories = useMemo(() => {
    if (recommendations.preferredCategories.length === 0) return '';
    return new Intl.ListFormat('en', {
      style: 'long',
      type: 'conjunction',
    }).format(recommendations.preferredCategories);
  }, [recommendations.preferredCategories]);

  const leaderboard = useMemo(
    () => getTopMentorsLeaderboard(members, offers, sessions),
    [members, offers, sessions],
  );

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = offers.filter((offer) => {
      if (selectedCategory !== 'All' && offer.category !== selectedCategory) {
        return false;
      }
      if (selectedLevel !== 'All' && offer.level !== selectedLevel) {
        return false;
      }
      if (!q) return true;
      const matchesTitle = offer.title.toLowerCase().includes(q);
      const matchesMentor = offer.mentorName.toLowerCase().includes(q);
      const matchesTags = offer.tags.some((t) => t.toLowerCase().includes(q));
      const matchesCategory = offer.category.toLowerCase().includes(q);
      return matchesTitle || matchesMentor || matchesTags || matchesCategory;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'credits-asc') {
        return a.creditCost - b.creditCost;
      }
      if (sortBy === 'credits-desc') {
        return b.creditCost - a.creditCost;
      }
      if (sortBy === 'slots-desc') {
        return getOpenFutureSlots(b, now).length - getOpenFutureSlots(a, now).length;
      }
      // rating-desc
      const rA = computeOfferRating(a, sessions).averageRating;
      const rB = computeOfferRating(b, sessions).averageRating;
      if (rB !== rA) return rB - rA;
      return b.baseRatingCount - a.baseRatingCount;
    });
  }, [offers, searchQuery, selectedCategory, selectedLevel, sortBy, sessions, now]);

  const handleResetFilters = () => {
    onSearchChange('');
    setSelectedCategory('All');
    setSelectedLevel('All');
    setSortBy('rating-desc');
  };

  return (
    <div className="space-y-8">
      {/* Category Recommendations Section */}
      {recommendations.offers.length > 0 && (
        <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/80 via-white to-violet-50/80 p-5 shadow-xs dark:border-indigo-900/60 dark:from-indigo-950/30 dark:via-slate-900 dark:to-violet-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs dark:bg-indigo-500">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                  Recommended for You
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {recommendations.preferredCategories.length > 0
                    ? `Based on your sessions in ${formattedPreferredCategories}`
                    : 'Top-rated open offers curated for your first swap'}
                </p>
              </div>
            </div>
            {recommendations.preferredCategories.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {recommendations.preferredCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200 transition hover:bg-indigo-50 dark:bg-slate-800 dark:text-indigo-300 dark:ring-indigo-700"
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {recommendations.offers.map((offer) => {
              const openSlots = getOpenFutureSlots(offer, now);
              const { averageRating, ratingCount } = computeOfferRating(offer, sessions);
              const nextSlot = openSlots[0];
              return (
                <div
                  key={`rec-${offer.id}`}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white/95 p-3.5 shadow-2xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-indigo-600"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {offer.category}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {ratingCount > 0 ? averageRating.toFixed(1) : 'New'}
                      </span>
                    </div>
                    <h3 className="mt-2 line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">
                      {offer.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Mentor: {offer.mentorName} • {offer.durationMinutes} min
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {offer.creditCost} {offer.creditCost === 1 ? 'Credit' : 'Credits'}
                    </span>
                    {nextSlot && (
                      <button
                        type="button"
                        onClick={() => onBookSlot(offer.id, nextSlot.id)}
                        className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
                      >
                        Quick Book ({formatRelativeTime(nextSlot.startTime, now)})
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <div className="rounded-2xl border border-[#ECEAE4] bg-white p-4 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Search */}
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search skill title, mentor name, or tag..."
              aria-label="Search skill marketplace"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-9 pl-9 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#5B4BFF] focus:bg-white focus:ring-2 focus:ring-[#5B4BFF]/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:bg-slate-800"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter */}
          <div className="relative w-full lg:w-52">
            <Filter className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as 'All' | SkillCategory)}
              aria-label="Filter by category"
              className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-9 pl-9 text-sm font-medium text-slate-800 transition focus:border-[#5B4BFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="All">All Categories</option>
              {SKILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>

          {/* Level Filter */}
          <div className="relative w-full lg:w-40">
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value as 'All' | SkillLevel)}
              aria-label="Filter by level"
              className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-9 pl-3 text-sm font-medium text-slate-800 transition focus:border-[#5B4BFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="All">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>

          {/* Sort */}
          <div className="relative w-full lg:w-auto lg:min-w-[205px]">
            <ArrowUpDown className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort offers"
              className="w-full min-w-[195px] appearance-none rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-9 pl-9 text-sm font-medium text-slate-800 transition focus:border-[#5B4BFF] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="rating-desc">Top Rated</option>
              <option value="credits-asc">Credits: Low to High</option>
              <option value="credits-desc">Credits: High to Low</option>
              <option value="slots-desc">Most Open Slots</option>
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing <strong className="text-slate-900 dark:text-white">{filteredOffers.length}</strong> of{' '}
            {offers.length} peer skill offers
          </span>
          {(searchQuery || selectedCategory !== 'All' || selectedLevel !== 'All') && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* Main Content Grid: Offers + Top Mentors Leaderboard */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Offers Grid */}
        <div className="lg:col-span-8 xl:col-span-9">
          {filteredOffers.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900/50">
              <Search className="h-10 w-10 text-slate-300 dark:text-slate-600" />
              <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                No matching skill offers found
              </h3>
              <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                Try clearing your search or switching category and level filters.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Reset Marketplace Filters
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredOffers.map((offer) => {
                const isOwnOffer = offer.mentorId === activeMember.id;
                const openFutureSlots = getOpenFutureSlots(offer, now);
                const isFullyBooked = openFutureSlots.length === 0;
                const { averageRating, ratingCount } = computeOfferRating(offer, sessions);
                const isExpanded = expandedOfferId === offer.id;

                // Sort slots so upcoming open slots show first, followed by past open slots (for guard testing) and booked slots
                const sortedAllSlots = [...offer.slots].sort((a, b) => a.startTime - b.startTime);

                return (
                  <motion.article
                    layout
                    key={offer.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-[0_12px_30px_-14px_rgba(15,23,42,0.08)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_38px_-14px_rgba(15,23,42,0.14)] dark:bg-slate-900 ${
                      isOwnOffer
                        ? 'border-indigo-200/90 dark:border-indigo-800/70'
                        : isFullyBooked
                          ? 'border-[#ECEAE4] opacity-90 dark:border-slate-800'
                          : 'border-[#ECEAE4] hover:border-[#5B4BFF]/40 dark:border-slate-800 dark:hover:border-indigo-700'
                    }`}
                  >
                    {/* Colorful Category-Coded Top Gradient Bar */}
                    <div
                      className={`h-1.5 w-full bg-gradient-to-r ${CATEGORY_TOP_BAR[offer.category]}`}
                    />

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        {/* Top badges */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ring-1 ${LEVEL_BADGE_COLORS[offer.level]}`}
                          >
                            {offer.level}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {isOwnOffer && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-[#5B4BFF] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-indigo-500">
                                <User className="h-3 w-3" />
                                Your Offer
                              </span>
                            )}
                            {isFullyBooked && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800">
                                <Lock className="h-3 w-3" />
                                Fully Booked
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Category & Rating */}
                        <div className="mt-3 flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-500 dark:text-slate-400">
                            {offer.category}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-200">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {ratingCount > 0 ? (
                              <>
                                {averageRating.toFixed(1)}
                                <span className="font-normal text-slate-400">({ratingCount})</span>
                              </>
                            ) : (
                              <span className="text-slate-400">New</span>
                            )}
                          </span>
                        </div>

                        {/* Title & Description */}
                        <h3 className="font-display mt-1.5 text-base font-bold leading-snug text-slate-900 dark:text-white">
                          {offer.title}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {offer.description}
                        </p>

                        {/* Tags */}
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {offer.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-[#F7F5F0] px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Footer metadata & Slot picker trigger */}
                      <div className="mt-4 border-t border-[#ECEAE4] pt-3 dark:border-slate-800">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            Mentor: <strong>{offer.mentorName}</strong>
                          </span>
                          <span className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-slate-400">
                            <Clock className="h-3.5 w-3.5" />
                            {offer.durationMinutes} min
                          </span>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <div>
                            <span className="inline-flex items-center gap-1 text-sm font-extrabold text-slate-900 dark:text-white">
                              <Coins className="h-4 w-4 text-[#FF7849]" />
                              {offer.creditCost} {offer.creditCost === 1 ? 'Credit' : 'Credits'}
                            </span>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {openFutureSlots.length} open{' '}
                              {openFutureSlots.length === 1 ? 'slot' : 'slots'}
                            </p>
                          </div>

                          {isOwnOffer ? (
                            <span className="rounded-xl bg-[#F4F2ED] px-3 py-2 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              Your Offer
                            </span>
                          ) : isFullyBooked ? (
                            <button
                              type="button"
                              disabled
                              className="cursor-not-allowed rounded-xl bg-[#F4F2ED] px-3 py-2 text-xs font-semibold text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                            >
                              Fully Booked
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedOfferId(isExpanded ? null : offer.id)
                              }
                              className="rounded-xl bg-[#5B4BFF] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4A3AE8] active:scale-[0.98]"
                            >
                              {isExpanded
                                ? 'Hide Slots'
                                : `Book with ${offer.creditCost} ${
                                    offer.creditCost === 1 ? 'Credit' : 'Credits'
                                  } →`}
                            </button>
                          )}
                        </div>

                        {/* Expandable Slot Picker */}
                        <AnimatePresence>
                          {isExpanded && !isOwnOffer && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="mt-3 space-y-1.5 border-t border-[#ECEAE4] pt-3 dark:border-slate-800">
                                <p className="text-[11px] font-bold tracking-wide text-slate-400 uppercase dark:text-slate-500">
                                  Available &amp; Scheduled Slots (7 Days)
                                </p>
                                {sortedAllSlots.map((slot) => {
                                  const isBooked = slot.bookedBySessionId !== null;
                                  const isPast = slot.startTime <= now;
                                  const isUnderTwoHours =
                                    !isPast && slot.startTime - now < 2 * 60 * 60 * 1000;

                                  return (
                                    <div
                                      key={slot.id}
                                      className="flex items-center justify-between gap-2 rounded-xl border border-[#ECEAE4] bg-[#FCFBF9] px-2.5 py-2 text-[11px] dark:border-slate-700/80 dark:bg-slate-800/60"
                                    >
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                                          <Calendar className="h-3 w-3 shrink-0 text-[#5B4BFF]" />
                                          <span className="truncate">
                                            {formatSlotTime(slot.startTime)}
                                          </span>
                                        </div>
                                        <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                                          {formatRelativeTime(slot.startTime, now)}
                                          {isUnderTwoHours && !isBooked && ' • < 2h window'}
                                          {isPast && !isBooked && ' • Past timestamp'}
                                        </p>
                                      </div>

                                      {isBooked ? (
                                        <span className="shrink-0 rounded-lg bg-slate-200/80 px-2 py-1 text-[10px] font-bold text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                                          Booked
                                        </span>
                                      ) : isPast ? (
                                        <button
                                          type="button"
                                          onClick={() => onBookSlot(offer.id, slot.id)}
                                          title="Click to test past-slot validation guard"
                                          className="shrink-0 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                        >
                                          Past Slot
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const ok = onBookSlot(offer.id, slot.id);
                                            if (ok) setExpandedOfferId(null);
                                          }}
                                          className="shrink-0 rounded-lg bg-[#5B4BFF] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#4A3AE8]"
                                        >
                                          Confirm →
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar: Top Mentors Leaderboard */}
        <aside className="lg:col-span-4 xl:col-span-3">
          <div className="sticky top-24 rounded-2xl border border-[#ECEAE4] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-500" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Top Mentors
                </h2>
              </div>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                Leaderboard
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Ranked by completed sessions &amp; verified peer ratings
            </p>

            <div className="mt-4 space-y-3">
              {leaderboard.map((mentor, idx) => (
                <div
                  key={mentor.mentorId}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition hover:border-indigo-200 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="relative">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${mentor.accentGradient} text-xs font-bold text-white`}
                    >
                      {mentor.initials}
                    </div>
                    <span
                      className={`absolute -top-1.5 -left-1.5 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold shadow-xs ${
                        idx === 0
                          ? 'bg-amber-400 text-amber-950'
                          : idx === 1
                            ? 'bg-slate-300 text-slate-900'
                            : idx === 2
                              ? 'bg-orange-300 text-orange-950'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {mentor.mentorName}
                      </p>
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {mentor.ratingCount > 0 ? mentor.averageRating.toFixed(1) : 'New'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {mentor.headline}
                    </p>
                    <div className="mt-2 flex items-center gap-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        {mentor.completedSessions} completed
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3 w-3 text-indigo-500" />
                        {mentor.offerCount} offers
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
