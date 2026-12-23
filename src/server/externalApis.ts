import { FALLBACK_USD_RATES } from '../lib/currency.ts';
import type {
  CurrencyCode,
  CurrencyRatesResponse,
  WeatherData,
} from '../types/travel.ts';

let cachedRates: { data: CurrencyRatesResponse; fetchedAt: number } | null = null;

export async function fetchLiveCurrencyRates(): Promise<CurrencyRatesResponse> {
  const now = Date.now();
  if (cachedRates && now - cachedRates.fetchedAt < 30 * 60 * 1000) {
    return cachedRates.data;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, number>;
    };

    if (json.result !== 'success' || !json.rates) {
      throw new Error('Malformed rates payload');
    }

    const keys: CurrencyCode[] = ['USD', 'INR', 'EUR', 'GBP', 'AED', 'SGD', 'JPY', 'AUD', 'CAD'];
    const filtered = {} as Record<CurrencyCode, number>;
    for (const key of keys) {
      filtered[key] =
        typeof json.rates[key] === 'number' ? json.rates[key] : FALLBACK_USD_RATES[key];
    }

    const data: CurrencyRatesResponse = {
      base: 'USD',
      rates: filtered,
      source: 'ExchangeRate-API (open.er-api.com)',
      isEstimate: false,
      updatedAt: json.time_last_update_utc ?? new Date().toISOString(),
    };
    cachedRates = { data, fetchedAt: now };
    return data;
  } catch (error) {
    console.warn('Currency API fallback:', error instanceof Error ? error.message : 'unknown');
    return {
      base: 'USD',
      rates: { ...FALLBACK_USD_RATES },
      source: 'Reference Estimate (live rate endpoint temporarily unreachable)',
      isEstimate: true,
      updatedAt: new Date().toISOString(),
    };
  }
}

function wmoCodeToLabel(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 49) return 'Misty / Foggy';
  if (code <= 57) return 'Light Drizzle';
  if (code <= 67) return 'Rain Showers';
  if (code <= 77) return 'Snowfall';
  if (code <= 82) return 'Heavy Rain Showers';
  if (code <= 86) return 'Snow Showers';
  return 'Thunderstorm';
}

