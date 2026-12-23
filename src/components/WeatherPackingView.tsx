import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  CloudSun,
  Compass,
  Droplets,
  Luggage,
  MessageSquare,
  RefreshCw,
  Search,
  Snowflake,
  Sun,
  Thermometer,
  Umbrella,
  Wind,
} from 'lucide-react';
import type { SharedTripContext, WeatherData } from '../types/travel.ts';

interface WeatherPackingViewProps {
  tripContext: SharedTripContext;
  onAskAiPacking: (prompt: string) => void;
}

interface PackingSuggestion {
  id: string;
  category: 'Clothing' | 'Weather Gear' | 'Health & Sun' | 'Essentials';
  label: string;
  reason: string;
  tag: 'Rainy' | 'Sunny' | 'Cold' | 'General';
}

function buildPackingList(weather: WeatherData | null): PackingSuggestion[] {
  const temps = weather
    ? [weather.currentTempC, ...weather.forecast.map((f) => f.maxTempC)]
    : [];
  const minTemps = weather
    ? [weather.currentTempC, ...weather.forecast.map((f) => f.minTempC)]
    : [];
  const maxTemp = temps.length > 0 ? Math.max(...temps) : 24;
  const minTemp = minTemps.length > 0 ? Math.min(...minTemps) : 16;
  const maxRain = weather
    ? Math.max(0, ...weather.forecast.map((f) => f.precipProb))
    : 0;

  const isRainy = maxRain >= 35;
  const isHot = maxTemp >= 29;
  const isCold = minTemp <= 13;

  const items: PackingSuggestion[] = [
    {
      id: 'gen-docs',
      category: 'Essentials',
      label: 'Government ID, tickets & digital copies',
      reason: 'Required for hotel check-in, flights, trains, and verification',
      tag: 'General',
    },
    {
      id: 'gen-power',
      category: 'Essentials',
      label: 'Universal adapter & power bank',
      reason: 'Keep maps, boarding passes, and phone charged all day',
      tag: 'General',
    },
    {
      id: 'gen-shoes',
      category: 'Clothing',
      label: 'Broken-in comfortable walking shoes',
      reason: 'Essential for sightseeing days and transit transfers',
      tag: 'General',
    },
    {
      id: 'gen-meds',
      category: 'Health & Sun',
      label: 'Personal medications & mini first-aid pouch',
      reason: 'Bandages, pain relief, motion-sickness tablets, and sanitizer',
      tag: 'General',
    },
    {
      id: 'gen-bottle',
      category: 'Essentials',
      label: 'Reusable water bottle',
      reason: 'Stay hydrated during day excursions',
      tag: 'General',
    },
  ];

  if (isRainy) {
    items.push(
      {
        id: 'rain-umbrella',
        category: 'Weather Gear',
        label: 'Compact windproof umbrella & light rain poncho',
        reason: `Rain probability reaches ${maxRain}% in the forecast`,
        tag: 'Rainy',
      },
      {
        id: 'rain-shoes',
        category: 'Weather Gear',
        label: 'Waterproof footwear or quick-dry sandals',
        reason: 'Protects against wet streets and sudden showers',
        tag: 'Rainy',
      },
      {
        id: 'rain-pouch',
        category: 'Weather Gear',
        label: 'Waterproof zip pouches for phone & passport',
        reason: 'Prevents moisture damage inside your daypack',
        tag: 'Rainy',
      },
      {
        id: 'rain-layers',
        category: 'Clothing',
        label: 'Quick-dry trousers and spare socks',
        reason: 'Dries rapidly between humid or rainy outings',
        tag: 'Rainy',
      },
    );
  }

  if (isHot) {
    items.push(
      {
        id: 'hot-cotton',
        category: 'Clothing',
        label: 'Breathable cotton / linen outfits & wide-brim hat',
        reason: `Peak daytime temperatures reach around ${maxTemp}°C`,
        tag: 'Sunny',
      },
      {
        id: 'hot-sunscreen',
        category: 'Health & Sun',
        label: 'SPF 50+ sunscreen, lip balm & UV sunglasses',
        reason: 'Strong daytime sun exposure during outdoor sightseeing',
        tag: 'Sunny',
      },
      {
        id: 'hot-ors',
        category: 'Health & Sun',
        label: 'Electrolyte sachets (ORS) & cooling wipes',
        reason: 'Prevents dehydration in warm conditions',
        tag: 'Sunny',
      },
    );
  }

  if (isCold) {
    items.push(
      {
        id: 'cold-thermals',
        category: 'Clothing',
        label: 'Thermal base layers & warm mid-layer fleece',
        reason: `Overnight / morning lows drop near ${minTemp}°C`,
        tag: 'Cold',
      },
      {
        id: 'cold-jacket',
        category: 'Weather Gear',
        label: 'Insulated windproof jacket, scarf & gloves',
        reason: 'Blocks chilly winds during early morning or evening travel',
        tag: 'Cold',
      },
      {
        id: 'cold-moist',
        category: 'Health & Sun',
        label: 'Moisturizer, lip balm & warm wool socks',
        reason: 'Dry, cool air can chap skin quickly',
        tag: 'Cold',
      },
    );
  }

  if (!isRainy && !isHot && !isCold) {
    items.push(
      {
        id: 'mild-cardigan',
        category: 'Clothing',
        label: 'Light cardigan or denim jacket for evenings',
        reason: 'Pleasant temperatures can cool down after sunset',
        tag: 'General',
      },
      {
        id: 'mild-sun',
        category: 'Health & Sun',
        label: 'Light sunscreen & sunglasses',
        reason: 'Useful for bright afternoons outdoors',
        tag: 'Sunny',
      },
    );
  }

  return items;
}

