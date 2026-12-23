import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BadgePercent,
  Calendar,
  Compass,
  Headphones,
  Map as MapIcon,
  MapPin,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/destinations.ts';
import { formatMoney } from '../lib/currency.ts';
import { TRANSLATIONS } from '../i18n/translations.ts';
import type {
  CurrencyCode,
  DestinationItem,
  LanguageCode,
  NavPage,
  SharedTripContext,
} from '../types/travel.ts';

interface HomePageProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  tripContext: SharedTripContext;
  onUpdateTripContext: (patch: Partial<SharedTripContext>) => void;
  onNavigate: (page: NavPage) => void;
  onStartSearch: (params: SharedTripContext) => void;
  onSelectDestination: (dest: DestinationItem) => void;
  onOpenChat: (prompt?: string) => void;
}

const HOMEPAGE_DESTINATIONS: DestinationItem[] = [
  {
    id: 'paris',
    name: 'Paris',
    country: 'France',
    region: 'International',
    categories: ['Popular', 'International', 'Historical'],
    shortDescription: 'Illuminated boulevards, iconic Seine bridges, world-class museums, and twilight Eiffel Tower views.',
    longDescription: 'Experience Paris across its historic arrondissements—from sunrise along the Louvre courtyards and Seine quays to Montmartre cafés and glowing evening panoramas from Trocadéro.',
    imageUrl: '/src/assets/images/dest_paris_sunset_1797954910801.jpg',
    accentGradient: 'from-[#001B3D] via-[#002B50] to-[#007A87]',
    latitude: 48.8566,
    longitude: 2.3522,
    bestTimeToVisit: 'April – June, September – October',
    estimatedDailyBudgetUsd: 210,
    timezone: 'CEST (UTC+2)',
    attractions: ['Eiffel Tower', 'Louvre Museum', 'Seine River Cruise', 'Montmartre', 'Notre-Dame'],
    localFoods: ['Croissants & Pain au Chocolat', 'Ratatouille', 'Crêpes', 'French Onion Soup', 'Macarons'],
    visaNote: 'Part of the Schengen Area. Check official French government visa guidance before booking.',
    visaOfficialUrl: 'https://france-visas.gouv.fr/',
    safetyNote: 'Use official metro lines and keep valuables secure in busy landmark squares.',
  },
  {
    id: 'santorini',
    name: 'Santorini',
    country: 'Greece',
    region: 'International',
    categories: ['Popular', 'International', 'Beach', 'Historical'],
    shortDescription: 'Clifftop whitewashed villages terraced above a sapphire Aegean caldera with dramatic sunsets.',
    longDescription: 'Sculpted by ancient volcanic eruptions, Santorini pairs Cycladic minimalism in Oia and Imerovigli with volcanic red-sand beaches, Akrotiri archaeological ruins, and crisp local dining.',
    imageUrl: '/src/assets/images/dest_santorini_ocean_1797946360424.jpg',
    accentGradient: 'from-[#001B3D] via-[#0B3B6B] to-[#00A8B5]',
    latitude: 36.3932,
    longitude: 25.4615,
    bestTimeToVisit: 'May – June, September – October',
    estimatedDailyBudgetUsd: 210,
    timezone: 'EEST (UTC+3)',
    attractions: ['Oia Caldera Walk', 'Fira to Oia Trail', 'Akrotiri Ruins', 'Red Beach', 'Pyrgos Village'],
    localFoods: ['Tomatokeftedes', 'Fava Puree', 'Greek Salad', 'Spanakopita', 'Baklava'],
    visaNote: 'Part of the Schengen Area. Check official Greek Ministry of Foreign Affairs requirements.',
    visaOfficialUrl: 'https://www.mfa.gr/en/visas/',
    safetyNote: 'Wear supportive footwear on marble steps and reserve sunset dining early in peak months.',
  },
  {
    id: 'dubai',
    name: 'Dubai',
    country: 'UAE',
    region: 'International',
    categories: ['Popular', 'International', 'Adventure'],
    shortDescription: 'Futuristic marina skyline, desert golden dunes, waterfront promenades, and iconic architecture.',
    longDescription: 'Dubai blends record-breaking towers like the Burj Khalifa and tranquil marina twilight cruises with historic Al Fahidi lanes, spice souks, and serene desert evenings.',
    imageUrl: '/src/assets/images/dest_dubai_skyline_1797954912014.jpg',
    accentGradient: 'from-[#001B3D] via-[#00315C] to-[#0099A8]',
    latitude: 25.2048,
    longitude: 55.2708,
    bestTimeToVisit: 'November – March',
    estimatedDailyBudgetUsd: 190,
    timezone: 'GST (UTC+4)',
    attractions: ['Burj Khalifa', 'Dubai Marina', 'Al Fahidi Historic District', 'Desert Safari', 'Museum of the Future'],
    localFoods: ['Falafel & Hummus', 'Shawarma', 'Kunafa', 'Arabic Coffee & Dates', 'Machboos'],
    visaNote: 'Check UAE tourist visa or visa-on-arrival rules on the official UAE government portal.',
    visaOfficialUrl: 'https://u.ae/en/information-and-services/visiting-and-exploring-the-uae',
    safetyNote: 'Hydrate well during daytime exploration and dress modestly when visiting heritage sites.',
  },
  {
    id: 'bali',
    name: 'Bali',
    country: 'Indonesia',
    region: 'International',
    categories: ['Popular', 'International', 'Beach', 'Nature', 'Adventure'],
    shortDescription: 'Mirror-calm mountain lake temples, emerald rice terraces, and serene sunset coastal cliffs.',
    longDescription: 'From Ulun Danu Beratan’s lakeside sanctuary and Ubud’s jungle terraces to Uluwatu sea cliffs, Bali blends tranquil nature, wellness, and vibrant local artistry.',
    imageUrl: '/src/assets/images/dest_bali_temple_1797954912102.jpg',
    accentGradient: 'from-[#001B3D] via-[#003A4F] to-[#00A89E]',
    latitude: -8.3405,
    longitude: 115.092,
    bestTimeToVisit: 'April – October',
    estimatedDailyBudgetUsd: 90,
    timezone: 'WITA (UTC+8)',
    attractions: ['Ulun Danu Beratan', 'Tegalalang Rice Terrace', 'Uluwatu Temple', 'Mount Batur Sunrise', 'Nusa Penida'],
    localFoods: ['Nasi Goreng', 'Gado-Gado', 'Tempeh Satay', 'Smoothie Bowls', 'Pisang Goreng'],
    visaNote: 'Check Indonesia e-VOA eligibility and Bali tourist levy details on the official immigration portal.',
    visaOfficialUrl: 'https://evisa.imigrasi.go.id/',
    safetyNote: 'Use licensed drivers or established ride-hailing apps and pack modest sarongs for temples.',
  },
  {
    id: 'new-york',
    name: 'New York',
    country: 'United States',
    region: 'International',
    categories: ['Popular', 'International', 'Historical'],
    shortDescription: 'Electric harbor skyline, Brooklyn Bridge twilight walks, iconic parks, and global dining.',
    longDescription: 'Spanning Manhattan skyscrapers, East River waterfront parks, Broadway stages, and neighborhood bistros across Brooklyn, New York delivers iconic energy day and night.',
    imageUrl: '/src/assets/images/dest_newyork_harbor_1797954910743.jpg',
    accentGradient: 'from-[#001B3D] via-[#002B50] to-[#006B8F]',
    latitude: 40.7128,
    longitude: -74.006,
    bestTimeToVisit: 'April – June, September – November',
    estimatedDailyBudgetUsd: 245,
    timezone: 'EDT (UTC-4)',
    attractions: ['Brooklyn Bridge', 'Central Park', 'Top of the Rock', 'Statue of Liberty', 'The High Line'],
    localFoods: ['New York Pizza', 'Bagels with Cream Cheese', 'Ramen & Dumplings', 'Cheesecake', 'Street Pretzels'],
    visaNote: 'Verify US visa or ESTA eligibility via official US Department of State portals.',
    visaOfficialUrl: 'https://travel.state.gov/',
    safetyNote: 'Use the subway with contactless pay and book observation decks ahead for sunset slots.',
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    country: 'Japan',
    region: 'International',
    categories: ['Popular', 'International', 'Historical', 'Nature'],
    shortDescription: 'Luminous twilight towers, tranquil riverfront lanterns, historic shrines, and refined cuisine.',
    longDescription: 'Tokyo balances serene gardens and centuries-old temples in Asakusa with shimmering Sumida River cruises, design districts, and extraordinary culinary craft.',
    imageUrl: '/src/assets/images/dest_tokyo_twilight_1797954910470.jpg',
    accentGradient: 'from-[#001B3D] via-[#002B50] to-[#008C9E]',
    latitude: 35.6762,
    longitude: 139.6503,
    bestTimeToVisit: 'March – May, October – November',
    estimatedDailyBudgetUsd: 175,
    timezone: 'JST (UTC+9)',
    attractions: ['Tokyo Tower', 'Senso-ji Temple', 'Shibuya Crossing', 'Meiji Shrine', 'Sumida River Cruise'],
    localFoods: ['Vegetable Tempura', 'Sushi & Ramen', 'Matcha Desserts', 'Soba Noodles', 'Okonomiyaki'],
    visaNote: 'Check Japan eVISA or visa-exemption status via Japan’s Ministry of Foreign Affairs.',
    visaOfficialUrl: 'https://www.mofa.go.jp/j_info/visit/visa/index.html',
    safetyNote: 'Pick up an IC transit card for seamless metro navigation across every ward.',
  },
];

