import { useEffect, useState } from 'react';
import { ChevronDown, Globe, Menu, User, X } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { CURRENCIES } from '../lib/currency.ts';
import { LANGUAGES, TRANSLATIONS } from '../i18n/translations.ts';
import type { CurrencyCode, LanguageCode, NavPage } from '../types/travel.ts';

interface NavbarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  currency: CurrencyCode;
  onChangeCurrency: (curr: CurrencyCode) => void;
  user: FirebaseUser | null;
  onSignIn: () => void;
  onSignOut: () => void;
  isOverlay?: boolean;
}

export function Navbar({
  activePage,
  onNavigate,
  language,
  onChangeLanguage,
  currency,
  onChangeCurrency,
  user,
  onSignIn,
  onSignOut,
  isOverlay = false,
}: NavbarProps) {
  const t = TRANSLATIONS[language];
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const primaryLinks: Array<{ id: NavPage; label: string }> = [
    { id: 'home', label: t.navHome },
    { id: 'plan', label: t.navPlan },
    { id: 'destinations', label: t.navDestinations },
    { id: 'food', label: 'Food' },
    { id: 'flights', label: t.navFlights },
    { id: 'hotels', label: t.navHotels },
  ];

  const secondaryLinks: Array<{ id: NavPage; label: string }> = [
    { id: 'trains', label: t.navTrains },
    { id: 'buses', label: t.navBuses },
    { id: 'trips', label: t.navTrips },
    { id: 'bookings', label: t.navBookings },
    { id: 'weather', label: 'Weather & Packing' },
    { id: 'expenses', label: 'Expense Tracker' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'profile', label: 'My Profile' },
    { id: 'preferences', label: t.navPreferences },
  ];

  const handleNav = (page: NavPage) => {
    onNavigate(page);
    setMobileOpen(false);
    setMoreOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-300 ${
        isOverlay
          ? scrolled
            ? 'bg-[#001B3D]/95 backdrop-blur-xl border-b border-[#00D6C9]/20 shadow-lg shadow-[#000B1C]/55 text-white'
            : 'bg-[#001B3D]/55 backdrop-blur-md border-b border-white/10 text-white'
          : scrolled
            ? 'bg-white/98 backdrop-blur-xl border-b border-[#CBD5E1] shadow-sm text-[#0B1F3A]'
            : 'bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] text-[#0B1F3A]'
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand Zone: clean single wordmark with bright turquoise glow */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="animate-logo-glow font-display font-bold text-lg tracking-tight whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00D6C9] transition-transform duration-200 hover:scale-[1.02]"
        >
          <span>TripMate</span>
          <span className={isOverlay ? 'text-[#00D6C9]' : 'text-[#0D9488]'}>AI</span>
        </button>

        {/* Desktop Nav Links */}
        <nav className="hidden lg:flex items-center gap-3 xl:gap-4 text-[13px] font-medium">
          {primaryLinks.map((link) => {
            const active = activePage === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors border-b-2 ${
                  active
                    ? isOverlay
                      ? 'border-[#00D6C9] text-[#00D6C9]'
                      : 'border-[#0D9488] text-[#0D9488]'
                    : isOverlay
                      ? 'border-transparent text-white/85 hover:text-[#00D6C9]'
                      : 'border-transparent text-[#334155] hover:text-[#0B1F3A]'
                }`}
              >
                {link.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => handleNav('trains')}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors border-b-2 ${
              activePage === 'trains'
                ? isOverlay
                  ? 'border-[#00D6C9] text-[#00D6C9]'
                  : 'border-[#0D9488] text-[#0D9488]'
                : isOverlay
                  ? 'border-transparent text-white/85 hover:text-[#00D6C9]'
                  : 'border-transparent text-[#334155] hover:text-[#0B1F3A]'
            }`}
          >
            {t.navTrains}
          </button>

          <button
            type="button"
            onClick={() => handleNav('buses')}
            className={`whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors border-b-2 ${
              activePage === 'buses'
                ? isOverlay
                  ? 'border-[#00D6C9] text-[#00D6C9]'
                  : 'border-[#0D9488] text-[#0D9488]'
                : isOverlay
                  ? 'border-transparent text-white/85 hover:text-[#00D6C9]'
                  : 'border-transparent text-[#334155] hover:text-[#0B1F3A]'
            }`}
          >
            {t.navBuses}
          </button>

          {/* Show My Trips & My Bookings directly on wide desktop screens */}
          <button
            type="button"
            onClick={() => handleNav('trips')}
            className={`hidden xl:inline-block whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors border-b-2 ${
              activePage === 'trips'
                ? isOverlay
                  ? 'border-[#00D6C9] text-[#00D6C9]'
                  : 'border-[#0D9488] text-[#0D9488]'
                : isOverlay
                  ? 'border-transparent text-white/85 hover:text-[#00D6C9]'
                  : 'border-transparent text-[#334155] hover:text-[#0B1F3A]'
            }`}
          >
            {t.navTrips}
          </button>

          <button
            type="button"
            onClick={() => handleNav('bookings')}
            className={`hidden xl:inline-block whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors border-b-2 ${
              activePage === 'bookings'
                ? isOverlay
                  ? 'border-[#00D6C9] text-[#00D6C9]'
                  : 'border-[#0D9488] text-[#0D9488]'
                : isOverlay
                  ? 'border-transparent text-white/85 hover:text-[#00D6C9]'
                  : 'border-transparent text-[#334155] hover:text-[#0B1F3A]'
            }`}
          >
            {t.navBookings}
          </button>

          {/* Compact dropdown for tools & extra pages */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={`whitespace-nowrap shrink-0 py-1 flex items-center gap-1 cursor-pointer transition-colors border-b-2 ${
                ['weather', 'expenses', 'reviews', 'profile', 'preferences'].includes(activePage) ||
                ['trips', 'bookings'].includes(activePage)
                  ? isOverlay
                    ? 'border-[#00D6C9] text-[#00D6C9]'
                    : 'border-[#0D9488] text-[#0D9488]'
                  : isOverlay
                    ? 'border-transparent text-white/85 hover:text-[#00D6C9]'
                    : 'border-transparent text-[#334155] hover:text-[#0B1F3A]'
              }`}
            >
              More
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {moreOpen && (
              <div
                onMouseLeave={() => setMoreOpen(false)}
                className={`absolute right-0 mt-2 w-52 rounded-lg shadow-xl py-1.5 z-50 ${
                  isOverlay
                    ? 'bg-[#002B50] border border-[#00D6C9]/25 text-white'
                    : 'bg-white border border-[#E2E8F0] text-[#0B1F3A]'
                }`}
              >
                {(['trips', 'bookings', 'weather', 'expenses', 'reviews', 'profile', 'preferences'] as NavPage[]).map((id) => {
                  const item = secondaryLinks.find((s) => s.id === id);
                  if (!item) return null;
                  const hideOnXl = id === 'trips' || id === 'bookings' ? 'xl:hidden' : '';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleNav(id)}
                      className={`w-full text-left px-4 py-2 text-sm cursor-pointer ${hideOnXl} ${
                        isOverlay
                          ? activePage === id
                            ? 'text-[#00D6C9] font-semibold bg-[#001B3D]/50'
                            : 'text-white/85 hover:bg-[#001B3D]/60 hover:text-white'
                          : activePage === id
                            ? 'text-[#0D9488] font-semibold hover:bg-[#F0F7FF]'
                            : 'text-[#334155] hover:bg-[#F0F7FF]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Controls Zone: Currency + Language + Profile/Auth */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <select
            aria-label="Currency selector"
            value={currency}
            onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
            className={`text-xs font-mono font-medium rounded-md px-2 py-1.5 border cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00D6C9] ${
              isOverlay
                ? 'bg-[#002B50]/75 border-[#00D6C9]/25 text-white'
                : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0B1F3A]'
            }`}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code} className="text-[#0B1F3A] bg-white">
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>

          <div className="relative flex items-center">
            <Globe className={`w-3.5 h-3.5 absolute left-2 pointer-events-none ${isOverlay ? 'text-[#00D6C9]' : 'text-[#64748B]'}`} />
            <select
              aria-label="Language selector"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              className={`text-xs font-medium rounded-md pl-7 pr-2 py-1.5 border cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00D6C9] ${
                isOverlay
                  ? 'bg-[#002B50]/75 border-[#00D6C9]/25 text-white'
                  : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0B1F3A]'
              }`}
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="text-[#0B1F3A] bg-white">
                  {l.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          {user ? (
            <div className="flex items-center gap-1.5 pl-1">
              <button
                type="button"
                onClick={() => handleNav('profile')}
                aria-label="My Profile"
                className={`text-xs font-medium px-2.5 py-1.5 rounded-md border flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  isOverlay
                    ? 'border-[#00D6C9]/30 bg-[#002B50]/70 text-white hover:border-[#00D6C9]'
                    : 'border-[#E2E8F0] text-[#0B1F3A] hover:bg-[#F0F7FF]'
                }`}
              >
                <User className={`w-3.5 h-3.5 ${isOverlay ? 'text-[#00D6C9]' : 'text-[#0D9488]'}`} />
                <span className="max-w-[84px] truncate">{user.displayName?.split(' ')[0] || 'Account'}</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className={`text-xs font-medium px-2 py-1.5 rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                  isOverlay ? 'text-white/75 hover:text-white' : 'text-[#64748B] hover:text-[#0B1F3A]'
                }`}
              >
                {t.signOut}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleNav('profile')}
                aria-label="My Profile"
                className={`p-1.5 rounded-full border cursor-pointer transition-colors ${
                  isOverlay
                    ? 'border-[#00D6C9]/35 bg-[#002B50]/70 text-[#00D6C9] hover:border-[#00D6C9] hover:bg-[#002B50]'
                    : 'border-[#CBD5E1] text-[#0B1F3A] hover:bg-[#F0F7FF]'
                }`}
              >
                <User className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onSignIn}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isOverlay
                    ? 'bg-[#00D6C9] text-[#001B3D] hover:bg-[#1be8dc]'
                    : 'bg-[#0D9488] text-white hover:bg-[#0F766E]'
                }`}
              >
                {t.signIn}
              </button>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((v) => !v)}
          className="lg:hidden p-2 rounded-md cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className={`lg:hidden px-4 py-4 space-y-4 border-t ${
            isOverlay
              ? 'bg-[#001B3D]/98 backdrop-blur-xl text-white border-[#00D6C9]/20'
              : 'bg-white text-[#0B1F3A] border-[#E2E8F0]'
          }`}
        >
          <div className="grid grid-cols-2 gap-1.5">
            {[...primaryLinks, ...secondaryLinks].map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`text-left px-3 py-2.5 rounded-md text-sm font-medium cursor-pointer ${
                  isOverlay
                    ? activePage === link.id
                      ? 'bg-[#002B50] text-[#00D6C9]'
                      : 'text-white/85 hover:bg-[#002B50]/70 hover:text-white'
                    : activePage === link.id
                      ? 'bg-[#F0F7FF] text-[#0D9488]'
                      : 'text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                {link.label}
              </button>
            ))}
          </div>
          <div
            className={`pt-3 border-t flex flex-wrap gap-2 items-center justify-between ${
              isOverlay ? 'border-white/10' : 'border-[#E2E8F0]'
            }`}
          >
            <div className="flex gap-2">
              <select
                value={currency}
                onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
                className={`text-xs font-mono border rounded-md px-2 py-2 ${
                  isOverlay
                    ? 'bg-[#002B50] border-[#00D6C9]/30 text-white'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0B1F3A]'
                }`}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code} className="bg-white text-[#0B1F3A]">
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
              <select
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
                className={`text-xs border rounded-md px-2 py-2 ${
                  isOverlay
                    ? 'bg-[#002B50] border-[#00D6C9]/30 text-white'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0B1F3A]'
                }`}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-white text-[#0B1F3A]">
                    {l.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className={`px-4 py-2 text-xs font-semibold rounded-md border ${
                  isOverlay
                    ? 'border-[#00D6C9]/35 text-white hover:bg-[#002B50]'
                    : 'border-[#CBD5E1] text-[#0B1F3A]'
                }`}
              >
                {t.signOut}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignIn();
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-md ${
                  isOverlay
                    ? 'bg-[#00D6C9] text-[#001B3D]'
                    : 'bg-[#0D9488] text-white'
                }`}
              >
                {t.signIn}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
