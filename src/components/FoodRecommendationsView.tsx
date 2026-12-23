import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  Clock,
  Coffee,
  Compass,
  ExternalLink,
  Flame,
  Leaf,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Utensils,
  Wallet,
} from 'lucide-react';
import { formatMoney } from '../lib/currency.ts';
import { InteractiveMap, type MapMarkerPoint } from './InteractiveMap.tsx';
import type {
  CurrencyCode,
  DietaryPreference,
  FoodGuideResponse,
  FoodRestaurantDetail,
  LanguageCode,
  SharedTripContext,
  SuggestedMealSlot,
  TripPlan,
} from '../types/travel.ts';

interface FoodRecommendationsViewProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  tripContext: SharedTripContext;
  onUpdateTripContext: (patch: Partial<SharedTripContext>) => void;
  defaultDietary: DietaryPreference;
  activePlan: TripPlan | null;
  onAddMealToItinerary: (params: {
    dayNumber: number;
    slot: 'Breakfast' | 'Lunch' | 'Evening' | 'Dinner';
    title: string;
    restaurantOrSpot: string;
    area: string;
    description: string;
    estimatedCostUsd: number;
  }) => void;
}

const PREF_OPTIONS: Array<{ value: DietaryPreference; label: string }> = [
  { value: 'Vegetarian', label: 'Vegetarian' },
  { value: 'Non-vegetarian', label: 'Non-Vegetarian' },
  { value: 'Vegan', label: 'Vegan' },
  { value: 'Jain', label: 'Jain Food' },
  { value: 'Any', label: 'No Preference' },
];

const QUICK_DESTINATIONS = ['Hyderabad', 'Goa', 'Jaipur', 'Paris', 'Tokyo', 'Bali'];

const DISH_FILTERS = [
  'All',
  'Popular Dish',
  'Street Food',
  'Vegetarian',
  'Non-Vegetarian',
  'Vegan',
  'Jain Friendly',
  'Dessert & Beverage',
  'Regional Speciality',
] as const;

const RESTAURANT_FILTERS = ['All', 'Street Food', 'Budget-Friendly', 'Vegetarian / Vegan'] as const;

function slotToIcon(slot: SuggestedMealSlot['slot']) {
  if (slot === 'Breakfast') return Coffee;
  if (slot === 'Evening') return Flame;
  return Utensils;
}