export async function geocodeCity(
  cityName: string,
): Promise<{ name: string; country: string; latitude: number; longitude: number; timezone: string } | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=10&language=en&format=json`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      results?: Array<{
        name: string;
        country?: string;
        latitude: number;
        longitude: number;
        timezone?: string;
        population?: number;
      }>;
    };
    const list = json.results ?? [];
    if (list.length === 0) return null;
    const target = cityName.trim().toLowerCase();
    // Prefer exact-name match with highest population (e.g. Goa, India over smaller towns)
    const exactMatches = list
      .filter((item) => item.name.trim().toLowerCase() === target)
      .sort((a, b) => (b.population ?? 0) - (a.population ?? 0));
    const knownRegionalFallback: Record<string, { name: string; country: string; latitude: number; longitude: number; timezone: string }> = {
      goa: { name: 'Goa', country: 'India', latitude: 15.2993, longitude: 74.124, timezone: 'Asia/Kolkata' },
      kerala: { name: 'Kerala', country: 'India', latitude: 9.9312, longitude: 76.2673, timezone: 'Asia/Kolkata' },
      'leh-ladakh': { name: 'Leh-Ladakh', country: 'India', latitude: 34.1526, longitude: 77.577, timezone: 'Asia/Kolkata' },
      ladakh: { name: 'Leh-Ladakh', country: 'India', latitude: 34.1526, longitude: 77.577, timezone: 'Asia/Kolkata' },
      bali: { name: 'Bali', country: 'Indonesia', latitude: -8.3405, longitude: 115.092, timezone: 'Asia/Makassar' },
      'swiss alps': { name: 'Swiss Alps (Interlaken)', country: 'Switzerland', latitude: 46.6863, longitude: 7.8632, timezone: 'Europe/Zurich' },
    };
    const known = knownRegionalFallback[target];
    if (known) return known;
    const first = exactMatches[0] ?? list[0];
    return {
      name: first.name,
      country: first.country ?? '',
      latitude: first.latitude,
      longitude: first.longitude,
      timezone: first.timezone ?? 'UTC',
    };
  } catch {
    return null;
  }
}

export async function fetchLiveWeather(
  cityQuery: string,
  options?: { startDate?: string; endDate?: string },
): Promise<WeatherData | null> {
  try {
    const geo = await geocodeCity(cityQuery);
    if (!geo) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const hasDates = Boolean(options?.startDate && options?.endDate);
    const forecastDays = hasDates ? 16 : 7;
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${geo.latitude}&longitude=${geo.longitude}` +
      `&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=auto&forecast_days=${forecastDays}`;

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      timezone?: string;
      current?: {
        temperature_2m: number;
        relative_humidity_2m?: number;
        weather_code: number;
        wind_speed_10m: number;
      };
      daily?: {
        time: string[];
        weather_code: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max: number[];
      };
    };

    const currentTemp = Math.round(json.current?.temperature_2m ?? 24);
    const currentCode = json.current?.weather_code ?? 0;
    const allForecast = (json.daily?.time ?? []).map((date, idx) => ({
      date,
      maxTempC: Math.round(json.daily?.temperature_2m_max?.[idx] ?? currentTemp + 2),
      minTempC: Math.round(json.daily?.temperature_2m_min?.[idx] ?? currentTemp - 4),
      precipProb: Math.round(json.daily?.precipitation_probability_max?.[idx] ?? 10),
      weatherCode: json.daily?.weather_code?.[idx] ?? currentCode,
      condition: wmoCodeToLabel(json.daily?.weather_code?.[idx] ?? currentCode),
    }));

    let forecast = allForecast;
    let forecastAvailableForDates = true;
    let forecastNote = `Live ${allForecast.length}-day forecast from Open-Meteo.`;

    if (options?.startDate && options?.endDate) {
      const matched = allForecast.filter(
        (day) => day.date >= options.startDate! && day.date <= options.endDate!,
      );
      if (matched.length > 0) {
        forecast = matched;
        const lastAvailable = allForecast[allForecast.length - 1]?.date ?? '';
        if (options.endDate > lastAvailable) {
          forecastAvailableForDates = false;
          forecastNote = `Exact Open-Meteo daily forecasts are available through ${lastAvailable}. Dates after that are unavailable and not estimated.`;
        } else {
          forecastNote = `Exact Open-Meteo daily forecast for your selected dates (${options.startDate} to ${options.endDate}).`;
        }
      } else {
        forecast = allForecast.slice(0, 7);
        forecastAvailableForDates = false;
        forecastNote = `Exact daily forecast for ${options.startDate} to ${options.endDate} is currently unavailable (Open-Meteo provides forecasts up to 16 days ahead). Showing current conditions and next 7 days for general packing guidance.`;
      }
    }

    const maxRain = Math.max(0, ...forecast.map((f) => f.precipProb));
    let advice = 'Comfortable outdoor sightseeing conditions expected.';
    if (maxRain >= 50) {
      advice = 'High rain chance ahead—carry a compact umbrella, quick-dry shoes, and indoor backup spots.';
    } else if (currentTemp >= 32) {
      advice = 'Warm weather—plan outdoor landmarks early morning, wear breathable cotton, and carry electrolytes.';
    } else if (currentTemp <= 10) {
      advice = 'Cool weather—pack thermal layers, a windproof jacket, and comfortable walking boots.';
    }

    return {
      city: geo.name,
      country: geo.country,
      latitude: geo.latitude,
      longitude: geo.longitude,
      timezone: json.timezone ?? geo.timezone,
      currentTempC: currentTemp,
      windSpeedKmh: Math.round(json.current?.wind_speed_10m ?? 10),
      humidity: json.current?.relative_humidity_2m,
      condition: wmoCodeToLabel(currentCode),
      source: 'Open-Meteo Live Weather API',
      updatedAt: new Date().toISOString(),
      forecast,
      advice,
      requestedStartDate: options?.startDate,
      requestedEndDate: options?.endDate,
      forecastAvailableForDates,
      forecastNote,
    };
  } catch (error) {
    console.warn('Weather API error:', error instanceof Error ? error.message : 'unknown');
    return null;
  }
}

export async function searchAviationStackFlights(
  fromCode: string,
  toCode: string,
): Promise<
  Array<{
    airline: string;
    flightNumber: string;
    departureTime: string;
    arrivalTime: string;
    status: string;
  }> | null
> {
  const key = process.env['AVIATIONSTACK_API_KEY'];
  if (!key) return null;

  try {
    const url = `http://api.aviationstack.com/v1/flights?access_key=${encodeURIComponent(key)}&dep_iata=${encodeURIComponent(fromCode.toUpperCase())}&arr_iata=${encodeURIComponent(toCode.toUpperCase())}&limit=6`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: Array<{
        airline?: { name?: string };
        flight?: { iata?: string };
        departure?: { scheduled?: string };
        arrival?: { scheduled?: string };
        flight_status?: string;
      }>;
    };
    if (!json.data?.length) return null;
    return json.data.map((f) => ({
      airline: f.airline?.name ?? 'Scheduled Carrier',
      flightNumber: f.flight?.iata ?? '—',
      departureTime: f.departure?.scheduled ?? '',
      arrivalTime: f.arrival?.scheduled ?? '',
      status: f.flight_status ?? 'scheduled',
    }));
  } catch {
    return null;
  }
}
