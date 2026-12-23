import { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Bus,
  ExternalLink,
  Hotel,
  Loader2,
  Plane,
  Search,
  Train,
} from 'lucide-react';
import { formatMoney } from '../lib/currency.ts';
import { InteractiveMap } from './InteractiveMap.tsx';
import type {
  BusResult,
  CurrencyCode,
  FlightResult,
  HotelResult,
  SharedTripContext,
  SourceCitation,
  TrainResult,
} from '../types/travel.ts';

interface SaveRefHandler {
  onSaveBookingRef: (payload: {
    category: 'flight' | 'hotel' | 'train' | 'bus';
    provider: string;
    title: string;
    travelDate: string;
    amountUsd: number;
    bookingUrl: string;
    details: Record<string, string | number | undefined>;
  }) => void;
}

export function FlightsView({
  currency,
  rates,
  tripContext,
  onUpdateTripContext,
  onSaveBookingRef,
}: {
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  tripContext: SharedTripContext;
  onUpdateTripContext: (patch: Partial<SharedTripContext>) => void;
} & SaveRefHandler) {
  const from = tripContext.origin;
  const to = tripContext.destination;
  const departureDate = tripContext.startDate;
  const returnDate = tripContext.endDate;
  const passengers = tripContext.travellers;
  const setFrom = (val: string) => onUpdateTripContext({ origin: val });
  const setTo = (val: string) => onUpdateTripContext({ destination: val });
  const setDepartureDate = (val: string) => onUpdateTripContext({ startDate: val });
  const setReturnDate = (val: string) => onUpdateTripContext({ endDate: val });
  const setPassengers = (val: number) => onUpdateTripContext({ travellers: val });
  const [travelClass, setTravelClass] = useState('Economy');

  const [results, setResults] = useState<FlightResult[]>([]);
  const [note, setNote] = useState('');
  const [citations, setCitations] = useState<SourceCitation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [sortBy, setSortBy] = useState<'price' | 'duration' | 'departure'>('price');
  const [nonStopOnly, setNonStopOnly] = useState(false);
  const [airlineFilter, setAirlineFilter] = useState('All');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/search-flights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to, departureDate, returnDate, passengers, travelClass }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Flight search failed.');
      setResults(data.flights ?? []);
      setNote(data.providerNote ?? '');
      setCitations(data.citations ?? []);
      setAirlineFilter('All');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search flights.');
    } finally {
      setLoading(false);
    }
  };

  const airlines = useMemo(
    () => ['All', ...Array.from(new Set(results.map((r) => r.airline)))],
    [results],
  );

  const visible = useMemo(() => {
    const filtered = results.filter((f) => {
      if (nonStopOnly && f.stops > 0) return false;
      if (airlineFilter !== 'All' && f.airline !== airlineFilter) return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'price') return a.estimatedPriceUsd - b.estimatedPriceUsd;
      if (sortBy === 'duration') return a.durationMinutes - b.durationMinutes;
      return a.departureTime.localeCompare(b.departureTime);
    });
  }, [results, nonStopOnly, airlineFilter, sortBy]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-6">
        <h1 className="font-display font-bold text-3xl text-[#0B1F3A] tracking-tight flex items-center gap-2.5">
          <Plane className="w-7 h-7 text-[#0D9488]" /> Flight Search
        </h1>
        <p className="text-sm text-[#475569] mt-1">
          Compare corridors, stops, durations, and indicative fares. Verify live availability on official booking sites.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="bg-white border border-[#E2E8F0] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end mb-6"
      >
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">From</span>
          <input value={from} onChange={(e) => setFrom(e.target.value)} required className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">To</span>
          <input value={to} onChange={(e) => setTo(e.target.value)} required className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Departure</span>
          <input type="date" value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm tabular-nums" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Return</span>
          <input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm tabular-nums" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Passengers</span>
          <input type="number" min={1} max={12} value={passengers} onChange={(e) => setPassengers(Number(e.target.value) || 1)} className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm tabular-nums" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Class</span>
          <select value={travelClass} onChange={(e) => setTravelClass(e.target.value)} className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm bg-white">
            <option>Economy</option>
            <option>Premium Economy</option>
            <option>Business</option>
          </select>
        </label>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 px-4 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Search
        </button>
      </form>

      {error && (
        <div className="mb-5 p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {note && (
        <div className="mb-5 p-3.5 rounded-lg bg-[#F0F7FF] border border-[#BFDBFE] text-xs text-[#1E3A8A]">
          {note}
        </div>
      )}

      {results.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'price' | 'duration' | 'departure')} className="border border-[#CBD5E1] rounded-md px-3 py-1.5 bg-white">
              <option value="price">Sort: Lowest Estimate</option>
              <option value="duration">Sort: Shortest Duration</option>
              <option value="departure">Sort: Departure Time</option>
            </select>
            <select value={airlineFilter} onChange={(e) => setAirlineFilter(e.target.value)} className="border border-[#CBD5E1] rounded-md px-3 py-1.5 bg-white">
              {airlines.map((a) => (
                <option key={a} value={a}>Airline: {a}</option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-[#334155] cursor-pointer">
              <input type="checkbox" checked={nonStopOnly} onChange={(e) => setNonStopOnly(e.target.checked)} />
              Non-stop only
            </label>
          </div>
          <div className="text-xs text-[#64748B] tabular-nums">{visible.length} options shown</div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-white border border-[#E2E8F0] animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="p-12 text-center bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#64748B]">
          Enter your origin, destination, and date to research flight corridors and indicative fares.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((f) => (
            <div key={f.id} className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1">
                <div className="min-w-[160px]">
                  <div className="font-display font-bold text-base text-[#0B1F3A]">{f.airline}</div>
                  <div className="text-xs text-[#64748B] font-mono">
                    {f.flightNumber} · {f.travelClass}
                  </div>
                </div>
                <div className="flex items-center gap-4 tabular-nums">
                  <div>
                    <div className="font-mono font-bold text-lg text-[#0B1F3A]">{f.departureTime}</div>
                    <div className="text-xs text-[#64748B]">{f.from}</div>
                  </div>
                  <div className="text-center min-w-[90px]">
                    <div className="text-xs text-[#475569]">{f.duration}</div>
                    <div className="h-px bg-[#CBD5E1] my-1" />
                    <div className="text-[11px] text-[#0D9488] font-medium">
                      {f.stops === 0 ? 'Non-stop' : `${f.stops} stop`}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono font-bold text-lg text-[#0B1F3A]">{f.arrivalTime}</div>
                    <div className="text-xs text-[#64748B]">{f.to}</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#F1F5F9]">
                <div className="text-left lg:text-right">
                  <div className="font-mono font-bold text-xl text-[#0B1F3A] tabular-nums">
                    {formatMoney(f.estimatedPriceUsd * passengers, currency, rates)}
                  </div>
                  <div className="text-[11px] text-[#64748B]">{f.dataLabel}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSaveBookingRef({
                        category: 'flight',
                        provider: f.airline,
                        title: `${f.from} to ${f.to} (${f.flightNumber})`,
                        travelDate: departureDate,
                        amountUsd: f.estimatedPriceUsd * passengers,
                        bookingUrl: f.bookingUrl,
                        details: { departureTime: f.departureTime, arrivalTime: f.arrivalTime, duration: f.duration, passengers },
                      })
                    }
                    className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" /> Save Ref
                  </button>
                  <a
                    href={f.bookingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#0F2A4D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    Book Flight <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {citations.length > 0 && (
        <div className="mt-6 text-xs text-[#64748B]">
          Sources:{' '}
          {citations.slice(0, 5).map((c, idx) => (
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
  );
}

export function HotelsView({
  currency,
  rates,
  tripContext,
  onUpdateTripContext,
  onSaveBookingRef,
}: {
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  tripContext: SharedTripContext;
  onUpdateTripContext: (patch: Partial<SharedTripContext>) => void;
} & SaveRefHandler) {
  const destination = tripContext.destination;
  const checkIn = tripContext.startDate;
  const checkOut = tripContext.endDate;
  const guests = tripContext.travellers;
  const rooms = tripContext.rooms;
  const setDestination = (val: string) => onUpdateTripContext({ destination: val });
  const setCheckIn = (val: string) => onUpdateTripContext({ startDate: val });
  const setCheckOut = (val: string) => onUpdateTripContext({ endDate: val });
  const setGuests = (val: number) => onUpdateTripContext({ travellers: val });
  const setRooms = (val: number) => onUpdateTripContext({ rooms: val });
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [maxPriceUsd, setMaxPriceUsd] = useState(500);
  const [minRating, setMinRating] = useState(0);

  const [hotels, setHotels] = useState<HotelResult[]>([]);
  const [center, setCenter] = useState({ latitude: 15.2993, longitude: 74.124 });
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/search-hotels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination, checkIn, checkOut, guests, rooms, category: categoryFilter }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Hotel search failed.');
      setHotels(data.hotels ?? []);
      if (data.center) setCenter(data.center);
      setNote(data.providerNote ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search hotels.');
    } finally {
      setLoading(false);
    }
  };

  const visible = hotels.filter((h) => {
    if (categoryFilter !== 'All' && h.category !== categoryFilter) return false;
    if (h.pricePerNightUsd > maxPriceUsd) return false;
    if (minRating > 0 && (h.rating ?? 0) < minRating) return false;
    return true;
  });

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-6">
        <h1 className="font-display font-bold text-3xl text-[#0B1F3A] tracking-tight flex items-center gap-2.5">
          <Hotel className="w-7 h-7 text-[#0D9488]" /> Hotel Search & Map
        </h1>
        <p className="text-sm text-[#475569] mt-1">
          Discover grounded hotel options across neighborhoods with interactive map pins and estimated nightly rates.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="bg-white border border-[#E2E8F0] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end mb-6"
      >
        <label className="block lg:col-span-2">
          <span className="text-xs font-medium text-[#475569]">Destination / City</span>
          <input value={destination} onChange={(e) => setDestination(e.target.value)} required className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Check-in</span>
          <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm tabular-nums" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Check-out</span>
          <input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm tabular-nums" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Guests / Rooms</span>
          <div className="flex gap-1.5 mt-1">
            <input type="number" min={1} max={12} value={guests} onChange={(e) => setGuests(Number(e.target.value) || 2)} className="w-1/2 border border-[#CBD5E1] rounded-lg px-2 py-2 text-sm tabular-nums" />
            <input type="number" min={1} max={6} value={rooms} onChange={(e) => setRooms(Number(e.target.value) || 1)} className="w-1/2 border border-[#CBD5E1] rounded-lg px-2 py-2 text-sm tabular-nums" />
          </div>
        </label>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 px-4 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Search
        </button>
      </form>

      {error && (
        <div className="mb-5 p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">
          {error}
        </div>
      )}
      {note && (
        <div className="mb-5 p-3.5 rounded-lg bg-[#F0F7FF] border border-[#BFDBFE] text-xs text-[#1E3A8A]">
          {note}
        </div>
      )}

      {hotels.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-4 mb-5 text-xs">
            <div className="flex gap-1 p-1 bg-[#E2E8F0]/60 rounded-lg">
              {['All', 'Budget', 'Mid-range', 'Boutique', 'Luxury'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer ${
                    categoryFilter === cat ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-[#475569]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-[#334155]">
              Max/night: <span className="font-mono font-semibold">{formatMoney(maxPriceUsd, currency, rates)}</span>
              <input type="range" min={30} max={800} step={10} value={maxPriceUsd} onChange={(e) => setMaxPriceUsd(Number(e.target.value))} />
            </label>
            <select value={minRating} onChange={(e) => setMinRating(Number(e.target.value))} className="border border-[#CBD5E1] rounded-md px-2.5 py-1.5 bg-white">
              <option value={0}>Any rating</option>
              <option value={3.5}>3.5+ rating</option>
              <option value={4}>4.0+ rating</option>
              <option value={4.5}>4.5+ rating</option>
            </select>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
              {visible.map((h) => {
                const fallbackImg =
                  h.category === 'Budget'
                    ? '/src/assets/images/hotel_budget_modern_1797948059742.jpg'
                    : h.category === 'Boutique'
                      ? '/src/assets/images/hotel_boutique_courtyard_1797948059577.jpg'
                      : h.category === 'Luxury'
                        ? '/src/assets/images/hotel_luxury_resort_1797946360189.jpg'
                        : '/src/assets/images/hotel_midrange_suite_1797948057416.jpg';
                return (
                  <div key={h.id} className="group bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-shadow">
                    <div className="aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-[#0B1F3A] to-[#0D9488] relative">
                      <img
                        src={h.imageUrl || fallbackImg}
                        alt={`${h.name} — ${h.category} stay in ${h.city}`}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="p-5 flex flex-col flex-1">
                      <div className="text-xs text-[#64748B]">
                        {h.category} · {h.area}
                        {h.rating ? ` · ${h.rating}/5` : ''}
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#0B1F3A] mt-1">{h.name}</h3>
                      <p className="text-xs text-[#475569] mt-1 line-clamp-2 flex-1">{h.description}</p>
                      <div className="text-xs text-[#64748B] mt-3">
                        {h.amenities.slice(0, 4).join(' · ')}
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-1">
                        {h.distanceFromCenterKm !== null ? `${h.distanceFromCenterKm} km from center · ` : ''}
                        Provider: {h.bookingProvider}
                      </div>
                      <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-bold text-lg text-[#0B1F3A] tabular-nums">
                            {formatMoney(h.pricePerNightUsd, currency, rates)}
                          </div>
                          <div className="text-[10px] text-[#64748B]">Est. / night</div>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onSaveBookingRef({
                                category: 'hotel',
                                provider: h.bookingProvider,
                                title: `${h.name}, ${h.city}`,
                                travelDate: checkIn,
                                amountUsd: h.pricePerNightUsd * rooms,
                                bookingUrl: h.bookingUrl,
                                details: { checkIn, checkOut, guests, rooms, area: h.area },
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] cursor-pointer"
                          >
                            Save
                          </button>
                          <a
                            href={h.bookingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            Book <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="xl:col-span-5 xl:sticky xl:top-20">
              <InteractiveMap
                center={center}
                markers={visible.map((h) => ({
                  id: h.id,
                  label: h.name,
                  subtitle: `${h.category} · ${formatMoney(h.pricePerNightUsd, currency, rates)}/night est.`,
                  type: 'hotel',
                  latitude: h.latitude,
                  longitude: h.longitude,
                }))}
                heightClass="h-[460px]"
              />
            </div>
          </div>
        </>
      )}

      {!loading && hotels.length === 0 && (
        <div className="p-12 text-center bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#64748B]">
          Search any destination to view hotel properties, filters, and live map pins.
        </div>
      )}
    </div>
  );
}

export function TrainsView({
  currency,
  rates,
  tripContext,
  onUpdateTripContext,
  onSaveBookingRef,
}: {
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  tripContext: SharedTripContext;
  onUpdateTripContext: (patch: Partial<SharedTripContext>) => void;
} & SaveRefHandler) {
  const fromStation = tripContext.origin;
  const toStation = tripContext.destination;
  const date = tripContext.startDate;
  const passengers = tripContext.travellers;
  const setFromStation = (val: string) => onUpdateTripContext({ origin: val });
  const setToStation = (val: string) => onUpdateTripContext({ destination: val });
  const setDate = (val: string) => onUpdateTripContext({ startDate: val });
  const setPassengers = (val: number) => onUpdateTripContext({ travellers: val });
  const [results, setResults] = useState<TrainResult[]>([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/search-trains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromStation, toStation, date, passengers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Train search failed.');
      setResults(data.trains ?? []);
      setNote(data.providerNote ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search trains.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-6">
        <h1 className="font-display font-bold text-3xl text-[#0B1F3A] tracking-tight flex items-center gap-2.5">
          <Train className="w-7 h-7 text-[#0D9488]" /> Train Search
        </h1>
        <p className="text-sm text-[#475569] mt-1">
          Find passenger rail routes, travel classes, indicative fares, and official booking portals.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="bg-white border border-[#E2E8F0] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end mb-6"
      >
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Source Station</span>
          <input value={fromStation} onChange={(e) => setFromStation(e.target.value)} required className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Destination Station</span>
          <input value={toStation} onChange={(e) => setToStation(e.target.value)} required className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Journey Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm tabular-nums" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Passengers</span>
          <input type="number" min={1} max={12} value={passengers} onChange={(e) => setPassengers(Number(e.target.value) || 1)} className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm tabular-nums" />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 px-4 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Search Trains
        </button>
      </form>

      {error && <div className="mb-5 p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">{error}</div>}
      {note && <div className="mb-5 p-3.5 rounded-lg bg-[#F0F7FF] border border-[#BFDBFE] text-xs text-[#1E3A8A]">{note}</div>}

      {results.length === 0 && !loading ? (
        <div className="p-12 text-center bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#64748B]">
          Enter source and destination stations to research train connections.
        </div>
      ) : (
        <div className="space-y-3">
          {results.map((t) => (
            <div key={t.id} className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="font-display font-bold text-base text-[#0B1F3A]">
                  {t.trainName} <span className="font-mono text-xs text-[#64748B] font-normal">#{t.trainNumber}</span>
                </div>
                <div className="text-xs text-[#475569] mt-1 tabular-nums">
                  {t.fromStation} ({t.departureTime}) → {t.toStation} ({t.arrivalTime}) · {t.duration}
                </div>
                <div className="text-xs text-[#64748B] mt-1">
                  Classes: {t.classes.join(' · ')}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="text-right">
                  <div className="font-mono font-bold text-xl text-[#0B1F3A] tabular-nums">
                    {formatMoney(t.estimatedFareUsd * passengers, currency, rates)}
                  </div>
                  <div className="text-[11px] text-[#64748B]">Est. total ({passengers} pax)</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveBookingRef({
                      category: 'train',
                      provider: t.sourceName,
                      title: `${t.trainName} (${t.trainNumber})`,
                      travelDate: date,
                      amountUsd: t.estimatedFareUsd * passengers,
                      bookingUrl: t.bookingUrl,
                      details: { from: t.fromStation, to: t.toStation, departure: t.departureTime, classes: t.classes.join(', ') },
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Save Ref
                </button>
                <a
                  href={t.bookingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  Official Portal <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function BusesView({
  currency,
  rates,
  tripContext,
  onUpdateTripContext,
  onSaveBookingRef,
}: {
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  tripContext: SharedTripContext;
  onUpdateTripContext: (patch: Partial<SharedTripContext>) => void;
} & SaveRefHandler) {
  const fromCity = tripContext.origin;
  const toCity = tripContext.destination;
  const date = tripContext.startDate;
  const passengers = tripContext.travellers;
  const setFromCity = (val: string) => onUpdateTripContext({ origin: val });
  const setToCity = (val: string) => onUpdateTripContext({ destination: val });
  const setDate = (val: string) => onUpdateTripContext({ startDate: val });
  const setPassengers = (val: number) => onUpdateTripContext({ travellers: val });
  const [typeFilter, setTypeFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'price' | 'departure'>('price');

  const [results, setResults] = useState<BusResult[]>([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/search-buses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromCity, toCity, date, passengers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bus search failed.');
      setResults(data.buses ?? []);
      setNote(data.providerNote ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search buses.');
    } finally {
      setLoading(false);
    }
  };

  const visible = useMemo(() => {
    const filtered = results.filter((b) =>
      typeFilter === 'All' ? true : b.busType.toLowerCase().includes(typeFilter.toLowerCase()),
    );
    return [...filtered].sort((a, b) =>
      sortBy === 'price'
        ? a.estimatedFareUsd - b.estimatedFareUsd
        : a.departureTime.localeCompare(b.departureTime),
    );
  }, [results, typeFilter, sortBy]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-6">
        <h1 className="font-display font-bold text-3xl text-[#0B1F3A] tracking-tight flex items-center gap-2.5">
          <Bus className="w-7 h-7 text-[#0D9488]" /> Bus Search
        </h1>
        <p className="text-sm text-[#475569] mt-1">
          Compare intercity bus operators, AC sleeper coaches, departure windows, and indicative fares.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="bg-white border border-[#E2E8F0] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end mb-6"
      >
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">From City</span>
          <input value={fromCity} onChange={(e) => setFromCity(e.target.value)} required className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">To City</span>
          <input value={toCity} onChange={(e) => setToCity(e.target.value)} required className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Journey Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm tabular-nums" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[#475569]">Passengers</span>
          <input type="number" min={1} max={12} value={passengers} onChange={(e) => setPassengers(Number(e.target.value) || 1)} className="mt-1 w-full border border-[#CBD5E1] rounded-lg px-3 py-2 text-sm tabular-nums" />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 px-4 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Search Buses
        </button>
      </form>

      {error && <div className="mb-5 p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]">{error}</div>}
      {note && <div className="mb-5 p-3.5 rounded-lg bg-[#F0F7FF] border border-[#BFDBFE] text-xs text-[#1E3A8A]">{note}</div>}

      {results.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-4 text-xs">
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'price' | 'departure')} className="border border-[#CBD5E1] rounded-md px-3 py-1.5 bg-white">
            <option value="price">Sort: Lowest Fare</option>
            <option value="departure">Sort: Departure Time</option>
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="border border-[#CBD5E1] rounded-md px-3 py-1.5 bg-white">
            <option value="All">All Bus Types</option>
            <option value="Sleeper">Sleeper</option>
            <option value="AC">AC</option>
            <option value="Volvo">Volvo / Multi-Axle</option>
          </select>
        </div>
      )}

      {visible.length === 0 && !loading ? (
        <div className="p-12 text-center bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#64748B]">
          Enter cities and journey date to research intercity bus operators.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((b) => (
            <div key={b.id} className="bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="font-display font-bold text-base text-[#0B1F3A]">{b.operator}</div>
                <div className="text-xs text-[#475569] mt-0.5">{b.busType}</div>
                <div className="text-xs text-[#64748B] mt-1 tabular-nums">
                  {b.fromCity} ({b.departureTime}) → {b.toCity} ({b.arrivalTime}) · {b.duration} · {b.availableSeatsNote}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="text-right">
                  <div className="font-mono font-bold text-xl text-[#0B1F3A] tabular-nums">
                    {formatMoney(b.estimatedFareUsd * passengers, currency, rates)}
                  </div>
                  <div className="text-[11px] text-[#64748B]">Est. fare</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveBookingRef({
                      category: 'bus',
                      provider: b.operator,
                      title: `${b.operator} (${b.fromCity} → ${b.toCity})`,
                      travelDate: date,
                      amountUsd: b.estimatedFareUsd * passengers,
                      bookingUrl: b.bookingUrl,
                      details: { busType: b.busType, departure: b.departureTime, duration: b.duration },
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0B1F3A] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Save Ref
                </button>
                <a
                  href={b.bookingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  Book Link <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
