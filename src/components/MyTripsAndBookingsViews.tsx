import { useState } from 'react';
import {
  Briefcase,
  Download,
  ExternalLink,
  Plus,
  Settings,
  Trash2,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { CURRENCIES, formatMoney } from '../lib/currency.ts';
import { LANGUAGES } from '../i18n/translations.ts';
import { downloadTripPdf } from '../lib/pdfExport.ts';
import type {
  BookingRecord,
  CurrencyCode,
  DietaryPreference,
  LanguageCode,
  SavedTripRecord,
  UserPreferencesData,
} from '../types/travel.ts';

export function MyTripsView({
  user,
  trips,
  currency,
  rates,
  onSignIn,
  onOpenTrip,
  onDeleteTrip,
  onPlanNew,
}: {
  user: FirebaseUser | null;
  trips: SavedTripRecord[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  onSignIn: () => void;
  onOpenTrip: (trip: SavedTripRecord) => void;
  onDeleteTrip: (id: number) => void;
  onPlanNew: () => void;
}) {
  const [compareIds, setCompareIds] = useState<number[]>([]);

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 2 ? [...prev, id] : [prev[1], id],
    );
  };

  const compared = trips.filter((t) => compareIds.includes(t.id));

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display font-bold text-3xl text-[#0B1F3A] tracking-tight">My Trips</h1>
          <p className="text-sm text-[#475569] mt-1">
            Manage your saved PostgreSQL itineraries, compare two travel plans, or export as PDF.
          </p>
        </div>
        <button
          type="button"
          onClick={onPlanNew}
          className="px-4 py-2 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Plan New Trip
        </button>
      </div>

      {!user ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center space-y-4">
          <p className="text-sm text-[#475569] max-w-md mx-auto">
            Sign in with Google to save, sync, and revisit your itineraries and AI conversation threads across sessions.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-2.5 rounded-lg bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      ) : trips.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center space-y-3">
          <Briefcase className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <p className="text-sm text-[#475569]">No saved trips yet. Generate an itinerary and click Save Trip.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {trips.map((trip) => (
              <div key={trip.id} className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col">
                <div className="flex justify-between items-start gap-2">
                  <div className="text-xs text-[#64748B] font-mono tabular-nums">
                    {trip.startDate} → {trip.endDate}
                  </div>
                  <label className="text-[11px] text-[#475569] inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={compareIds.includes(trip.id)}
                      onChange={() => toggleCompare(trip.id)}
                    />
                    Compare
                  </label>
                </div>
                <h2 className="font-display font-bold text-lg text-[#0B1F3A] mt-1">{trip.title}</h2>
                <div className="text-xs text-[#475569] mt-1">
                  {trip.origin} → {trip.destination} · {trip.travellers} traveller(s) · {trip.travelStyle}
                </div>
                <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex justify-between text-xs tabular-nums">
                  <span className="text-[#64748B]">Estimated total</span>
                  <span className="font-mono font-bold text-[#0B1F3A]">
                    {formatMoney(trip.estimatedTotalUsd, currency, rates)}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenTrip(trip)}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold cursor-pointer"
                  >
                    Open Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTripPdf(trip.plan, currency, rates)}
                    className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0B1F3A] cursor-pointer inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    aria-label="Delete trip"
                    onClick={() => onDeleteTrip(trip.id)}
                    className="p-2 rounded-lg border border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {compared.length === 2 && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-6">
              <h3 className="font-display font-bold text-lg text-[#0B1F3A] mb-4">Trip Comparison</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-left text-xs text-[#64748B]">
                      <th className="py-2 pr-4">Metric</th>
                      <th className="py-2 px-4">{compared[0].title}</th>
                      <th className="py-2 px-4">{compared[1].title}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
                    <tr>
                      <td className="py-2 pr-4 text-[#64748B]">Destination</td>
                      <td className="py-2 px-4 font-medium">{compared[0].destination}</td>
                      <td className="py-2 px-4 font-medium">{compared[1].destination}</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-4 text-[#64748B]">Dates</td>
                      <td className="py-2 px-4 font-mono text-xs">{compared[0].startDate} to {compared[0].endDate}</td>
                      <td className="py-2 px-4 font-mono text-xs">{compared[1].startDate} to {compared[1].endDate}</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-4 text-[#64748B]">Estimated Total</td>
                      <td className="py-2 px-4 font-mono font-bold">{formatMoney(compared[0].estimatedTotalUsd, currency, rates)}</td>
                      <td className="py-2 px-4 font-mono font-bold">{formatMoney(compared[1].estimatedTotalUsd, currency, rates)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-4 text-[#64748B]">Dietary / Style</td>
                      <td className="py-2 px-4">{compared[0].dietaryPreference} · {compared[0].travelStyle}</td>
                      <td className="py-2 px-4">{compared[1].dietaryPreference} · {compared[1].travelStyle}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function MyBookingsView({
  user,
  bookings,
  currency,
  rates,
  onSignIn,
  onAddBooking,
  onUpdateBookingStatus,
  onDeleteBooking,
}: {
  user: FirebaseUser | null;
  bookings: BookingRecord[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  onSignIn: () => void;
  onAddBooking: (payload: {
    category: 'flight' | 'hotel' | 'train' | 'bus';
    provider: string;
    referenceCode: string;
    title: string;
    travelDate: string;
    amountUsd: number;
    bookingUrl: string;
  }) => Promise<void>;
  onUpdateBookingStatus?: (
    id: number,
    status: 'Saved Reference (Unverified)' | 'Pending External Provider Confirmation' | 'Cancelled by User',
  ) => Promise<void>;
  onDeleteBooking: (id: number) => void;
}) {
  const [catFilter, setCatFilter] = useState<'all' | 'flight' | 'hotel' | 'train' | 'bus'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'pending' | 'cancelled'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [category, setCategory] = useState<'flight' | 'hotel' | 'train' | 'bus'>('flight');
  const [provider, setProvider] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [title, setTitle] = useState('');
  const [travelDate, setTravelDate] = useState(new Date().toISOString().slice(0, 10));
  const [amountUsd, setAmountUsd] = useState(0);
  const [bookingUrl, setBookingUrl] = useState('');

  const classifyStatus = (status: string): 'confirmed' | 'pending' | 'cancelled' => {
    const s = status.toLowerCase();
    if (s.includes('cancel')) return 'cancelled';
    if (s.includes('confirmed') && !s.includes('unverified') && !s.includes('pending')) return 'confirmed';
    return 'pending';
  };

  const filtered = bookings.filter((b) => {
    if (catFilter !== 'all' && b.category !== catFilter) return false;
    if (statusFilter !== 'all' && classifyStatus(b.status) !== statusFilter) return false;
    return true;
  });

  const submitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provider || !referenceCode || !title) return;
    await onAddBooking({ category, provider, referenceCode, title, travelDate, amountUsd, bookingUrl });
    setProvider('');
    setReferenceCode('');
    setTitle('');
    setAmountUsd(0);
    setBookingUrl('');
    setShowAdd(false);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display font-bold text-3xl text-[#0B1F3A] tracking-tight">My Bookings</h1>
          <p className="text-sm text-[#475569] mt-1">
            Store your flight, hotel, train, and bus booking references in one place. Bookings only move to Confirmed once verified by the actual provider.
          </p>
        </div>
        {user && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="px-4 py-2 rounded-lg bg-[#0D9488] text-white text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Reference
          </button>
        )}
      </div>

      {!user ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center space-y-4">
          <p className="text-sm text-[#475569]">Sign in with Google to save and organize your booking references.</p>
          <button type="button" onClick={onSignIn} className="px-6 py-2.5 rounded-lg bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer">
            Sign In with Google
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {showAdd && (
            <form onSubmit={submitAdd} className="bg-white border border-[#E2E8F0] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <select value={category} onChange={(e) => setCategory(e.target.value as 'flight' | 'hotel' | 'train' | 'bus')} className="border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm bg-white">
                <option value="flight">Flight</option>
                <option value="hotel">Hotel</option>
                <option value="train">Train</option>
                <option value="bus">Bus</option>
              </select>
              <input value={provider} onChange={(e) => setProvider(e.target.value)} required placeholder="Provider (e.g. IndiGo, Booking.com)" className="border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm" />
              <input value={referenceCode} onChange={(e) => setReferenceCode(e.target.value)} required placeholder="PNR / Reference Code" className="border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm font-mono" />
              <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Description (e.g. HYD → GOI)" className="border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm" />
              <input type="date" value={travelDate} onChange={(e) => setTravelDate(e.target.value)} className="border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm tabular-nums" />
              <input type="number" min={0} value={amountUsd} onChange={(e) => setAmountUsd(Number(e.target.value) || 0)} placeholder="Est. Amount USD" className="border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm font-mono" />
              <input value={bookingUrl} onChange={(e) => setBookingUrl(e.target.value)} placeholder="Official provider URL (optional)" className="border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm lg:col-span-2" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer">
                Save Booking Reference
              </button>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5 p-1 bg-[#E2E8F0]/60 rounded-lg w-fit overflow-x-auto">
              {(['all', 'flight', 'hotel', 'train', 'bus'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer whitespace-nowrap ${
                    catFilter === c ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-[#475569]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5 p-1 bg-[#F0F7FF] border border-[#BFDBFE] rounded-lg w-fit overflow-x-auto">
              {(['all', 'confirmed', 'pending', 'cancelled'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer whitespace-nowrap ${
                    statusFilter === st ? 'bg-[#0B1F3A] text-white shadow-sm' : 'text-[#1E3A8A]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center text-sm text-[#64748B]">
              {statusFilter === 'confirmed'
                ? 'No provider-confirmed bookings yet. TripMate AI never displays fake confirmations.'
                : 'No booking references match these filters yet. Save options from Flights, Hotels, Trains, or Buses, or add one manually above.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((b) => {
                const bucket = classifyStatus(b.status);
                const badgeClass =
                  bucket === 'confirmed'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : bucket === 'cancelled'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200';
                return (
                  <div key={b.id} className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] capitalize">
                        <span>{b.category} · {b.provider}</span>
                        <span>·</span>
                        <span>Ref / PNR: <span className="font-mono font-semibold text-[#0B1F3A]">{b.referenceCode}</span></span>
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold normal-case ${badgeClass}`}>
                          {b.status}
                        </span>
                      </div>
                      <div className="font-display font-bold text-base text-[#0B1F3A]">{b.title}</div>
                      <div className="text-xs text-[#475569] flex flex-wrap gap-x-4 gap-y-1">
                        <span>Travel Date: <span className="font-mono tabular-nums">{b.travelDate}</span></span>
                        <span>Booked / Saved: <span className="font-mono tabular-nums">{new Date(b.createdAt).toLocaleDateString()}</span></span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {b.amountUsd > 0 && (
                        <span className="font-mono font-bold text-base text-[#0B1F3A] tabular-nums mr-1">
                          {formatMoney(b.amountUsd, currency, rates)}
                        </span>
                      )}
                      {b.bookingUrl && (
                        <a href={b.bookingUrl} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0B1F3A] inline-flex items-center gap-1">
                          Provider <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {onUpdateBookingStatus && bucket !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => void onUpdateBookingStatus(b.id, 'Cancelled by User')}
                          className="px-3 py-1.5 rounded-lg border border-[#FECACA] text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                      <button type="button" onClick={() => onDeleteBooking(b.id)} aria-label="Delete booking" className="p-2 rounded-lg border border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PreferencesView({
  user,
  preferences,
  onSavePreferences,
  onSignIn,
}: {
  user: FirebaseUser | null;
  preferences: UserPreferencesData;
  onSavePreferences: (prefs: UserPreferencesData) => Promise<void>;
  onSignIn: () => void;
}) {
  const [draft, setDraft] = useState<UserPreferencesData>(preferences);
  const [saving, setSaving] = useState(false);

  const activityOptions = ['Sightseeing', 'Local Food', 'Culture', 'Beaches', 'Hiking & Nature', 'Museums', 'Shopping', 'Nightlife'];

  const toggleActivity = (act: string) => {
    setDraft((prev) => ({
      ...prev,
      preferredActivities: prev.preferredActivities.includes(act)
        ? prev.preferredActivities.filter((a) => a !== act)
        : [...prev.preferredActivities, act],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePreferences(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-6">
        <h1 className="font-display font-bold text-3xl text-[#0B1F3A] tracking-tight flex items-center gap-2.5">
          <Settings className="w-7 h-7 text-[#0D9488]" /> Travel Preferences
        </h1>
        <p className="text-sm text-[#475569] mt-1">
          Personalize language, currency, food preferences, and default trip settings.
        </p>
      </div>

      {!user && (
        <div className="mb-6 p-4 rounded-xl bg-[#F0F7FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3 text-sm text-[#1E3A8A]">
          <span>Preferences apply locally now. Sign in with Google to sync across devices in PostgreSQL.</span>
          <button type="button" onClick={onSignIn} className="px-4 py-1.5 rounded-md bg-[#0B1F3A] text-white text-xs font-semibold cursor-pointer">
            Sign In
          </button>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Preferred Language</span>
            <select value={draft.language} onChange={(e) => setDraft({ ...draft, language: e.target.value as LanguageCode })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label} ({l.nativeLabel})</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Preferred Currency</span>
            <select value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value as CurrencyCode })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>{c.code} — {c.name} ({c.symbol})</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Default Trip Budget (USD equiv.)</span>
            <input type="number" min={100} step={50} value={draft.defaultBudgetUsd} onChange={(e) => setDraft({ ...draft, defaultBudgetUsd: Number(e.target.value) || 1200 })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm font-mono tabular-nums" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Default Travellers</span>
            <input type="number" min={1} max={12} value={draft.defaultTravellers} onChange={(e) => setDraft({ ...draft, defaultTravellers: Number(e.target.value) || 2 })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Accommodation Type</span>
            <select value={draft.accommodationType} onChange={(e) => setDraft({ ...draft, accommodationType: e.target.value as UserPreferencesData['accommodationType'] })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
              <option>Budget</option>
              <option>Mid-range</option>
              <option>Boutique</option>
              <option>Luxury</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Food / Dietary Preference</span>
            <select value={draft.dietaryPreference} onChange={(e) => setDraft({ ...draft, dietaryPreference: e.target.value as DietaryPreference })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
              <option value="Any">Any</option>
              <option value="Vegetarian">Vegetarian</option>
              <option value="Vegan">Vegan</option>
              <option value="Non-vegetarian">Non-vegetarian</option>
              <option value="Jain">Jain</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="text-xs font-medium text-[#475569]">Travel Style</span>
            <select value={draft.travelStyle} onChange={(e) => setDraft({ ...draft, travelStyle: e.target.value as UserPreferencesData['travelStyle'] })} className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm bg-white">
              <option>Relaxed</option>
              <option>Balanced</option>
              <option>Fast-paced</option>
              <option>Luxury</option>
              <option>Backpacker</option>
            </select>
          </label>
        </div>

        <div>
          <span className="text-xs font-medium text-[#475569] block mb-2">Preferred Activities</span>
          <div className="flex flex-wrap gap-2">
            {activityOptions.map((act) => {
              const active = draft.preferredActivities.includes(act);
              return (
                <button
                  key={act}
                  type="button"
                  onClick={() => toggleActivity(act)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer border transition-colors ${
                    active
                      ? 'bg-[#0D9488] text-white border-[#0D9488]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {act}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>
    </div>
  );
}
