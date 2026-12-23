import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CloudSun,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { convertFromUsd, formatMoney } from '../lib/currency.ts';
import { optionalAuthFetch } from '../lib/firebase.ts';
import { downloadTripPdf } from '../lib/pdfExport.ts';
import { InteractiveMap, type MapMarkerPoint } from './InteractiveMap.tsx';
import type {
  CurrencyCode,
  DietaryPreference,
  ItineraryActivity,
  LanguageCode,
  SharedTripContext,
  TripPlan,
} from '../types/travel.ts';

interface TripPlannerViewProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  tripContext: SharedTripContext;
  onUpdateTripContext: (patch: Partial<SharedTripContext>) => void;
  activePlan: TripPlan | null;
  onUpdatePlan: (plan: TripPlan) => void;
  onSaveTrip: (plan: TripPlan) => void;
  initialForm?: {
    budgetUsd?: number;
    dietaryPreference?: DietaryPreference;
    travelStyle?: string;
  } | null;
  autoTrigger?: boolean;
  onAutoTriggered?: () => void;
  onOpenFoodGuide?: () => void;
}

const CHART_COLORS = ['#0B1F3A', '#0284C7', '#0D9488', '#14B8A6', '#D97706', '#6366F1', '#64748B'];

export function TripPlannerView({
  language,
  currency,
  rates,
  tripContext,
  onUpdateTripContext,
  activePlan,
  onUpdatePlan,
  onSaveTrip,
  initialForm,
  autoTrigger,
  onAutoTriggered,
  onOpenFoodGuide,
}: TripPlannerViewProps) {
  const [prompt, setPrompt] = useState('');
  const { origin, destination, startDate, endDate, travellers, rooms } = tripContext;
  const setOrigin = (val: string) => onUpdateTripContext({ origin: val });
  const setDestination = (val: string) => onUpdateTripContext({ destination: val });
  const setStartDate = (val: string) => onUpdateTripContext({ startDate: val });
  const setEndDate = (val: string) => onUpdateTripContext({ endDate: val });
  const setTravellers = (val: number) => onUpdateTripContext({ travellers: val });
  const setRooms = (val: number) => onUpdateTripContext({ rooms: val });
  const [budgetUsd, setBudgetUsd] = useState(initialForm?.budgetUsd || 1200);
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>(
    initialForm?.dietaryPreference || 'Vegetarian',
  );
  const [travelStyle, setTravelStyle] = useState(initialForm?.travelStyle || 'Balanced');

  const [planning, setPlanning] = useState(false);
  const [activeAgentIdx, setActiveAgentIdx] = useState(0);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'itinerary' | 'budget' | 'map' | 'food' | 'prep' | 'agents'>('itinerary');
  const [regenDay, setRegenDay] = useState<number | null>(null);
  const [addingDay, setAddingDay] = useState<number | null>(null);
  const [newActivityTitle, setNewActivityTitle] = useState('');
  const [newActivityPeriod, setNewActivityPeriod] = useState<'Morning' | 'Afternoon' | 'Evening'>('Afternoon');
  const [newActivityCostUsd, setNewActivityCostUsd] = useState(15);

  const AGENT_NAMES = [
    'Request Understanding Agent',
    'Destination Recommendation Agent',
    'Flight Research Agent',
    'Hotel Research Agent',
    'Itinerary Planning Agent',
    'Budget Management Agent',
    'Food Recommendation Agent',
    'Travel Information Agent',
    'Final Coordinator Agent',
  ];

  useEffect(() => {
    if (initialForm?.budgetUsd) setBudgetUsd(initialForm.budgetUsd);
    if (initialForm?.dietaryPreference) setDietaryPreference(initialForm.dietaryPreference);
    if (initialForm?.travelStyle) setTravelStyle(initialForm.travelStyle);
  }, [initialForm]);

  const runPlanner = async () => {
    if (!destination.trim()) return;
    setPlanning(true);
    setError('');
    setActiveAgentIdx(0);
    const interval = setInterval(() => {
      setActiveAgentIdx((prev) => (prev < AGENT_NAMES.length - 1 ? prev + 1 : prev));
    }, 1800);

    try {
      const res = await optionalAuthFetch('/api/plan-trip', {
        method: 'POST',
        body: JSON.stringify({
          prompt: prompt.trim() || undefined,
          origin,
          destination,
          startDate,
          endDate,
          travellers,
          rooms,
          budgetUsd,
          language,
          dietaryPreference,
          travelStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate travel plan.');
      onUpdatePlan(data.plan);
      setTab('itinerary');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Trip planning failed.');
    } finally {
      clearInterval(interval);
      setPlanning(false);
    }
  };

  useEffect(() => {
    if (autoTrigger && destination.trim()) {
      onAutoTriggered?.();
      void runPlanner();
    }
  }, [autoTrigger]);

  const budgetChartData = useMemo(() => {
    if (!activePlan) return [];
    const b = activePlan.budget;
    return [
      { name: 'Flights', value: Math.round(convertFromUsd(b.flightsUsd, currency, rates)) },
      { name: 'Hotels', value: Math.round(convertFromUsd(b.hotelsUsd, currency, rates)) },
      { name: 'Food', value: Math.round(convertFromUsd(b.foodUsd, currency, rates)) },
      { name: 'Transit', value: Math.round(convertFromUsd(b.localTransportUsd, currency, rates)) },
      { name: 'Activities', value: Math.round(convertFromUsd(b.activitiesUsd, currency, rates)) },
      { name: 'Shopping', value: Math.round(convertFromUsd(b.shoppingUsd, currency, rates)) },
      { name: 'Other', value: Math.round(convertFromUsd(b.otherUsd, currency, rates)) },
    ];
  }, [activePlan, currency, rates]);

  const mapMarkers = useMemo<MapMarkerPoint[]>(() => {
    if (!activePlan) return [];
    const list: MapMarkerPoint[] = [
      {
        id: 'center',
        label: activePlan.destination,
        subtitle: activePlan.country,
        type: 'destination',
        latitude: activePlan.coordinates.latitude,
        longitude: activePlan.coordinates.longitude,
      },
    ];
    activePlan.hotels.slice(0, 6).forEach((h) => {
      list.push({
        id: h.id,
        label: h.name,
        subtitle: `Hotel · ${formatMoney(h.pricePerNightUsd, currency, rates)}/night`,
        type: 'hotel',
        latitude: h.latitude,
        longitude: h.longitude,
      });
    });
    activePlan.recommendedAttractions.slice(0, 6).forEach((a, i) => {
      if (typeof a.latitude === 'number' && typeof a.longitude === 'number') {
        list.push({
          id: `attr-${i}`,
          label: a.name,
          subtitle: a.category,
          type: 'attraction',
          latitude: a.latitude,
          longitude: a.longitude,
        });
      }
    });
    activePlan.restaurants.slice(0, 5).forEach((r, i) => {
      if (typeof r.latitude === 'number' && typeof r.longitude === 'number') {
        list.push({
          id: `rest-${i}`,
          label: r.name,
          subtitle: r.signatureDish,
          type: 'restaurant',
          latitude: r.latitude,
          longitude: r.longitude,
        });
      }
    });
    return list;
  }, [activePlan, currency, rates]);

  const moveActivity = (dayNum: number, idx: number, dir: -1 | 1) => {
    if (!activePlan) return;
    const next = structuredClone(activePlan);
    const day = next.itinerary.find((d) => d.day === dayNum);
    if (!day) return;
    const target = idx + dir;
    if (target < 0 || target >= day.activities.length) return;
    const tmp = day.activities[idx];
    day.activities[idx] = day.activities[target];
    day.activities[target] = tmp;
    onUpdatePlan(next);
  };

  const removeActivity = (dayNum: number, actId: string) => {
    if (!activePlan) return;
    const next = structuredClone(activePlan);
    const day = next.itinerary.find((d) => d.day === dayNum);
    if (!day) return;
    day.activities = day.activities.filter((a) => a.id !== actId);
    onUpdatePlan(next);
  };

  const addActivity = (dayNum: number) => {
    if (!activePlan || !newActivityTitle.trim()) return;
    const next = structuredClone(activePlan);
    const day = next.itinerary.find((d) => d.day === dayNum);
    if (!day) return;
    const newAct: ItineraryActivity = {
      id: `custom-${Date.now()}`,
      period: newActivityPeriod,
      time: newActivityPeriod === 'Morning' ? '10:00' : newActivityPeriod === 'Afternoon' ? '15:00' : '19:30',
      title: newActivityTitle.trim(),
      description: 'Custom activity added to your schedule.',
      location: activePlan.destination,
      duration: '1.5 hrs',
      transport: 'Local transit',
      restaurantSuggestion: '',
      estimatedCostUsd: Math.max(0, newActivityCostUsd),
      tip: 'Confirm opening hours locally.',
    };
    day.activities.push(newAct);
    onUpdatePlan(next);
    setNewActivityTitle('');
    setAddingDay(null);
  };

  const handleRegenerateDay = async (dayNum: number, date: string) => {
    if (!activePlan) return;
    setRegenDay(dayNum);
    try {
      const res = await fetch('/api/regenerate-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: activePlan.destination,
          dayNumber: dayNum,
          date,
          dietaryPreference: activePlan.dietaryPreference,
          travelStyle: activePlan.travelStyle,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to regenerate day.');
      const next = structuredClone(activePlan);
      const idx = next.itinerary.findIndex((d) => d.day === dayNum);
      if (idx >= 0) next.itinerary[idx] = data.day;
      onUpdatePlan(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to regenerate day.');
    } finally {
      setRegenDay(null);
    }
  };

  const togglePackingItem = (itemId: string) => {
    if (!activePlan) return;
    const next = structuredClone(activePlan);
    const target = next.packingChecklist.find((p) => p.id === itemId);
    if (target) target.checked = !target.checked;
    onUpdatePlan(next);
  };

  const inputClass =
    'mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#94A3B8] focus:bg-white focus:border-[#00D6C9] focus:ring-2 focus:ring-[#00D6C9]/20 focus:outline-none px-3.5 py-2.5 text-sm text-[#001B3D] placeholder:text-[#94A3B8] transition-all';
  const selectClass =
    'mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#94A3B8] focus:bg-white focus:border-[#00D6C9] focus:ring-2 focus:ring-[#00D6C9]/20 focus:outline-none px-3.5 py-2.5 text-sm text-[#001B3D] transition-all cursor-pointer';

  return (
    <div className="min-h-screen bg-[#F5F8FC]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Page Heading */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0D9488] mb-2">
              TripMate AI Workspace
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#001B3D] tracking-tight">
              Multi-Agent <span className="text-[#0D9488]">Trip Planner</span>
            </h1>
            <p className="text-sm sm:text-base text-[#475569] mt-2 max-w-2xl leading-relaxed">
              Nine specialized agents collaborate to build your day-wise itinerary, estimated budget, map routes, local food list, weather outlook, and packing checklist.
            </p>
          </div>
          <div className="shrink-0 rounded-xl bg-white border border-[#E2E8F0] shadow-xs px-4 py-2.5 text-xs text-[#475569]">
            Active currency:{' '}
            <span className="font-mono font-bold text-[#001B3D]">{currency}</span>
          </div>
        </div>

        {/* Organized White-Card Trip Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runPlanner();
          }}
          className="mb-10 space-y-5"
        >
          {/* Card 1: Natural-Language Request */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-[0_6px_24px_-12px_rgba(0,27,61,0.12)]">
            <div className="flex items-center justify-between gap-3 mb-3">
              <label
                htmlFor="trip-prompt-input"
                className="font-display font-bold text-base text-[#001B3D]"
              >
                1. Describe Your Ideal Journey{' '}
                <span className="text-xs font-normal text-[#64748B]">(Optional)</span>
              </label>
              <span className="hidden sm:inline text-[11px] font-semibold uppercase tracking-wider text-[#0D9488]">
                Natural Language
              </span>
            </div>
            <input
              id="trip-prompt-input"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., Relaxed 4-day coastal trip with heritage walks, sunsets, and vegetarian local cuisine"
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#94A3B8] focus:bg-white focus:border-[#00D6C9] focus:ring-2 focus:ring-[#00D6C9]/20 focus:outline-none px-4 py-3 text-sm text-[#001B3D] placeholder:text-[#94A3B8] transition-all"
            />
          </div>

          {/* Cards 2 & 3 Side-by-Side on Desktop */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Card 2: Route & Dates */}
            <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-[0_6px_24px_-12px_rgba(0,27,61,0.12)]">
              <h2 className="font-display font-bold text-base text-[#001B3D] mb-4 pb-3 border-b border-[#F1F5F9] flex items-center justify-between">
                <span>2. Route & Travel Dates</span>
                <span className="w-2 h-2 rounded-full bg-[#00D6C9]" aria-hidden="true" />
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">From</span>
                  <input
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    required
                    placeholder="Origin city"
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#0D9488] flex items-center gap-1.5">
                    Destination
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00D6C9]" aria-hidden="true" />
                  </span>
                  <input
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    required
                    placeholder="Where are you heading?"
                    className="mt-1.5 w-full rounded-xl border border-[#00D6C9]/55 bg-[#F0FDFA]/55 hover:border-[#00D6C9] focus:bg-white focus:border-[#00D6C9] focus:ring-2 focus:ring-[#00D6C9]/25 focus:outline-none px-3.5 py-2.5 text-sm font-medium text-[#001B3D] placeholder:text-[#94A3B8] transition-all"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">Start Date</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={`${inputClass} tabular-nums`}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">End Date</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className={`${inputClass} tabular-nums`}
                  />
                </label>
              </div>
            </div>

            {/* Card 3: Travellers, Budget & Preferences */}
            <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-[0_6px_24px_-12px_rgba(0,27,61,0.12)]">
              <h2 className="font-display font-bold text-base text-[#001B3D] mb-4 pb-3 border-b border-[#F1F5F9] flex items-center justify-between">
                <span>3. Travellers, Budget & Style</span>
                <span className="w-2 h-2 rounded-full bg-[#00D6C9]" aria-hidden="true" />
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">Travellers</span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={travellers}
                    onChange={(e) => setTravellers(Number(e.target.value) || 2)}
                    className={`${inputClass} tabular-nums`}
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">Rooms</span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={rooms}
                    onChange={(e) => setRooms(Number(e.target.value) || 1)}
                    className={`${inputClass} tabular-nums`}
                  />
                </label>
                <label className="block col-span-2 sm:col-span-1">
                  <span className="text-xs font-semibold text-[#0D9488] flex items-center gap-1.5">
                    Budget (USD)
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00D6C9]" aria-hidden="true" />
                  </span>
                  <input
                    type="number"
                    min={100}
                    step={50}
                    value={budgetUsd}
                    onChange={(e) => setBudgetUsd(Number(e.target.value) || 1000)}
                    className="mt-1.5 w-full rounded-xl border border-[#00D6C9]/55 bg-[#F0FDFA]/55 hover:border-[#00D6C9] focus:bg-white focus:border-[#00D6C9] focus:ring-2 focus:ring-[#00D6C9]/25 focus:outline-none px-3.5 py-2.5 text-sm font-mono font-semibold text-[#001B3D] tabular-nums transition-all"
                  />
                </label>
                <label className="block col-span-2 sm:col-span-1">
                  <span className="text-xs font-semibold text-[#334155]">Food Preference</span>
                  <select
                    value={dietaryPreference}
                    onChange={(e) => setDietaryPreference(e.target.value as DietaryPreference)}
                    className={selectClass}
                  >
                    <option value="Any">Any</option>
                    <option value="Vegetarian">Vegetarian</option>
                    <option value="Vegan">Vegan</option>
                    <option value="Non-vegetarian">Non-vegetarian</option>
                    <option value="Jain">Jain</option>
                  </select>
                </label>
                <label className="block col-span-2 sm:col-span-2">
                  <span className="text-xs font-semibold text-[#334155]">Travel Style</span>
                  <select
                    value={travelStyle}
                    onChange={(e) => setTravelStyle(e.target.value)}
                    className={selectClass}
                  >
                    <option>Relaxed</option>
                    <option>Balanced</option>
                    <option>Fast-paced</option>
                    <option>Luxury</option>
                    <option>Backpacker</option>
                  </select>
                </label>
              </div>
            </div>
          </div>

          {/* Action Bar Card */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl px-5 sm:px-6 py-4 shadow-[0_6px_24px_-12px_rgba(0,27,61,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-[#475569]">
              <span>
                Estimated target in <strong className="text-[#001B3D]">{currency}</strong>:{' '}
                <strong className="font-mono text-lg text-[#001B3D] tabular-nums">
                  {formatMoney(budgetUsd, currency, rates)}
                </strong>
              </span>
              <span className="text-xs text-[#64748B]">
                {origin || 'Origin'} → {destination || 'Destination'} · {travellers} traveller(s) · {rooms} room(s)
              </span>
            </div>
            <button
              type="submit"
              disabled={planning}
              className="hero-btn-turquoise w-full sm:w-auto px-7 py-3 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {planning ? <Loader2 className="relative z-10 w-4 h-4 animate-spin" /> : null}
              <span className="relative z-10">
                {planning ? 'Coordinating 9 Agents...' : 'Generate My Trip'}
              </span>
            </button>
          </div>
        </form>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] shadow-xs">
            {error}
          </div>
        )}

        {/* Live 9-Agent Progress Stepper */}
        {planning && (
          <div className="mb-8 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-[0_8px_28px_-14px_rgba(0,27,61,0.15)]">
            <div className="font-display font-bold text-lg text-[#001B3D] mb-4">
              Orchestrating Specialized AI Agents
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {AGENT_NAMES.map((name, idx) => (
                <div
                  key={name}
                  className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 transition-colors ${
                    idx < activeAgentIdx
                      ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E] font-medium'
                      : idx === activeAgentIdx
                        ? 'bg-[#EFF6FF] border-[#00D6C9] text-[#001B3D] font-semibold shadow-xs'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8]'
                  }`}
                >
                  {idx < activeAgentIdx ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0D9488]" />
                  ) : idx === activeAgentIdx ? (
                    <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#0D9488]" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-current inline-block shrink-0" />
                  )}
                  <span>{name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Active Plan Results */}
        {activePlan && !planning && (
          <div className="space-y-6">
            {/* Header Bar */}
            <div className="bg-gradient-to-r from-[#001B3D] to-[#002B50] text-white rounded-2xl p-6 sm:p-7 shadow-[0_14px_36px_-14px_rgba(0,27,61,0.45)] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div>
                <div className="text-xs text-[#00D6C9] font-semibold">
                  {activePlan.origin} → {activePlan.destination} · {activePlan.startDate} to {activePlan.endDate} · {activePlan.travellers} Traveller(s) · {activePlan.travelStyle}
                </div>
                <h2 className="font-display font-bold text-2xl sm:text-3xl mt-1.5">{activePlan.title}</h2>
                <p className="text-sm text-white/80 mt-2 max-w-3xl leading-relaxed">{activePlan.overview}</p>
              </div>
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onSaveTrip(activePlan)}
                  className="hero-btn-turquoise px-4 py-2.5 rounded-xl text-sm font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Save className="relative z-10 w-4 h-4" />
                  <span className="relative z-10">Save Trip</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadTripPdf(activePlan, currency, rates)}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Download className="w-4 h-4" /> Download PDF
                </button>
              </div>
            </div>

            {/* Disclaimer */}
            <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E3A8A]">
              {activePlan.disclaimer}
            </div>

            {/* Workspace Tabs */}
            <div className="flex flex-wrap gap-1.5 p-1.5 bg-white border border-[#E2E8F0] rounded-xl shadow-xs w-fit">
              {[
                { id: 'itinerary', label: 'Itinerary' },
                { id: 'budget', label: 'Budget Dashboard' },
                { id: 'map', label: 'Interactive Map' },
                { id: 'food', label: 'Local Food' },
                { id: 'prep', label: 'Weather & Prep' },
                { id: 'agents', label: 'Agent Workflow' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all whitespace-nowrap ${
                    tab === item.id
                      ? 'bg-[#001B3D] text-[#00D6C9] shadow-sm'
                      : 'text-[#475569] hover:text-[#001B3D] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* TAB: Itinerary */}
            {tab === 'itinerary' && (
              <div className="space-y-6">
                {activePlan.itinerary.map((day) => (
                  <div key={day.day} className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-[0_4px_20px_-12px_rgba(0,27,61,0.12)]">
                  <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-[#0D9488] font-semibold">
                        Day {day.day} · {day.date}
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#0B1F3A]">{day.theme}</h3>
                      <p className="text-xs text-[#64748B] mt-0.5">{day.summary}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingDay(addingDay === day.day ? null : day.day)}
                        className="px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0B1F3A] hover:bg-[#F1F5F9] cursor-pointer inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                      <button
                        type="button"
                        disabled={regenDay === day.day}
                        onClick={() => void handleRegenerateDay(day.day, day.date)}
                        className="px-3 py-1.5 rounded-md border border-[#0D9488]/40 bg-[#F0FDFA] text-xs font-semibold text-[#0F766E] hover:bg-[#CCFBF1] cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
                      >
                        {regenDay === day.day ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                        Regenerate Day
                      </button>
                    </div>
                  </div>

                  {addingDay === day.day && (
                    <div className="px-6 py-4 bg-[#F0F7FF] border-b border-[#DBEAFE] flex flex-wrap gap-2 items-center">
                      <input
                        value={newActivityTitle}
                        onChange={(e) => setNewActivityTitle(e.target.value)}
                        placeholder="Activity title..."
                        className="border border-[#CBD5E1] bg-white rounded-md px-3 py-1.5 text-sm flex-1 min-w-[200px]"
                      />
                      <select value={newActivityPeriod} onChange={(e) => setNewActivityPeriod(e.target.value as 'Morning' | 'Afternoon' | 'Evening')} className="border border-[#CBD5E1] bg-white rounded-md px-2.5 py-1.5 text-xs">
                        <option>Morning</option>
                        <option>Afternoon</option>
                        <option>Evening</option>
                      </select>
                      <input type="number" min={0} value={newActivityCostUsd} onChange={(e) => setNewActivityCostUsd(Number(e.target.value) || 0)} className="w-24 border border-[#CBD5E1] bg-white rounded-md px-2.5 py-1.5 text-xs font-mono" title="Est. USD per person" />
                      <button type="button" onClick={() => addActivity(day.day)} className="px-3 py-1.5 rounded-md bg-[#0D9488] text-white text-xs font-semibold cursor-pointer">
                        Save Activity
                      </button>
                    </div>
                  )}

                  <div className="divide-y divide-[#F1F5F9]">
                    {day.activities.map((act, idx) => (
                      <div key={act.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1 flex-1">
                          <div className="text-xs text-[#64748B] font-mono tabular-nums">
                            {act.period} · {act.time} · {act.duration} · Est.{' '}
                            {formatMoney(act.estimatedCostUsd, currency, rates)}/person
                          </div>
                          <div className="font-display font-semibold text-base text-[#0B1F3A]">
                            {act.title}
                          </div>
                          <p className="text-sm text-[#475569] leading-relaxed">{act.description}</p>
                          <div className="text-xs text-[#64748B] pt-1 flex flex-wrap gap-x-4 gap-y-1">
                            <span>Location: {act.location}</span>
                            <span>Transit: {act.transport}</span>
                            {act.restaurantSuggestion && (
                              <span>Dining: {act.restaurantSuggestion}</span>
                            )}
                          </div>
                          {act.tip && (
                            <div className="text-xs text-[#0F766E] pt-0.5">Tip: {act.tip}</div>
                          )}
                        </div>
                        <div className="flex sm:flex-col gap-1 shrink-0">
                          <button type="button" aria-label="Move up" onClick={() => moveActivity(day.day, idx, -1)} className="p-1.5 rounded border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer text-[#475569]">
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" aria-label="Move down" onClick={() => moveActivity(day.day, idx, 1)} className="p-1.5 rounded border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer text-[#475569]">
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" aria-label="Remove activity" onClick={() => removeActivity(day.day, act.id)} className="p-1.5 rounded border border-[#FECACA] hover:bg-[#FEF2F2] cursor-pointer text-[#DC2626]">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB: Budget Dashboard */}
          {tab === 'budget' && (
            <div className="space-y-6">
              {activePlan.budget.isOverBudget && (
                <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-3 text-sm text-[#92400E]">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Budget Alert</div>
                    <p className="mt-0.5">{activePlan.budget.alerts.join(' ')}</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                  <div className="text-xs text-[#64748B]">Total Estimated Budget</div>
                  <div className="font-mono font-bold text-2xl text-[#0B1F3A] mt-1 tabular-nums">
                    {formatMoney(activePlan.budget.totalEstimatedUsd, currency, rates)}
                  </div>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                  <div className="text-xs text-[#64748B]">Target Budget</div>
                  <div className="font-mono font-bold text-2xl text-[#0D9488] mt-1 tabular-nums">
                    {formatMoney(activePlan.budget.targetBudgetUsd, currency, rates)}
                  </div>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                  <div className="text-xs text-[#64748B]">Estimated Cost Per Person</div>
                  <div className="font-mono font-bold text-2xl text-[#0B1F3A] mt-1 tabular-nums">
                    {formatMoney(activePlan.budget.costPerPersonUsd, currency, rates)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5">
                  <h3 className="font-display font-bold text-base text-[#0B1F3A] mb-4">
                    Category-Wise Breakdown ({currency})
                  </h3>
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={budgetChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                          {budgetChartData.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display font-bold text-base text-[#0B1F3A] mb-3">
                      Line-Item Estimates
                    </h3>
                    <div className="divide-y divide-[#F1F5F9] text-sm">
                      {[
                        ['Flights (round-trip est.)', activePlan.budget.flightsUsd],
                        ['Hotels', activePlan.budget.hotelsUsd],
                        ['Food & Dining', activePlan.budget.foodUsd],
                        ['Local Transport', activePlan.budget.localTransportUsd],
                        ['Activities & Entry', activePlan.budget.activitiesUsd],
                        ['Shopping', activePlan.budget.shoppingUsd],
                        ['Other Buffer', activePlan.budget.otherUsd],
                      ].map(([label, usd]) => (
                        <div key={String(label)} className="py-2 flex justify-between tabular-nums">
                          <span className="text-[#475569]">{label}</span>
                          <span className="font-mono font-semibold text-[#0B1F3A]">
                            {formatMoney(Number(usd), currency, rates)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#E2E8F0] space-y-1.5 text-xs text-[#334155]">
                    <div className="font-semibold text-[#0B1F3A]">Budget Suggestions</div>
                    {activePlan.budget.savingsSuggestions.map((s) => (
                      <div key={s}>· {s}</div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: Map */}
          {tab === 'map' && (
            <div className="space-y-4">
              <InteractiveMap
                center={activePlan.coordinates}
                markers={mapMarkers}
                drawRoute
                heightClass="h-[460px]"
              />
              {activePlan.hiddenGems.length > 0 && (
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                  <h3 className="font-display font-bold text-base text-[#0B1F3A] mb-2">
                    Hidden Gems Nearby
                  </h3>
                  <ul className="text-sm text-[#475569] grid grid-cols-1 md:grid-cols-2 gap-2">
                    {activePlan.hiddenGems.map((g) => (
                      <li key={g}>· {g}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* TAB: Food */}
          {tab === 'food' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <h3 className="font-display font-bold text-lg text-[#0B1F3A] flex items-center gap-2">
                    <Utensils className="w-5 h-5 text-[#D97706]" /> Recommended Restaurants ({activePlan.dietaryPreference})
                  </h3>
                  {onOpenFoodGuide && (
                    <button
                      type="button"
                      onClick={onOpenFoodGuide}
                      className="px-3.5 py-2 rounded-lg bg-[#001B3D] hover:bg-[#002B50] text-[#00D6C9] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Utensils className="w-3.5 h-3.5" /> Explore Full Food &amp; Restaurants Guide
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activePlan.restaurants.map((r) => (
                    <div key={r.name} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-xs text-[#64748B]">
                        {r.cuisine} · {r.area} · {r.priceTier}
                      </div>
                      <div className="font-display font-bold text-base text-[#0B1F3A] mt-0.5">{r.name}</div>
                      <div className="text-xs text-[#334155] mt-1">
                        Signature dish: <strong>{r.signatureDish}</strong>
                      </div>
                      <div className="text-xs text-[#64748B] mt-2 flex justify-between">
                        <span>{r.dietaryTags.join(', ')}</span>
                        <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                          Est. {formatMoney(r.estimatedMealUsd, currency, rates)}/meal
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-6">
                <h3 className="font-display font-bold text-base text-[#0B1F3A] mb-2">
                  Must-Try Local Dishes
                </h3>
                <div className="text-sm text-[#475569]">{activePlan.localDishes.join('  ·  ')}</div>
              </div>
            </div>
          )}

          {/* TAB: Weather & Prep */}
          {tab === 'prep' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-6">
                <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                  <h3 className="font-display font-bold text-base text-[#0B1F3A] mb-3 flex items-center gap-2">
                    <CloudSun className="w-5 h-5 text-[#0284C7]" /> Weather Forecast & Timezone
                  </h3>
                  <div className="text-xs text-[#64748B] mb-2">Timezone: {activePlan.timezone}</div>
                  {activePlan.weather ? (
                    <div className="space-y-2">
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono font-bold text-2xl text-[#0B1F3A] tabular-nums">
                          {activePlan.weather.currentTempC}°C
                        </span>
                        <span className="text-sm text-[#475569]">{activePlan.weather.condition}</span>
                      </div>
                      <p className="text-xs text-[#334155]">{activePlan.weather.advice}</p>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                        {activePlan.weather.forecast.map((f) => (
                          <div key={f.date} className="p-2 rounded-lg bg-[#F0F7FF] border border-[#DBEAFE] text-xs">
                            <div className="font-mono text-[#64748B]">{f.date.slice(5)}</div>
                            <div className="font-semibold text-[#0B1F3A] tabular-nums">{f.maxTempC}°/{f.minTempC}°</div>
                            <div className="text-[#0284C7] tabular-nums">{f.precipProb}% rain</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B]">Live forecast currently unavailable.</p>
                  )}
                </div>

                <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3 text-sm">
                  <h3 className="font-display font-bold text-base text-[#0B1F3A] flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#0D9488]" /> Visa, Safety & Travel Tips
                  </h3>
                  <div className="text-xs text-[#334155]">
                    <strong>Visa Guidance:</strong> {activePlan.visaGuidance.summary}{' '}
                    <a href={activePlan.visaGuidance.officialUrl} target="_blank" rel="noreferrer" className="text-[#0D9488] font-semibold inline-flex items-center gap-1 hover:underline">
                      Verify on official site <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#0B1F3A] mb-1">Safety</div>
                    <ul className="text-xs text-[#475569] space-y-1">
                      {activePlan.safetyGuidance.map((s) => (
                        <li key={s}>· {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#0B1F3A] mb-1">Local Tips</div>
                    <ul className="text-xs text-[#475569] space-y-1">
                      {activePlan.travelTips.map((t) => (
                        <li key={t}>· {t}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
                <h3 className="font-display font-bold text-base text-[#0B1F3A] mb-3">
                  Personalized Packing Checklist
                </h3>
                <div className="divide-y divide-[#F1F5F9]">
                  {activePlan.packingChecklist.map((item) => (
                    <label key={item.id} className="py-2.5 flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={() => togglePackingItem(item.id)}
                        className="mt-1 accent-[#0D9488]"
                      />
                      <div className={item.checked ? 'opacity-55 line-through' : ''}>
                        <div className="text-sm font-medium text-[#0B1F3A]">{item.item}</div>
                        <div className="text-xs text-[#64748B]">
                          {item.category} · {item.reason}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: Agent Workflow Trace */}
          {tab === 'agents' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
              <div>
                <h3 className="font-display font-bold text-lg text-[#0B1F3A]">
                  Multi-Agent Orchestration Summary
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5 font-mono">
                  Thread ID: {activePlan.threadId}
                </p>
              </div>
              <div className="divide-y divide-[#E2E8F0]">
                {activePlan.agentTrace.map((step) => (
                  <div key={step.order} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-display font-semibold text-sm text-[#0B1F3A]">
                        0{step.order}. {step.agentName}
                      </div>
                      <div className="text-xs text-[#64748B]">{step.role}</div>
                      <div className="text-xs text-[#334155] mt-1">{step.summary}</div>
                    </div>
                    <div className="text-xs font-mono text-[#0D9488] shrink-0 tabular-nums">
                      {step.status} · {(step.durationMs / 1000).toFixed(1)}s
                    </div>
                  </div>
                ))}
              </div>
              {activePlan.citations.length > 0 && (
                <div className="pt-4 border-t border-[#E2E8F0] text-xs text-[#64748B]">
                  Web research citations:{' '}
                  {activePlan.citations.slice(0, 6).map((c, idx) => (
                    <span key={c.url}>
                      {idx > 0 && ' · '}
                      <a href={c.url} target="_blank" rel="noreferrer" className="text-[#0D9488] hover:underline">
                        {c.title || new URL(c.url).hostname}
                      </a>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
