import { useEffect, useState } from 'react';
import {
  Building2,
  MapPin,
  MessageSquarePlus,
  Search,
  Star,
  Trash2,
  Utensils,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { authFetch, optionalAuthFetch } from '../lib/firebase.ts';
import type { ReviewEntityType, UserReviewItem } from '../types/travel.ts';

interface ReviewsViewProps {
  user: FirebaseUser | null;
  onSignIn: () => void;
  onNotify: (msg: string, type?: 'info' | 'error') => void;
}

const ENTITY_META: Record<ReviewEntityType, { label: string; icon: typeof MapPin }> = {
  destination: { label: 'Destination', icon: MapPin },
  hotel: { label: 'Hotel', icon: Building2 },
  restaurant: { label: 'Restaurant', icon: Utensils },
};

export function ReviewsView({ user, onSignIn, onNotify }: ReviewsViewProps) {
  const [reviews, setReviews] = useState<UserReviewItem[]>([]);
  const [avgRating, setAvgRating] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<'all' | ReviewEntityType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [entityType, setEntityType] = useState<ReviewEntityType>('destination');
  const [entityName, setEntityName] = useState('');
  const [location, setLocation] = useState('');
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadReviews = async (type = filterType, q = searchQuery) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (type !== 'all') params.set('entityType', type);
      if (q.trim()) params.set('q', q.trim());
      const res = await optionalAuthFetch(`/api/reviews?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load reviews.');
      setReviews(data.reviews ?? []);
      setAvgRating(typeof data.averageRating === 'number' ? data.averageRating : null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load reviews.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReviews(filterType, searchQuery);
  }, [filterType, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (comment.trim().length < 10) {
      onNotify('Please write at least 10 characters in your review.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          entityType,
          entityName: entityName.trim(),
          location: location.trim(),
          rating,
          title: title.trim(),
          comment: comment.trim(),
          visitDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit review.');
      setEntityName('');
      setLocation('');
      setRating(5);
      setTitle('');
      setComment('');
      setVisitDate('');
      onNotify('Thank you! Your review has been published.');
      await loadReviews(filterType, searchQuery);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to publish review.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/reviews/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      onNotify('Review removed.');
      await loadReviews(filterType, searchQuery);
    } catch {
      onNotify('Could not delete review.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8FC] pb-16">
      <section className="bg-gradient-to-br from-[#001B3D] via-[#002B50] to-[#0B3C5D] text-white pt-10 pb-14 px-4 sm:px-6 lg:px-8 border-b border-[#00D6C9]/20">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00D6C9]/15 border border-[#00D6C9]/30 text-[#5EEAD4] text-xs font-semibold mb-3">
              <Star className="w-3.5 h-3.5 fill-current" />
              Genuine Traveler Reviews Only
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
              Reviews &amp; Ratings
            </h1>
            <p className="text-sm sm:text-base text-white/75 mt-2 max-w-2xl">
              Share honest feedback on destinations, hotels, and restaurants. Only genuine user-submitted reviews are displayed—no synthetic ratings.
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-5 py-3 text-right">
            <div className="text-[11px] uppercase tracking-wider text-white/70">Community Average</div>
            <div className="font-mono font-bold text-2xl text-[#00D6C9] tabular-nums">
              {avgRating !== null ? `${avgRating.toFixed(1)} / 5` : 'No ratings yet'}
            </div>
            <div className="text-[11px] text-white/70">{reviews.length} review(s)</div>
          </div>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 -mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Submit Review Form */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm h-fit space-y-4">
          <h2 className="font-display font-bold text-lg text-[#001B3D] flex items-center gap-2">
            <MessageSquarePlus className="w-5 h-5 text-[#0D9488]" />
            Write a Review
          </h2>

          {!user ? (
            <div className="p-5 rounded-xl bg-[#F0F7FF] border border-[#BFDBFE] text-center space-y-3">
              <p className="text-xs text-[#1E3A8A]">
                Sign in with Google to submit a verified traveler review for a hotel, restaurant, or destination.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2 rounded-xl bg-[#001B3D] text-white text-xs font-semibold cursor-pointer"
              >
                Sign In to Review
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-2">
                {(['destination', 'hotel', 'restaurant'] as ReviewEntityType[]).map((t) => {
                  const Icon = ENTITY_META[t].icon;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setEntityType(t)}
                      className={`py-2 px-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        entityType === t
                          ? 'bg-[#001B3D] text-white border-[#001B3D]'
                          : 'bg-white text-[#475569] border-[#CBD5E1]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" /> {ENTITY_META[t].label}
                    </button>
                  );
                })}
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-[#334155]">Place Name</span>
                <input
                  type="text"
                  required
                  value={entityName}
                  onChange={(e) => setEntityName(e.target.value)}
                  placeholder="e.g., Palolem Beach, Taj Falaknuma"
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm focus:outline-2 focus:outline-[#00D6C9]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">City / Area</span>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., South Goa"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">Visit Date</span>
                  <input
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
                  />
                </label>
              </div>

              <div>
                <span className="text-xs font-semibold text-[#334155] block mb-1.5">Your Rating</span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} out of 5`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          star <= rating ? 'text-amber-400 fill-amber-400' : 'text-[#CBD5E1]'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-mono font-semibold text-[#001B3D]">{rating}/5</span>
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-[#334155]">Headline (optional)</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short summary of your experience"
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#334155]">Review</span>
                <textarea
                  required
                  minLength={10}
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share helpful details about cleanliness, food, value, safety, or best timing..."
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm focus:outline-2 focus:outline-[#00D6C9]"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Submitting...' : 'Publish Review'}
              </button>
            </form>
          )}
        </div>

        {/* Review List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'destination', 'hotel', 'restaurant'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                    filterType === t
                      ? 'bg-[#001B3D] text-white border-[#001B3D]'
                      : 'bg-white text-[#475569] border-[#CBD5E1]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadReviews(filterType, searchQuery);
              }}
              className="flex items-center gap-2 flex-1 min-w-[200px] max-w-xs"
            >
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search place or city..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#0D9488] text-white text-xs font-semibold cursor-pointer"
              >
                Search
              </button>
            </form>
          </div>

          {loading ? (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-10 text-center text-sm text-[#64748B]">
              Loading reviews...
            </div>
          ) : reviews.length === 0 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center shadow-sm space-y-2">
              <Star className="w-8 h-8 text-[#CBD5E1] mx-auto" />
              <h3 className="font-display font-bold text-lg text-[#001B3D]">No reviews submitted yet</h3>
              <p className="text-xs text-[#64748B] max-w-sm mx-auto">
                Be the first traveler to share a genuine review for this category. TripMate AI never displays fabricated ratings.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => {
                const Icon = ENTITY_META[r.entityType].icon;
                return (
                  <article
                    key={r.id}
                    className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0D9488] uppercase tracking-wider">
                          <Icon className="w-3.5 h-3.5" /> {ENTITY_META[r.entityType].label}
                        </div>
                        <h3 className="font-display font-bold text-base text-[#001B3D] mt-0.5">
                          {r.entityName}
                          {r.location && (
                            <span className="text-xs font-normal text-[#64748B]"> · {r.location}</span>
                          )}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          <span className="font-mono font-bold text-xs text-amber-900">{r.rating}.0</span>
                        </div>
                        {r.isOwner && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(r.id)}
                            aria-label="Delete review"
                            className="p-1.5 rounded-lg border border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {r.title && <div className="text-sm font-semibold text-[#0B1F3A]">{r.title}</div>}
                    <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">{r.comment}</p>
                    <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                      <span>By <strong className="text-[#0B1F3A]">{r.authorName}</strong> (User-submitted)</span>
                      <span className="font-mono">
                        {r.visitDate ? `Visited: ${r.visitDate} · ` : ''}
                        Posted: {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