export function FoodRecommendationsView({
  language,
  currency,
  rates,
  tripContext,
  onUpdateTripContext,
  defaultDietary,
  activePlan,
  onAddMealToItinerary,
}: FoodRecommendationsViewProps) {
  const destination = tripContext.destination;
  const setDestination = (val: string) => onUpdateTripContext({ destination: val });

  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>(defaultDietary);
  const [restrictions, setRestrictions] = useState('');
  const [guide, setGuide] = useState<FoodGuideResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [dishFilter, setDishFilter] = useState<(typeof DISH_FILTERS)[number]>('All');
  const [restFilter, setRestFilter] = useState<(typeof RESTAURANT_FILTERS)[number]>('All');
  const [selectedDay, setSelectedDay] = useState(1);
  const [addedKeys, setAddedKeys] = useState<Record<string, boolean>>({});
  const [showMap, setShowMap] = useState(true);

  const fetchGuide = async (targetDest?: string) => {
    const dest = (targetDest ?? destination).trim();
    if (!dest) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/food-recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: dest,
          dietaryPreference,
          restrictions: restrictions.trim() || undefined,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load food recommendations.');
      setGuide(data as FoodGuideResponse);
      setDishFilter('All');
      setRestFilter('All');
      setAddedKeys({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch food recommendations.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchGuide();
  };

  const handleAddMeal = (
    key: string,
    payload: {
      slot: SuggestedMealSlot['slot'];
      title: string;
      restaurantOrSpot: string;
      area: string;
      description: string;
      estimatedCostUsd: number;
    },
  ) => {
    if (!activePlan) return;
    const validDay = Math.min(Math.max(1, selectedDay), activePlan.itinerary.length || 1);
    onAddMealToItinerary({
      dayNumber: validDay,
      ...payload,
    });
    setAddedKeys((prev) => ({ ...prev, [key]: true }));
  };

  const handleAddRestaurant = (r: FoodRestaurantDetail) => {
    const avgUsd = Math.round((r.estimatedMinUsd + r.estimatedMaxUsd) / 2);
    handleAddMeal(`rest-${r.id}`, {
      slot: r.isStreetFood ? 'Evening' : 'Dinner',
      title: `Dine at ${r.name}`,
      restaurantOrSpot: r.name,
      area: r.locationArea,
      description: r.popularDishes.length
        ? `Try: ${r.popularDishes.slice(0, 2).join(', ')}. ${r.description}`
        : r.description,
      estimatedCostUsd: avgUsd,
    });
  };

  const visibleRestaurants = useMemo(() => {
    if (!guide) return [];
    return guide.restaurants.filter((r) => {
      if (restFilter === 'Street Food') return r.isStreetFood;
      if (restFilter === 'Budget-Friendly') return r.isBudgetFriendly;
      if (restFilter === 'Vegetarian / Vegan') {
        const text = r.dietaryOptions.join(' ').toLowerCase();
        return text.includes('veg') || text.includes('vegan') || text.includes('jain');
      }
      return true;
    });
  }, [guide, restFilter]);

  const visibleDishes = useMemo(() => {
    if (!guide) return [];
    if (dishFilter === 'All') return guide.dishes;
    return guide.dishes.filter((d) => d.category === dishFilter);
  }, [guide, dishFilter]);

  const mapMarkers: MapMarkerPoint[] = useMemo(() => {
    if (!guide) return [];
    return visibleRestaurants
      .filter((r) => r.latitude !== null && r.longitude !== null)
      .map((r) => ({
        id: r.id,
        label: r.name,
        subtitle: `${r.cuisine} · ${r.locationArea} · Est. ${formatMoney(r.estimatedMinUsd, currency, rates)}–${formatMoney(r.estimatedMaxUsd, currency, rates)}`,
        type: 'restaurant' as const,
        latitude: r.latitude as number,
        longitude: r.longitude as number,
      }));
  }, [guide, visibleRestaurants, currency, rates]);

  return (
    <div className="min-h-screen bg-[#F5F8FC] pb-16">
      {/* Navy Brand Header */}
      <section className="bg-gradient-to-br from-[#001B3D] via-[#002B50] to-[#0B3B5E] text-white border-b border-[#00D6C9]/20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00D6C9] mb-2">
                <Utensils className="w-4 h-4" /> AI-Powered Culinary Curator
              </div>
              <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
                Food &amp; <span className="text-[#00D6C9]">Restaurants</span>
              </h1>
              <p className="text-sm sm:text-base text-white/80 mt-2 leading-relaxed">
                Discover iconic local dishes, trusted dining neighborhoods, street food hubs, desserts, and budget-friendly eats tailored to your dietary preferences.
              </p>
            </div>
            {guide && (
              <div className="bg-[#001B3D]/70 border border-[#00D6C9]/30 rounded-xl px-5 py-3.5 shrink-0 backdrop-blur-sm">
                <div className="text-[11px] uppercase tracking-wider text-[#93C5FD]">
                  Est. Daily Food Budget
                </div>
                <div className="font-mono font-bold text-2xl text-[#00D6C9] tabular-nums mt-0.5">
                  {formatMoney(guide.estimatedDailyFoodUsd, currency, rates)}
                  <span className="text-xs font-sans font-normal text-white/70"> / person</span>
                </div>
              </div>
            )}
          </div>

          {/* Search & Dietary Preference Panel */}
          <form
            onSubmit={handleSubmit}
            className="mt-7 bg-white rounded-2xl p-5 sm:p-6 shadow-[0_18px_45px_-18px_rgba(0,11,28,0.45)] text-[#0B1F3A] space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <label className="block md:col-span-4">
                <span className="text-xs font-semibold text-[#0D9488] flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" /> Destination
                </span>
                <input
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Enter city or destination..."
                  className="mt-1.5 w-full rounded-xl border border-[#00D6C9]/55 bg-[#F0FDFA]/50 focus:bg-white focus:border-[#00D6C9] focus:ring-2 focus:ring-[#00D6C9]/25 focus:outline-none px-3.5 py-2.5 text-sm font-medium text-[#001B3D]"
                />
              </label>

              <label className="block md:col-span-3">
                <span className="text-xs font-semibold text-[#334155] flex items-center gap-1.5">
                  <Leaf className="w-3.5 h-3.5 text-[#0D9488]" /> Food Preference
                </span>
                <select
                  value={dietaryPreference}
                  onChange={(e) => setDietaryPreference(e.target.value as DietaryPreference)}
                  className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white focus:border-[#00D6C9] focus:ring-2 focus:ring-[#00D6C9]/25 focus:outline-none px-3.5 py-2.5 text-sm text-[#001B3D]"
                >
                  {PREF_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block md:col-span-3">
                <span className="text-xs font-semibold text-[#334155]">
                  Restrictions / Allergies (Optional)
                </span>
                <input
                  type="text"
                  value={restrictions}
                  onChange={(e) => setRestrictions(e.target.value)}
                  placeholder="e.g., peanut allergy, gluten-free, no onion"
                  className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white focus:border-[#00D6C9] focus:ring-2 focus:ring-[#00D6C9]/25 focus:outline-none px-3.5 py-2.5 text-sm text-[#001B3D]"
                />
              </label>

              <button
                type="submit"
                disabled={loading || !destination.trim()}
                className="md:col-span-2 w-full py-2.5 px-4 rounded-xl bg-[#00D6C9] hover:bg-[#19E3D6] disabled:opacity-60 text-[#001B3D] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-all shadow-[0_6px_18px_-4px_rgba(0,214,201,0.55)]"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Explore Food
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="text-[#64748B] font-medium">Quick picks:</span>
              {QUICK_DESTINATIONS.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => {
                    setDestination(city);
                    void fetchGuide(city);
                  }}
                  className={`px-3 py-1 rounded-md border font-medium transition-colors cursor-pointer ${
                    destination.toLowerCase() === city.toLowerCase()
                      ? 'bg-[#001B3D] text-[#00D6C9] border-[#001B3D]'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[#00D6C9]'
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </form>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {error && (
          <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!guide && !loading && (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-10 text-center space-y-3 shadow-sm">
            <Utensils className="w-10 h-10 text-[#0D9488] mx-auto" />
            <h2 className="font-display font-bold text-xl text-[#001B3D]">
              Ready to explore local flavors in {destination || 'your destination'}?
            </h2>
            <p className="text-sm text-[#475569] max-w-xl mx-auto">
              Choose your dietary preference, add any food allergies, and click <strong>Explore Food</strong> to generate curated restaurants, street food, dishes, desserts, and a day-wise meal plan.
            </p>
            <button
              type="button"
              onClick={() => void fetchGuide()}
              className="mt-2 px-5 py-2.5 rounded-xl bg-[#001B3D] hover:bg-[#002B50] text-[#00D6C9] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" /> Generate Food Guide for {destination || 'Destination'}
            </button>
          </div>
        )}

        {loading && (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center space-y-3 shadow-sm">
            <Loader2 className="w-8 h-8 text-[#0D9488] animate-spin mx-auto" />
            <p className="font-display font-semibold text-[#001B3D]">
              Curating local dishes &amp; restaurants in {destination}...
            </p>
            <p className="text-xs text-[#64748B]">
              Personalizing for {dietaryPreference === 'Any' ? 'all preferences' : dietaryPreference}
              {restrictions.trim() ? ` · Restrictions: ${restrictions.trim()}` : ''}
            </p>
          </div>
        )}

        {guide && !loading && (
          <>
            {/* Summary & Honesty Note */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display font-bold text-xl text-[#001B3D]">
                  Culinary Overview: <span className="text-[#0D9488]">{guide.destination}</span>
                </h2>
                <span className="text-xs font-medium text-[#475569] bg-[#F0FDFA] border border-[#00D6C9]/40 px-3 py-1 rounded-md">
                  Preference: {guide.dietaryPreference === 'Any' ? 'No Preference' : guide.dietaryPreference}
                </span>
              </div>
              <p className="text-sm text-[#334155] leading-relaxed">{guide.summary}</p>
              {guide.allergenNotes.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> Dietary &amp; Allergy Guidance
                  </div>
                  {guide.allergenNotes.map((note) => (
                    <div key={note}>· {note}</div>
                  ))}
                </div>
              )}
              <p className="text-xs text-[#64748B]">{guide.sourceNote}</p>
            </div>

            {/* Day-wise Optional Meal Plan Integration */}
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
                <div>
                  <h2 className="font-display font-bold text-xl text-[#001B3D] flex items-center gap-2">
                    <CalendarPlus className="w-5 h-5 text-[#0D9488]" /> Suggested Daily Meal Plan
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Estimated daily total:{' '}
                    <strong className="font-mono text-[#001B3D] tabular-nums">
                      {formatMoney(guide.estimatedDailyFoodUsd, currency, rates)}/person
                    </strong>{' '}
                    (indicative estimate)
                  </p>
                </div>
                {activePlan ? (
                  <label className="flex items-center gap-2 text-xs font-medium text-[#334155]">
                    <span>Add meals to:</span>
                    <select
                      value={selectedDay}
                      onChange={(e) => setSelectedDay(Number(e.target.value))}
                      className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#001B3D]"
                    >
                      {activePlan.itinerary.map((d) => (
                        <option key={d.day} value={d.day}>
                          Day {d.day} ({d.date})
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <span className="text-xs text-[#64748B]">
                    Generate a trip plan in <strong>Plan Trip</strong> to add meals directly into your itinerary &amp; budget.
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {guide.suggestedDailyMeals.map((meal) => {
                  const Icon = slotToIcon(meal.slot);
                  const key = `meal-${meal.slot}-${meal.title}`;
                  const isAdded = Boolean(addedKeys[key]);
                  return (
                    <div
                      key={meal.slot}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#0D9488]">
                          <span className="inline-flex items-center gap-1.5">
                            <Icon className="w-3.5 h-3.5" /> {meal.slot}
                          </span>
                          <span className="font-mono text-[#001B3D] tabular-nums">
                            Est. {formatMoney(meal.estimatedCostUsd, currency, rates)}
                          </span>
                        </div>
                        <div className="font-display font-bold text-base text-[#001B3D]">
                          {meal.title}
                        </div>
                        <div className="text-xs font-medium text-[#334155]">
                          {meal.restaurantOrSpot} · {meal.area}
                        </div>
                        <p className="text-xs text-[#475569] leading-relaxed">{meal.description}</p>
                      </div>
                      {activePlan && (
                        <button
                          type="button"
                          disabled={isAdded}
                          onClick={() => handleAddMeal(key, meal)}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            isAdded
                              ? 'bg-[#CCFBF1] text-[#0F766E] border border-[#0D9488]/30'
                              : 'bg-[#001B3D] hover:bg-[#002B50] text-white'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Added to Day {selectedDay}
                            </>
                          ) : (
                            <>
                              <CalendarPlus className="w-3.5 h-3.5" /> Add to Day {selectedDay}
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Restaurants & Map */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-2xl text-[#001B3D]">
                    Famous Local Restaurants &amp; Eats
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Verify live ratings, exact addresses, and opening hours on Google Maps before visiting.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {RESTAURANT_FILTERS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setRestFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        restFilter === f
                          ? 'bg-[#001B3D] text-[#00D6C9]'
                          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:border-[#00D6C9]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                  {mapMarkers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowMap((v) => !v)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F0FDFA] border border-[#00D6C9]/50 text-[#0F766E] cursor-pointer inline-flex items-center gap-1"
                    >
                      <MapPin className="w-3.5 h-3.5" /> {showMap ? 'Hide Map' : 'Show Map'}
                    </button>
                  )}
                </div>
              </div>

              {showMap && guide.coordinates && mapMarkers.length > 0 && (
                <div className="space-y-1.5">
                  <InteractiveMap
                    center={guide.coordinates}
                    markers={mapMarkers}
                    heightClass="h-[280px]"
                  />
                  <div className="text-[11px] text-[#64748B]">
                    Map pins show approximate neighborhood locations around {guide.destination}. Click &ldquo;View on Maps&rdquo; on any card for exact directions.
                  </div>
                </div>
              )}

              {visibleRestaurants.length === 0 ? (
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center text-sm text-[#64748B]">
                  No restaurants match this filter. Try switching to <strong>All</strong>.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {visibleRestaurants.map((r) => {
                    const isAdded = Boolean(addedKeys[`rest-${r.id}`]);
                    return (
                      <article
                        key={r.id}
                        className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col"
                      >
                        <div className="aspect-[4/3] relative bg-[#001B3D] overflow-hidden">
                          <img
                            src={r.imageUrl}
                            alt={`${r.name} - ${r.cuisine}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#001B3D]/80 to-transparent" />
                          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white font-medium">
                            <span>{r.priceRangeLabel}</span>
                            <span className="font-mono font-semibold text-[#00D6C9] tabular-nums">
                              Est. {formatMoney(r.estimatedMinUsd, currency, rates)}–
                              {formatMoney(r.estimatedMaxUsd, currency, rates)}
                            </span>
                          </div>
                        </div>

                        <div className="p-5 flex-1 flex flex-col gap-2.5">
                          <div>
                            <div className="text-xs text-[#0D9488] font-semibold">
                              {r.cuisine}
                              {r.isStreetFood ? ' · Street Food' : ''}
                              {r.isBudgetFriendly ? ' · Budget-Friendly' : ''}
                            </div>
                            <h3 className="font-display font-bold text-lg text-[#001B3D] mt-0.5">
                              {r.name}
                            </h3>
                            <div className="text-xs text-[#64748B] flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3.5 h-3.5 shrink-0" /> {r.locationArea}
                            </div>
                          </div>

                          <p className="text-xs text-[#475569] leading-relaxed">{r.description}</p>

                          {r.popularDishes.length > 0 && (
                            <div className="text-xs text-[#334155]">
                              <strong className="text-[#001B3D]">Popular dishes:</strong>{' '}
                              {r.popularDishes.join(', ')}
                            </div>
                          )}

                          <div className="text-[11px] text-[#64748B] space-y-1 pt-1 border-t border-[#F1F5F9]">
                            <div>
                              <strong className="text-[#334155]">Options:</strong>{' '}
                              {r.dietaryOptions.join(' · ') || 'Confirm locally'}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />{' '}
                                {r.openingHours ?? 'Hours: verify on Maps'}
                              </span>
                              <span>
                                {r.rating !== null ? `★ ${r.rating}` : 'Rating: verify on Maps'}
                              </span>
                            </div>
                          </div>

                          <div className="mt-auto pt-3 flex items-center gap-2">
                            <a
                              href={r.mapsSearchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 py-2 px-3 rounded-lg border border-[#CBD5E1] hover:border-[#00D6C9] text-xs font-semibold text-[#001B3D] inline-flex items-center justify-center gap-1.5"
                            >
                              View on Maps <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            {activePlan && (
                              <button
                                type="button"
                                disabled={isAdded}
                                onClick={() => handleAddRestaurant(r)}
                                className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                  isAdded
                                    ? 'bg-[#CCFBF1] text-[#0F766E]'
                                    : 'bg-[#0D9488] hover:bg-[#0F766E] text-white'
                                }`}
                              >
                                {isAdded ? <Check className="w-3.5 h-3.5" /> : <CalendarPlus className="w-3.5 h-3.5" />}
                                {isAdded ? 'Added' : 'Add'}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Local Dishes, Street Food, Desserts, Regional Specialities */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-display font-bold text-2xl text-[#001B3D] flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-[#0D9488]" /> Local Dishes, Street Food &amp; Sweets
                </h2>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {DISH_FILTERS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDishFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      dishFilter === cat
                        ? 'bg-[#001B3D] text-[#00D6C9]'
                        : 'bg-white border border-[#E2E8F0] text-[#475569] hover:border-[#00D6C9]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {visibleDishes.length === 0 ? (
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center text-sm text-[#64748B]">
                  No dishes in this category for the current search. Try selecting <strong>All</strong>.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {visibleDishes.map((d) => (
                    <article
                      key={d.id}
                      className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm flex flex-col"
                    >
                      <div className="aspect-[4/3] relative overflow-hidden bg-[#001B3D]">
                        <img
                          src={d.imageUrl}
                          alt={d.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span className="text-[#0D9488]">{d.category}</span>
                          <span className="font-mono text-[#001B3D] tabular-nums">
                            Est. {formatMoney(d.estimatedPriceUsd, currency, rates)}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-base text-[#001B3D]">{d.name}</h3>
                        <p className="text-xs text-[#475569] leading-relaxed flex-1">
                          {d.description}
                        </p>
                        <div className="pt-2 border-t border-[#F1F5F9] text-[11px] text-[#64748B] space-y-0.5">
                          <div>Where: {d.whereToFind}</div>
                          <div>
                            {d.dietaryTags.join(', ')}
                            {d.spiceLevel && d.spiceLevel !== 'N/A' ? ` · ${d.spiceLevel}` : ''}
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