function defaultFutureDate(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

function ScrollReveal({
  children,
  className = '',
  delayMs = 0,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`scroll-reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

function renderHeroTitle(title: string) {
  const token = 'TripMate AI';
  const idx = title.indexOf(token);
  if (idx === -1) return title;
  return (
    <>
      {title.slice(0, idx)}
      <span className="text-[#00D6C9] drop-shadow-[0_0_24px_rgba(0,214,201,0.45)]">
        {token}
      </span>
      {title.slice(idx + token.length)}
    </>
  );
}

export function HomePage({
  language,
  currency,
  rates,
  tripContext,
  onUpdateTripContext,
  onNavigate,
  onStartSearch,
  onSelectDestination,
  onOpenChat,
}: HomePageProps) {
  const t = TRANSLATIONS[language];
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [displayText, setDisplayText] = useState(t.typingPhrases[0]);
  const [deleting, setDeleting] = useState(false);

  const { origin, destination, startDate, endDate, travellers, rooms } = tripContext;
  const setOrigin = (val: string) => onUpdateTripContext({ origin: val });
  const setDestination = (val: string) => onUpdateTripContext({ destination: val });
  const setStartDate = (val: string) => onUpdateTripContext({ startDate: val });
  const setEndDate = (val: string) => onUpdateTripContext({ endDate: val });
  const setTravellers = (val: number) => onUpdateTripContext({ travellers: val });
  const setRooms = (val: number) => onUpdateTripContext({ rooms: val });
  const heroBgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = heroBgRef.current;
    if (!node) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let rafId = 0;
    const updateParallax = () => {
      const y = Math.min(window.scrollY, 900);
      node.style.transform = `translate3d(0, ${Math.round(y * 0.14)}px, 0)`;
      rafId = 0;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    setPhraseIdx(0);
    setDisplayText('');
    setDeleting(false);
  }, [language]);

  useEffect(() => {
    const phrases = t.typingPhrases;
    const current = phrases[phraseIdx % phrases.length];
    let timer: ReturnType<typeof setTimeout>;

    if (!deleting && displayText.length === current.length) {
      timer = setTimeout(() => setDeleting(true), 1650);
    } else if (deleting && displayText.length === 0) {
      timer = setTimeout(() => {
        setDeleting(false);
        setPhraseIdx((idx) => (idx + 1) % phrases.length);
      }, 280);
    } else {
      timer = setTimeout(
        () => {
          setDisplayText(
            deleting
              ? current.slice(0, displayText.length - 1)
              : current.slice(0, displayText.length + 1),
          );
        },
        deleting ? 30 : 58,
      );
    }

    return () => clearTimeout(timer);
  }, [displayText, deleting, phraseIdx, t.typingPhrases]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) return;
    onStartSearch({
      origin: origin.trim() || 'Hyderabad',
      destination: destination.trim(),
      startDate,
      endDate,
      travellers,
      rooms,
    });
  };

  return (
    <div className="bg-[#001B3D] text-white min-h-screen overflow-x-clip">
      {/* 1. Full-Width Cinematic Navy Sunset Hero */}
      <section className="relative min-h-[86vh] flex flex-col justify-between overflow-hidden bg-[#001B3D]">
        {/* Preserved mountain-lake photograph with smooth fade-in & subtle parallax */}
        <div
          ref={heroBgRef}
          className="absolute -inset-y-12 inset-x-0 pointer-events-none"
          style={{ willChange: 'transform' }}
        >
          <img
            src={HERO_IMAGE_URL}
            alt="Scenic mountain lake coastline under a sunset sky"
            referrerPolicy="no-referrer"
            className="animate-hero-bg-reveal w-full h-full object-cover object-center opacity-90"
          />
        </div>

        {/* Deep navy + warm sunset atmospheric scrim blending seamlessly into #001B3D */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#001B3D]/78 via-[#002B50]/38 to-[#001B3D]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#001B3D]/72 via-[#001B3D]/28 to-transparent" />
        <div
          className="animate-atmosphere-glow absolute -top-24 right-[6%] w-[42rem] h-[24rem] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,214,201,0.2),rgba(251,146,60,0.12)_48%,transparent_76%)] pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="animate-atmosphere-glow-slow absolute top-[18%] left-[22%] w-[34rem] h-[18rem] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(251,146,60,0.14),rgba(0,214,201,0.08)_50%,transparent_78%)] pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="animate-lake-shimmer absolute bottom-[22%] inset-x-0 h-28 bg-[radial-gradient(ellipse_62%_100%_at_65%_50%,rgba(0,214,201,0.2),transparent_72%)] pointer-events-none"
          aria-hidden="true"
        />

        {/* Upper-sky drifting clouds & continuous realistic cruising airplane */}
        <div
          className="absolute inset-x-0 top-0 h-[36%] pointer-events-none overflow-hidden"
          aria-hidden="true"
        >
          <svg
            className="animate-cloud-1 absolute top-5 left-0 w-44 sm:w-64 h-14 text-white/[0.14] blur-[1px]"
            viewBox="0 0 260 64"
            fill="currentColor"
          >
            <path d="M28 54h196c14 0 24-8 24-18s-10-18-24-18c-3 0-6 .5-9 1.4-4-11-16-18.4-30-18.4-12 0-22.5 5.4-28 13.6-4.5-3-10.2-4.6-16.2-4.6-13.2 0-24.2 8.2-27.8 19.4-3.2-1.4-6.8-2.2-10.8-2.2-12.4 0-22.4 7.6-23 17.2C32 45.6 24 49 28 54Z" />
          </svg>
          <svg
            className="animate-cloud-2 absolute top-14 left-0 w-36 sm:w-52 h-11 text-white/[0.1] blur-[1.5px]"
            viewBox="0 0 260 64"
            fill="currentColor"
          >
            <path d="M36 56h184c13 0 22-7 22-16s-9-16-22-16c-2 0-5 .4-7 1-5-10-17-17-31-17-11 0-21 4.6-27 12-5-2.6-10-4-16-4-12 0-22 6.8-26 16-11 0-21 6.4-21 15 0 5 4 9 10 9Z" />
          </svg>
          <svg
            className="animate-cloud-3 absolute top-8 left-0 w-40 sm:w-56 h-12 text-white/[0.12] blur-[1px]"
            viewBox="0 0 260 64"
            fill="currentColor"
          >
            <path d="M30 54h192c14 0 24-7.5 24-16.5S236 21 222 21c-4 0-8 .8-11 2-5-11-18-19-33-19-13 0-24.5 6-30.5 14.8-4.2-2.2-9-3.4-14.2-3.4-13 0-23.8 7.6-27.5 17.8-12 1-21.8 7.2-21.8 14.8 0 3.4 2.5 6 6 6Z" />
          </svg>
          <svg
            className="animate-cloud-4 hidden sm:block absolute top-20 left-0 w-48 h-10 text-white/[0.08] blur-[2px]"
            viewBox="0 0 260 64"
            fill="currentColor"
          >
            <path d="M40 54h176c14 0 24-6 24-14s-10-14-24-14c-6 0-12 1-16 3-6-9-18-15-32-15-13 0-24 5-30 12-6-2-13-3-20-3-16 0-30 7-33 17-10 1-18 5-18 10 0 2.5 4 4 13 4Z" />
          </svg>

          {/* Realistic small commercial airliner smoothly flying across the sky */}
          <div className="animate-plane-cruise absolute top-[38%] left-0 flex items-center">
            <span className="w-20 sm:w-36 h-[2px] rounded-full bg-gradient-to-r from-transparent via-white/25 to-white/65 -mr-1.5 blur-[0.4px]" />
            <svg
              className="w-8 h-5 sm:w-10 sm:h-6 text-white/95 drop-shadow-[0_2px_6px_rgba(0,27,61,0.55)]"
              viewBox="0 0 64 32"
              fill="none"
            >
              <path
                d="M6 17.5C6 16.4 7.4 15.6 9.5 15.4L24 14.5L36 14.2L49 14.5C54.2 14.6 58.6 15.9 59.5 17.4C58.6 18.7 54.4 19.6 49 19.6L16 19.5C10.5 19.5 6 18.7 6 17.5Z"
                fill="currentColor"
              />
              <path
                d="M27 16.8L18.5 27.5C18.1 28 18.5 28.6 19.2 28.5L22.8 27.8L37 17.6L27 16.8Z"
                fill="currentColor"
                fillOpacity="0.92"
              />
              <path
                d="M31 14.8L25.5 7.4C25.2 7 25.5 6.5 26 6.6L29 7.2L39.5 14.5L31 14.8Z"
                fill="currentColor"
                fillOpacity="0.62"
              />
              <path
                d="M9.5 16L4.2 7.8C3.9 7.3 4.3 6.8 4.9 6.9L8.2 7.6L16.5 15.4L9.5 16Z"
                fill="#00D6C9"
                fillOpacity="0.95"
              />
              <path
                d="M52.5 15.3C54.4 15.5 55.8 16 56.5 16.6H52.5V15.3Z"
                fill="#001B3D"
                fillOpacity="0.75"
              />
              <rect x="27" y="20.4" width="6.2" height="2.4" rx="1.2" fill="#001B3D" fillOpacity="0.55" />
            </svg>
          </div>
        </div>

        {/* Hero Copy */}
        <div className="relative z-10 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20 lg:pt-24 pb-10">
          <div className="max-w-3xl">
            <div className="animate-logo-reveal inline-flex items-center gap-2 text-[#00D6C9] text-xs sm:text-sm font-semibold tracking-wide mb-5 drop-shadow-[0_1px_10px_rgba(0,27,61,0.75)]">
              <Compass className="w-4 h-4 shrink-0" />
              <span>{t.tagline}</span>
            </div>

            <h1 className="animate-fade-up font-display font-bold text-white leading-[1.08] tracking-tight text-[clamp(2.25rem,4.9vw,4.2rem)] text-balance drop-shadow-[0_4px_22px_rgba(0,11,28,0.65)]">
              {renderHeroTitle(t.heroTitle)}
            </h1>

            <p className="animate-fade-up-delay mt-5 text-base sm:text-lg text-white/88 leading-relaxed max-w-2xl drop-shadow-[0_2px_12px_rgba(0,11,28,0.55)]">
              {t.heroSubtitle}
            </p>

            {/* Typing line */}
            <div className="animate-fade-up-delay-2 mt-4 h-7 flex items-center text-[#00D6C9] font-display font-semibold text-base sm:text-lg drop-shadow-[0_2px_12px_rgba(0,11,28,0.6)]">
              <span>{displayText}</span>
              <span className="typing-caret ml-0.5 inline-block w-0.5 h-5 bg-[#00D6C9]" />
            </div>

            <div className="animate-fade-up-delay-3 mt-8 flex flex-wrap items-center gap-3.5 sm:gap-4">
              <button
                type="button"
                onClick={() => onNavigate('plan')}
                className="hero-btn-turquoise group px-6 sm:px-7 py-3 rounded-xl font-semibold text-sm cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span className="relative z-10">{t.planMyTrip}</span>
                <ArrowRight className="relative z-10 w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('destinations')}
                className="hero-btn-secondary px-6 sm:px-7 py-3 rounded-xl bg-[#002B50]/65 hover:bg-[#002B50]/90 text-white border border-[#00D6C9]/40 backdrop-blur-md font-semibold text-sm cursor-pointer whitespace-nowrap"
              >
                {t.exploreDestinations}
              </button>
            </div>
          </div>
        </div>

        {/* 2. Glassmorphism Dark-Navy Travel Search Bar */}
        <div className="relative z-10 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-14">
          <form
            onSubmit={handleSubmit}
            className="animate-search-panel rounded-2xl bg-[#002B50]/62 backdrop-blur-xl border border-[#00D6C9]/25 p-4 sm:p-5 shadow-[0_20px_50px_-15px_rgba(0,11,28,0.85)]"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
              <label className="block lg:col-span-1 min-w-0">
                <span className="text-[11px] font-medium text-[#93C5FD] mb-1.5 block uppercase tracking-wider">
                  {t.searchFrom}
                </span>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#00D6C9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="Origin city"
                    className="w-full rounded-lg bg-[#001B3D]/75 border border-white/15 text-white placeholder:text-white/45 text-sm pl-9 pr-3 py-2.5 focus:outline-none focus:border-[#00D6C9] focus:ring-1 focus:ring-[#00D6C9]"
                  />
                </div>
              </label>

              <label className="block lg:col-span-1 min-w-0">
                <span className="text-[11px] font-medium text-[#93C5FD] mb-1.5 block uppercase tracking-wider">
                  {t.searchTo}
                </span>
                <div className="relative">
                  <Compass className="w-4 h-4 text-[#00D6C9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Where to?"
                    className="w-full rounded-lg bg-[#001B3D]/75 border border-white/15 text-white placeholder:text-white/45 text-sm pl-9 pr-3 py-2.5 focus:outline-none focus:border-[#00D6C9] focus:ring-1 focus:ring-[#00D6C9]"
                  />
                </div>
              </label>

              <label className="block lg:col-span-1 min-w-0">
                <span className="text-[11px] font-medium text-[#93C5FD] mb-1.5 block uppercase tracking-wider">
                  {t.departureDate}
                </span>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#00D6C9]/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg bg-[#001B3D]/75 border border-white/15 text-white text-sm pl-9 pr-2 py-2.5 tabular-nums [color-scheme:dark] focus:outline-none focus:border-[#00D6C9] focus:ring-1 focus:ring-[#00D6C9]"
                  />
                </div>
              </label>

              <label className="block lg:col-span-1 min-w-0">
                <span className="text-[11px] font-medium text-[#93C5FD] mb-1.5 block uppercase tracking-wider">
                  {t.returnDate}
                </span>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#00D6C9]/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg bg-[#001B3D]/75 border border-white/15 text-white text-sm pl-9 pr-2 py-2.5 tabular-nums [color-scheme:dark] focus:outline-none focus:border-[#00D6C9] focus:ring-1 focus:ring-[#00D6C9]"
                  />
                </div>
              </label>

              <label className="block lg:col-span-1 min-w-0">
                <span className="text-[11px] font-medium text-[#93C5FD] mb-1.5 block uppercase tracking-wider">
                  {t.travellers}
                </span>
                <div className="relative">
                  <Users className="w-4 h-4 text-[#00D6C9]/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={travellers}
                    onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-lg bg-[#001B3D]/75 border border-white/15 text-white text-sm pl-9 pr-3 py-2.5 tabular-nums focus:outline-none focus:border-[#00D6C9] focus:ring-1 focus:ring-[#00D6C9]"
                  />
                </div>
              </label>

              <label className="block lg:col-span-1 min-w-0">
                <span className="text-[11px] font-medium text-[#93C5FD] mb-1.5 block uppercase tracking-wider">
                  {t.rooms}
                </span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={rooms}
                  onChange={(e) => setRooms(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg bg-[#001B3D]/75 border border-white/15 text-white text-sm px-3 py-2.5 tabular-nums focus:outline-none focus:border-[#00D6C9] focus:ring-1 focus:ring-[#00D6C9]"
                />
              </label>

              <button
                type="submit"
                className="hero-btn-turquoise w-full py-2.5 px-4 rounded-lg font-semibold text-sm cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Search className="relative z-10 w-4 h-4" />
                <span className="relative z-10">{t.searchTrips}</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* 3. Popular Destinations — Deep Navy (#001B3D) with 6 Signature Cards */}
      <section className="relative bg-[#001B3D] py-16 sm:py-20 overflow-hidden">
        {/* Soft ambient navy-turquoise radial depth */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[56rem] h-[22rem] bg-[radial-gradient(ellipse_at_center,rgba(0,214,201,0.11),transparent_72%)] pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto mb-12">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00D6C9] mb-2">
                Curated Global Escapes
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
                Popular <span className="text-[#00D6C9]">Destinations</span>
              </h2>
              <p className="text-sm sm:text-base text-white/70 mt-3 leading-relaxed">
                Explore iconic cities and tranquil coastlines worldwide with live weather forecasts and currency-aware daily budget estimates.
              </p>
            </div>
          </ScrollReveal>

          {/* Mobile swipeable carousel -> Responsive 2/3-col grid on tablet/desktop */}
          <div className="flex md:grid md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-4 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar">
            {HOMEPAGE_DESTINATIONS.map((dest, idx) => (
              <ScrollReveal
                key={dest.id}
                delayMs={idx * 70}
                className="shrink-0 w-[82vw] max-w-[340px] sm:w-[60vw] md:w-auto md:max-w-none snap-start h-full"
              >
                <article
                  onClick={() => onSelectDestination(dest)}
                  className="navy-glass-card group h-full rounded-2xl overflow-hidden cursor-pointer flex flex-col"
                >
                  <div className="aspect-[4/3] overflow-hidden relative bg-[#002B50]">
                    <img
                      src={dest.imageUrl}
                      alt={`${dest.name}, ${dest.country}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#001B3D] via-[#001B3D]/25 to-transparent opacity-90" />
                    <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3">
                      <div>
                        <div className="text-xs font-medium text-[#00D6C9] flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>{dest.country}</span>
                        </div>
                        <h3 className="font-display font-bold text-xl text-white mt-0.5 drop-shadow-[0_2px_8px_rgba(0,11,28,0.7)]">
                          {dest.name}
                        </h3>
                      </div>
                      <span className="font-mono text-xs font-semibold text-white bg-[#001B3D]/75 border border-[#00D6C9]/35 backdrop-blur-sm rounded-lg px-2.5 py-1 tabular-nums whitespace-nowrap">
                        {formatMoney(dest.estimatedDailyBudgetUsd, currency, rates)}/day
                      </span>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col">
                    <p className="text-sm text-white/75 line-clamp-2 flex-1 leading-relaxed">
                      {dest.shortDescription}
                    </p>
                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="text-white/55">{dest.bestTimeToVisit}</span>
                      <span className="font-semibold text-[#00D6C9] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
                        Explore <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </article>
              </ScrollReveal>
            ))}
          </div>

          <ScrollReveal delayMs={180}>
            <div className="mt-10 text-center">
              <button
                type="button"
                onClick={() => onNavigate('destinations')}
                className="hero-btn-secondary px-6 py-2.5 rounded-xl bg-[#002B50]/65 hover:bg-[#002B50] text-[#00D6C9] border border-[#00D6C9]/40 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {t.exploreDestinations}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 4. Why Choose TripMate AI — Continuous Deep Navy Theme with 4 Feature Cards */}
      <section className="relative bg-gradient-to-b from-[#001B3D] via-[#002447] to-[#001B3D] py-16 sm:py-20 border-t border-white/10 overflow-hidden">
        <div
          className="absolute bottom-0 right-0 w-[34rem] h-[20rem] bg-[radial-gradient(ellipse_at_center,rgba(0,214,201,0.12),transparent_72%)] pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto mb-12">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00D6C9] mb-2">
                Built For Smarter Journeys
              </div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl text-white tracking-tight">
                Why Choose <span className="text-[#00D6C9]">TripMate AI</span>
              </h2>
              <p className="text-sm sm:text-base text-white/70 mt-3 leading-relaxed">
                Everything you need to discover routes, compare options, visualize stops, and travel with confidence.
              </p>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {[
              {
                icon: Sparkles,
                title: 'Smart AI Planning',
                description:
                  'Personalized day-by-day itineraries coordinated by specialized travel planning agents tailored to your style and diet.',
                action: () => onNavigate('plan'),
                cta: 'Start planning',
              },
              {
                icon: BadgePercent,
                title: 'Best Deals',
                description:
                  'Compare flights, hotels, trains, and buses across 9 live currencies with clear budget guardrails and savings tips.',
                action: () => onNavigate('flights'),
                cta: 'Compare options',
              },
              {
                icon: MapIcon,
                title: 'Interactive Maps',
                description:
                  'Visualize hotels, landmarks, and daily stops clustered neatly on interactive maps to cut down transit time.',
                action: () => onNavigate('hotels'),
                cta: 'Explore stays',
              },
              {
                icon: Headphones,
                title: '24/7 Assistance',
                description:
                  'Ask questions in 8 languages anytime—refine schedules, find local dining, or get instant weather-aware tips.',
                action: () => onOpenChat('Help me plan an unforgettable international trip.'),
                cta: 'Chat with AI',
              },
            ].map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <ScrollReveal key={feature.title} delayMs={idx * 80} className="h-full">
                  <div
                    onClick={feature.action}
                    className="navy-glass-card group h-full rounded-2xl p-6 flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <div className="w-12 h-12 rounded-xl bg-[#00D6C9]/14 border border-[#00D6C9]/35 flex items-center justify-center mb-5 group-hover:bg-[#00D6C9]/22 group-hover:shadow-[0_0_20px_-4px_rgba(0,214,201,0.5)] transition-all">
                        <Icon className="w-6 h-6 text-[#00D6C9]" />
                      </div>
                      <h3 className="font-display font-bold text-lg text-white">
                        {feature.title}
                      </h3>
                      <p className="text-sm text-white/70 mt-2.5 leading-relaxed">
                        {feature.description}
                      </p>
                    </div>
                    <div className="mt-5 pt-3 border-t border-white/10 text-xs font-semibold text-[#00D6C9] inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
                      <span>{feature.cta}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Deep Navy Footer */}
      <footer className="bg-[#00132C] border-t border-white/10 text-white/75">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col md:flex-row justify-between gap-8">
          <div>
            <div className="font-display font-bold text-lg text-white flex items-center gap-1.5">
              <span>TripMate</span>
              <span className="text-[#00D6C9]">AI</span>
            </div>
            <p className="text-sm text-white/65 mt-2 max-w-sm">
              {t.tagline}
            </p>
            <p className="text-xs text-white/45 mt-4 max-w-md leading-relaxed">
              Flight, hotel, train, and bus prices shown without connected live booking providers are indicative estimates for planning. Verify live availability directly with official providers.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-10 gap-y-2.5 text-sm">
            <button type="button" onClick={() => onNavigate('plan')} className="text-left hover:text-[#00D6C9] transition-colors cursor-pointer">{t.navPlan}</button>
            <button type="button" onClick={() => onNavigate('destinations')} className="text-left hover:text-[#00D6C9] transition-colors cursor-pointer">{t.navDestinations}</button>
            <button type="button" onClick={() => onNavigate('flights')} className="text-left hover:text-[#00D6C9] transition-colors cursor-pointer">{t.navFlights}</button>
            <button type="button" onClick={() => onNavigate('hotels')} className="text-left hover:text-[#00D6C9] transition-colors cursor-pointer">{t.navHotels}</button>
            <button type="button" onClick={() => onNavigate('trains')} className="text-left hover:text-[#00D6C9] transition-colors cursor-pointer">{t.navTrains}</button>
            <button type="button" onClick={() => onNavigate('buses')} className="text-left hover:text-[#00D6C9] transition-colors cursor-pointer">{t.navBuses}</button>
            <button type="button" onClick={() => onNavigate('trips')} className="text-left hover:text-[#00D6C9] transition-colors cursor-pointer">{t.navTrips}</button>
            <button type="button" onClick={() => onNavigate('bookings')} className="text-left hover:text-[#00D6C9] transition-colors cursor-pointer">{t.navBookings}</button>
            <button type="button" onClick={() => onNavigate('preferences')} className="text-left hover:text-[#00D6C9] transition-colors cursor-pointer">{t.navPreferences}</button>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-white/45">
          © {new Date().getFullYear()} TripMate AI. Built for thoughtful, informed travel planning.
        </div>
      </footer>
    </div>
  );
}
