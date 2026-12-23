import { useEffect, useState } from 'react';
import {
  CloudSun,
  Compass,
  ExternalLink,
  Hotel,
  MapPin,
  Plane,
  ShieldCheck,
  Utensils,
  X,
} from 'lucide-react';
import { DESTINATIONS } from '../data/destinations.ts';
import { formatMoney } from '../lib/currency.ts';
import { GoogleDestinationMap } from './GoogleDestinationMap.tsx';
import type { CurrencyCode, DestinationItem, LanguageCode, WeatherData } from '../types/travel.ts';

const CATEGORIES = [
  'All',
  'Popular',
  'International',
  'Indian',
  'Adventure',
  'Beach',
  'Historical',
  'Nature',
] as const;

interface DestinationsViewProps {
  language?: LanguageCode;
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  initialSelected?: DestinationItem | null;
  onClearSelected?: () => void;
  onPlanDestination: (dest: DestinationItem) => void;
  onSearchFlightsTo: (destName: string) => void;
  onSearchHotelsIn: (destName: string) => void;
}

export function DestinationsView({
  language = 'en',
  currency,
  rates,
  initialSelected,
  onClearSelected,
  onPlanDestination,
  onSearchFlightsTo,
  onSearchHotelsIn,
}: DestinationsViewProps) {
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<DestinationItem | null>(initialSelected ?? null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  useEffect(() => {
    if (initialSelected) {
      setSelected(initialSelected);
    }
  }, [initialSelected]);

  useEffect(() => {
    if (!selected) {
      setWeather(null);
      return;
    }
    let cancelled = false;
    setWeatherLoading(true);
    fetch(`/api/weather?city=${encodeURIComponent(selected.name)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WeatherData | null) => {
        if (!cancelled) setWeather(data);
      })
      .catch(() => {
        if (!cancelled) setWeather(null);
      })
      .finally(() => {
        if (!cancelled) setWeatherLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const filtered = DESTINATIONS.filter((d) => {
    const matchesCat = filter === 'All' || d.categories.includes(filter);
    const matchesQuery =
      !query.trim() ||
      d.name.toLowerCase().includes(query.toLowerCase()) ||
      d.country.toLowerCase().includes(query.toLowerCase()) ||
      d.shortDescription.toLowerCase().includes(query.toLowerCase());
    return matchesCat && matchesQuery;
  });

  const closeModal = () => {
    setSelected(null);
    onClearSelected?.();
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display font-bold text-3xl text-[#0B1F3A] tracking-tight">
            Destination Explorer
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            Discover Indian and global destinations with live Open-Meteo weather, cuisine highlights, and official visa portals.
          </p>
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search city or country..."
          className="w-full md:w-72 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm focus:outline-2 focus:outline-[#0D9488]"
        />
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 mb-8 p-1 bg-[#E2E8F0]/60 rounded-lg w-fit">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              filter === cat
                ? 'bg-white text-[#0B1F3A] shadow-sm'
                : 'text-[#475569] hover:text-[#0B1F3A]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-white border border-[#E2E8F0] rounded-xl text-sm text-[#64748B]">
          No destinations match your search. Try clearing the filter or search term.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((dest) => (
            <article
              key={dest.id}
              onClick={() => setSelected(dest)}
              className="group rounded-xl overflow-hidden bg-white border border-[#E2E8F0] hover:shadow-md transition-all cursor-pointer flex flex-col"
            >
              <div className="aspect-[4/3] relative overflow-hidden bg-[#0B1F3A]">
                {dest.imageUrl ? (
                  <img
                    src={dest.imageUrl}
                    alt={`${dest.name}, ${dest.country}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div
                    className={`w-full h-full bg-gradient-to-br ${dest.accentGradient} p-6 flex flex-col justify-end text-white`}
                  >
                    <Compass className="w-7 h-7 text-[#5EEAD4] mb-2" />
                    <div className="text-xs text-white/75">{dest.region} · {dest.timezone}</div>
                    <div className="font-display font-bold text-2xl mt-0.5">{dest.name}</div>
                  </div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="text-xs text-[#64748B]">
                  {dest.country} <span aria-hidden="true">·</span> {dest.categories.slice(0, 3).join(' / ')}
                </div>
                <h2 className="font-display font-bold text-xl text-[#0B1F3A] mt-1">{dest.name}</h2>
                <p className="text-sm text-[#475569] mt-1.5 flex-1">{dest.shortDescription}</p>
                <div className="mt-4 pt-3 border-t border-[#F1F5F9] text-xs text-[#475569] space-y-1">
                  <div className="flex justify-between">
                    <span>Best time</span>
                    <span className="font-medium text-[#0B1F3A]">{dest.bestTimeToVisit}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Est. daily budget</span>
                    <span className="font-mono font-semibold text-[#0D9488] tabular-nums">
                      {formatMoney(dest.estimatedDailyBudgetUsd, currency, rates)}/day
                    </span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-[#0B1F3A]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E2E8F0]">
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <div className="text-xs text-[#64748B]">
                  {selected.country} · {selected.timezone} · Best: {selected.bestTimeToVisit}
                </div>
                <h2 className="font-display font-bold text-2xl text-[#0B1F3A]">{selected.name}</h2>
              </div>
              <button
                type="button"
                aria-label="Close destination details"
                onClick={closeModal}
                className="p-2 rounded-lg hover:bg-[#F1F5F9] text-[#475569] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {selected.imageUrl && (
                <div className="aspect-[16/7] w-full rounded-xl overflow-hidden bg-[#0B1F3A] border border-[#E2E8F0]">
                  <img
                    src={selected.imageUrl}
                    alt={`${selected.name}, ${selected.country}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <p className="text-sm text-[#334155] leading-relaxed">{selected.longDescription}</p>

              {/* Quick Actions */}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    closeModal();
                    onPlanDestination(selected);
                  }}
                  className="px-5 py-2.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold cursor-pointer inline-flex items-center gap-2"
                >
                  <Compass className="w-4 h-4" /> Plan Trip to {selected.name}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeModal();
                    onSearchFlightsTo(selected.name);
                  }}
                  className="px-4 py-2.5 rounded-lg bg-[#0B1F3A] hover:bg-[#0F2A4D] text-white text-sm font-semibold cursor-pointer inline-flex items-center gap-2"
                >
                  <Plane className="w-4 h-4" /> Explore Flights
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeModal();
                    onSearchHotelsIn(selected.name);
                  }}
                  className="px-4 py-2.5 rounded-lg border border-[#CBD5E1] text-[#0B1F3A] hover:bg-[#F8FAFC] text-sm font-semibold cursor-pointer inline-flex items-center gap-2"
                >
                  <Hotel className="w-4 h-4" /> Explore Hotels
                </button>
              </div>

              {/* Live Weather */}
              <div className="p-4 rounded-xl bg-[#F0F7FF] border border-[#BFDBFE]">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1F3A] mb-2">
                  <CloudSun className="w-4 h-4 text-[#0284C7]" />
                  Live Weather Outlook
                </div>
                {weatherLoading ? (
                  <p className="text-xs text-[#475569]">Loading live forecast from Open-Meteo...</p>
                ) : weather ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-baseline gap-4">
                      <span className="font-mono font-bold text-2xl text-[#0B1F3A] tabular-nums">
                        {weather.currentTempC}°C
                      </span>
                      <span className="text-sm text-[#334155]">
                        {weather.condition} · Wind {weather.windSpeedKmh} km/h
                      </span>
                      <span className="text-xs text-[#64748B]">Source: {weather.source}</span>
                    </div>
                    <p className="text-xs text-[#334155]">{weather.advice}</p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                      {weather.forecast.map((f) => (
                        <div key={f.date} className="bg-white rounded-lg p-2.5 border border-[#DBEAFE] text-xs">
                          <div className="font-mono text-[#64748B]">{f.date.slice(5)}</div>
                          <div className="font-semibold text-[#0B1F3A] mt-0.5 tabular-nums">
                            {f.maxTempC}° / {f.minTempC}°
                          </div>
                          <div className="text-[#475569] truncate">{f.condition}</div>
                          <div className="text-[#0284C7] tabular-nums">Rain: {f.precipProb}%</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#475569]">Live weather is temporarily unavailable.</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-display font-bold text-sm text-[#0B1F3A] mb-2 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#0D9488]" /> Popular Attractions
                  </h3>
                  <ul className="space-y-1.5 text-sm text-[#334155]">
                    {selected.attractions.map((a) => (
                      <li key={a}>· {a}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-[#0B1F3A] mb-2 flex items-center gap-1.5">
                    <Utensils className="w-4 h-4 text-[#D97706]" /> Famous Local Foods
                  </h3>
                  <ul className="space-y-1.5 text-sm text-[#334155]">
                    {selected.localFoods.map((f) => (
                      <li key={f}>· {f}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <GoogleDestinationMap
                id={selected.id}
                name={selected.name}
                country={selected.country}
                subtitle={`${selected.country} · Est. ${formatMoney(selected.estimatedDailyBudgetUsd, currency, rates)}/day`}
                latitude={selected.latitude}
                longitude={selected.longitude}
                language={language}
                heightClass="h-[300px]"
              />

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] space-y-2">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-[#0B1F3A]">Safety:</strong> {selected.safetyNote}
                  </div>
                </div>
                <div>
                  <strong className="text-[#0B1F3A]">General Visa Guidance:</strong> {selected.visaNote}{' '}
                  <a
                    href={selected.visaOfficialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#0D9488] font-semibold inline-flex items-center gap-1 hover:underline"
                  >
                    Official portal <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