function getConditionIcon(condition: string) {
  const c = condition.toLowerCase();
  if (c.includes('snow')) return <Snowflake className="w-5 h-5 text-sky-500" />;
  if (c.includes('rain') || c.includes('drizzle') || c.includes('thunder')) {
    return <CloudRain className="w-5 h-5 text-blue-600" />;
  }
  if (c.includes('clear')) return <Sun className="w-5 h-5 text-amber-500" />;
  return <CloudSun className="w-5 h-5 text-[#0D9488]" />;
}

export function WeatherPackingView({
  tripContext,
  onAskAiPacking,
}: WeatherPackingViewProps) {
  const [city, setCity] = useState(tripContext.destination || 'Goa');
  const [startDate, setStartDate] = useState(tripContext.startDate || '');
  const [endDate, setEndDate] = useState(tripContext.endDate || '');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('tripmate_packing_checks');
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const [tagFilter, setTagFilter] = useState<'All' | 'Rainy' | 'Sunny' | 'Cold' | 'General'>('All');

  const fetchWeather = async (targetCity: string, sDate: string, eDate: string) => {
    const trimmed = targetCity.trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ city: trimmed });
      if (sDate && eDate) {
        params.set('startDate', sDate);
        params.set('endDate', eDate);
      }
      const res = await fetch(`/api/weather?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setWeather(null);
        setError(data.error || 'Weather forecast is unavailable for that destination right now.');
        return;
      }
      setWeather(data as WeatherData);
    } catch {
      setWeather(null);
      setError('Unable to reach the weather service. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchWeather(city, startDate, endDate);
  }, []);

  const packingItems = useMemo(() => buildPackingList(weather), [weather]);
  const visibleItems = packingItems.filter((item) =>
    tagFilter === 'All' ? true : item.tag === tagFilter,
  );

  const toggleCheck = (id: string) => {
    const key = `${(weather?.city || city).toLowerCase()}:${id}`;
    setCheckedIds((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem('tripmate_packing_checks', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const packedCount = packingItems.filter(
    (item) => checkedIds[`${(weather?.city || city).toLowerCase()}:${item.id}`],
  ).length;
  const progressPct = packingItems.length > 0 ? Math.round((packedCount / packingItems.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#F5F8FC] pb-16">
      {/* Navy Hero Header */}
      <section className="bg-gradient-to-br from-[#001B3D] via-[#002B50] to-[#0B3C5D] text-white pt-10 pb-14 px-4 sm:px-6 lg:px-8 border-b border-[#00D6C9]/20">
        <div className="max-w-[1280px] mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00D6C9]/15 border border-[#00D6C9]/30 text-[#5EEAD4] text-xs font-semibold mb-3">
            <CloudSun className="w-3.5 h-3.5" />
            Live Open-Meteo Data
          </div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
            Weather &amp; Packing Assistant
          </h1>
          <p className="text-sm sm:text-base text-white/75 mt-2 max-w-2xl">
            Check real destination weather, see exact travel-date forecasts when available, and pack smart for sunny, rainy, or cold conditions.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchWeather(city, startDate, endDate);
            }}
            className="mt-6 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <label className="block">
              <span className="text-[11px] font-medium text-white/70 block mb-1">Destination</span>
              <div className="relative">
                <Search className="w-4 h-4 text-[#5EEAD4] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                  placeholder="e.g., Goa, Kyoto, Paris"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white text-[#001B3D] text-sm font-medium focus:outline-2 focus:outline-[#00D6C9]"
                />
              </div>
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-white/70 block mb-1">Start Date</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white text-[#001B3D] text-sm tabular-nums focus:outline-2 focus:outline-[#00D6C9]"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-white/70 block mb-1">End Date</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white text-[#001B3D] text-sm tabular-nums focus:outline-2 focus:outline-[#00D6C9]"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full px-5 py-2.5 rounded-xl bg-[#00D6C9] hover:bg-[#1be8dc] text-[#001B3D] text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                {loading ? 'Checking...' : 'Check Forecast'}
              </button>
            </div>
          </form>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 -mt-6 space-y-6">
        {error && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3 text-sm text-amber-900 shadow-sm">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Forecast Unavailable</div>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {weather && (
          <>
            {/* Current Weather Summary Card */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#F0F7FF] border border-[#BFDBFE] flex items-center justify-center">
                    {getConditionIcon(weather.condition)}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#0D9488] uppercase tracking-wider">
                      Current Conditions · {weather.source}
                    </div>
                    <h2 className="font-display font-bold text-2xl text-[#001B3D]">
                      {weather.city}{weather.country ? `, ${weather.country}` : ''}
                    </h2>
                    <div className="text-xs text-[#64748B] mt-0.5">
                      Timezone: {weather.timezone} · {weather.condition}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-5">
                  <div className="text-right">
                    <div className="font-mono font-bold text-4xl text-[#001B3D] tabular-nums">
                      {weather.currentTempC}°C
                    </div>
                    <div className="text-xs text-[#64748B] flex items-center justify-end gap-1">
                      <Thermometer className="w-3.5 h-3.5 text-[#0D9488]" /> Current Temp
                    </div>
                  </div>
                  <div className="h-10 w-px bg-[#E2E8F0] hidden sm:block" />
                  <div className="space-y-1 text-xs text-[#334155]">
                    <div className="flex items-center gap-1.5">
                      <Wind className="w-3.5 h-3.5 text-[#0D9488]" />
                      Wind: <span className="font-mono font-semibold">{weather.windSpeedKmh} km/h</span>
                    </div>
                    {typeof weather.humidity === 'number' && (
                      <div className="flex items-center gap-1.5">
                        <Droplets className="w-3.5 h-3.5 text-sky-500" />
                        Humidity: <span className="font-mono font-semibold">{weather.humidity}%</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-5 p-4 rounded-xl bg-[#F0F7FF] border border-[#BFDBFE] text-sm text-[#0B1F3A] flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Compass className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Weather Advice: </span>
                    {weather.advice}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAskAiPacking(
                      `Give me personalized packing tips and weather-safe activity ideas for ${weather.city} (${startDate || 'upcoming trip'} to ${endDate || 'upcoming'}), where current weather is ${weather.currentTempC}°C and ${weather.condition}.`,
                    )
                  }
                  className="px-3.5 py-1.5 rounded-lg bg-[#001B3D] hover:bg-[#0D9488] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Ask AI for Packing Tips
                </button>
              </div>

              {weather.forecastNote && (
                <div
                  className={`mt-3 px-4 py-2.5 rounded-xl text-xs flex items-start gap-2 border ${
                    weather.forecastAvailableForDates === false
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-teal-50 border-teal-200 text-teal-900'
                  }`}
                >
                  {weather.forecastAvailableForDates === false ? (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0D9488]" />
                  )}
                  <span>{weather.forecastNote}</span>
                </div>
              )}

              {/* Forecast Grid */}
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
                {weather.forecast.map((day) => (
                  <div
                    key={day.date}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-col items-center text-center gap-1.5"
                  >
                    <div className="text-[11px] font-mono font-semibold text-[#475569]">{day.date}</div>
                    {getConditionIcon(day.condition)}
                    <div className="text-[11px] font-medium text-[#0B1F3A] line-clamp-1">{day.condition}</div>
                    <div className="font-mono text-xs tabular-nums">
                      <span className="font-bold text-[#001B3D]">{day.maxTempC}°</span>{' '}
                      <span className="text-[#64748B]">/ {day.minTempC}°</span>
                    </div>
                    <div className="text-[11px] text-sky-700 inline-flex items-center gap-1 font-mono">
                      <Umbrella className="w-3 h-3" /> {day.precipProb}%
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Smart Weather-Based Packing Checklist */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-display font-bold text-xl text-[#001B3D] flex items-center gap-2">
                    <Luggage className="w-5 h-5 text-[#0D9488]" />
                    Smart Packing Assistant
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Tailored automatically for {weather.city}&apos;s temperature range and rain probability.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-xs font-semibold text-[#001B3D] font-mono tabular-nums">
                      {packedCount} / {packingItems.length} packed ({progressPct}%)
                    </div>
                    <div className="w-32 h-2 bg-[#E2E8F0] rounded-full overflow-hidden mt-1">
                      <div
                        className="h-full bg-[#0D9488] transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mb-5">
                {(['All', 'Rainy', 'Sunny', 'Cold', 'General'] as const).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTagFilter(tag)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                      tagFilter === tag
                        ? 'bg-[#001B3D] text-white border-[#001B3D]'
                        : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#0D9488]'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleItems.map((item) => {
                  const key = `${(weather?.city || city).toLowerCase()}:${item.id}`;
                  const checked = Boolean(checkedIds[key]);
                  return (
                    <label
                      key={item.id}
                      className={`p-4 rounded-xl border cursor-pointer flex items-start gap-3 transition-colors ${
                        checked
                          ? 'bg-teal-50/60 border-[#0D9488]/40'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#0D9488]/60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCheck(item.id)}
                        className="mt-0.5 w-4 h-4 accent-[#0D9488] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-sm font-semibold ${checked ? 'line-through text-[#64748B]' : 'text-[#001B3D]'}`}>
                            {item.label}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[#475569]">
                            {item.tag}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-0.5">{item.reason}</p>
                        <div className="text-[10px] font-medium text-[#0D9488] mt-1">{item.category}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
