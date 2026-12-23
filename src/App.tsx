import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import { FALLBACK_USD_RATES } from './lib/currency.ts';
import { Navbar } from './components/Navbar.tsx';
import { HomePage } from './components/HomePage.tsx';
import { DestinationsView } from './components/DestinationsView.tsx';
import { FoodRecommendationsView } from './components/FoodRecommendationsView.tsx';
import { BusesView, FlightsView, HotelsView, TrainsView } from './components/TransportViews.tsx';
import { TripPlannerView } from './components/TripPlannerView.tsx';
import {
  MyBookingsView,
  MyTripsView,
  PreferencesView,
} from './components/MyTripsAndBookingsViews.tsx';
import { FloatingAssistant } from './components/FloatingAssistant.tsx';
import { ProfileAndBookingView } from './components/ProfileAndBookingView.tsx';
import { WeatherPackingView } from './components/WeatherPackingView.tsx';
import { ExpenseTrackerView } from './components/ExpenseTrackerView.tsx';
import { ReviewsView } from './components/ReviewsView.tsx';
import type {
  BookingDraft,
  BookingRecord,
  CurrencyCode,
  CurrencyRatesResponse,
  DestinationItem,
  LanguageCode,
  NavPage,
  SavedTripRecord,
  SharedTripContext,
  TripPlan,
  UserPreferencesData,
} from './types/travel.ts';

function defaultFutureIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function loadLocalTripContext(): SharedTripContext {
  const fallback: SharedTripContext = {
    origin: 'Hyderabad',
    destination: 'Paris',
    startDate: defaultFutureIso(14),
    endDate: defaultFutureIso(18),
    travellers: 2,
    rooms: 1,
  };
  try {
    const raw = localStorage.getItem('tripmate_trip_context');
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SharedTripContext>;
    return {
      origin: typeof parsed.origin === 'string' && parsed.origin ? parsed.origin : fallback.origin,
      destination:
        typeof parsed.destination === 'string' && parsed.destination
          ? parsed.destination
          : fallback.destination,
      startDate:
        typeof parsed.startDate === 'string' && parsed.startDate
          ? parsed.startDate
          : fallback.startDate,
      endDate:
        typeof parsed.endDate === 'string' && parsed.endDate
          ? parsed.endDate
          : fallback.endDate,
      travellers:
        typeof parsed.travellers === 'number' && parsed.travellers >= 1
          ? parsed.travellers
          : fallback.travellers,
      rooms:
        typeof parsed.rooms === 'number' && parsed.rooms >= 1
          ? parsed.rooms
          : fallback.rooms,
    };
  } catch {
    return fallback;
  }
}

const DEFAULT_PREFS: UserPreferencesData = {
  language: 'en',
  currency: 'INR',
  defaultBudgetUsd: 1200,
  accommodationType: 'Mid-range',
  dietaryPreference: 'Vegetarian',
  preferredActivities: ['Sightseeing', 'Local Food', 'Culture'],
  travelStyle: 'Balanced',
  defaultTravellers: 2,
};

function loadLocalPrefs(): UserPreferencesData {
  try {
    const raw = localStorage.getItem('tripmate_prefs');
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<UserPreferencesData>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('home');
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [preferences, setPreferences] = useState<UserPreferencesData>(loadLocalPrefs);
  const [ratesInfo, setRatesInfo] = useState<CurrencyRatesResponse>({
    base: 'USD',
    rates: FALLBACK_USD_RATES,
    source: 'Initial Reference Rates',
    isEstimate: true,
    updatedAt: new Date().toISOString(),
  });

  const [savedTrips, setSavedTrips] = useState<SavedTripRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [activePlan, setActivePlan] = useState<TripPlan | null>(null);
  const [plannerInitialForm, setPlannerInitialForm] = useState<{
    origin?: string;
    destination?: string;
    startDate?: string;
    endDate?: string;
    travellers?: number;
    rooms?: number;
    budgetUsd?: number;
    dietaryPreference?: UserPreferencesData['dietaryPreference'];
    travelStyle?: string;
  } | null>(null);
  const [plannerAutoTrigger, setPlannerAutoTrigger] = useState(false);

  const [selectedDest, setSelectedDest] = useState<DestinationItem | null>(null);
  const [tripContext, setTripContext] = useState<SharedTripContext>(loadLocalTripContext);
  const [bookingDraft, setBookingDraft] = useState<BookingDraft | null>(null);
  const [profileTab, setProfileTab] = useState<'profile' | 'documents' | 'review'>('profile');

  const updateTripContext = (patch: Partial<SharedTripContext>) => {
    setTripContext((prev) => {
      const next: SharedTripContext = { ...prev, ...patch };
      if (patch.startDate && next.endDate && next.endDate < patch.startDate) {
        next.endDate = patch.startDate;
      }
      if (patch.endDate && next.startDate && patch.endDate < next.startDate) {
        next.endDate = next.startDate;
      }
      try {
        localStorage.setItem('tripmate_trip_context', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const [chatOpen, setChatOpen] = useState(false);
  const [chatPrompt, setChatPrompt] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'info' | 'error' } | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const showToast = (message: string, type: 'info' | 'error' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Load live currency exchange rates on boot
  useEffect(() => {
    fetch('/api/currency-rates')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CurrencyRatesResponse | null) => {
        if (data?.rates) setRatesInfo(data);
      })
      .catch(() => {
        // fallback already active
      });
  }, []);

  // Firebase auth state + PostgreSQL hydration
  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const [prefRes, tripsRes, bookRes] = await Promise.all([
            authFetch('/api/preferences'),
            authFetch('/api/my-trips'),
            authFetch('/api/my-bookings'),
          ]);
          if (prefRes.ok) {
            const p = await prefRes.json();
            if (p.preferences) {
              setPreferences(p.preferences);
              localStorage.setItem('tripmate_prefs', JSON.stringify(p.preferences));
            }
          }
          if (tripsRes.ok) {
            const tr = await tripsRes.json();
            setSavedTrips(tr.trips ?? []);
          }
          if (bookRes.ok) {
            const bk = await bookRes.json();
            setBookings(bk.bookings ?? []);
          }
        } catch (err) {
          console.warn('Could not sync user account data:', err);
        }
      } else {
        setSavedTrips([]);
        setBookings([]);
      }
    });
  }, []);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in successfully. Your trips and preferences will sync automatically.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in was cancelled.', 'error');
    }
  };

  const handleSignOut = async () => {
    await logOut();
    showToast('Signed out.');
  };

  const handleChangeLanguage = (language: LanguageCode) => {
    const next = { ...preferences, language };
    setPreferences(next);
    localStorage.setItem('tripmate_prefs', JSON.stringify(next));
    if (user) {
      void authFetch('/api/preferences', {
        method: 'POST',
        body: JSON.stringify(next),
      }).catch(() => undefined);
    }
  };

  const handleChangeCurrency = (currency: CurrencyCode) => {
    const next = { ...preferences, currency };
    setPreferences(next);
    localStorage.setItem('tripmate_prefs', JSON.stringify(next));
    if (user) {
      void authFetch('/api/preferences', {
        method: 'POST',
        body: JSON.stringify(next),
      }).catch(() => undefined);
    }
  };

  const handleSavePreferences = async (next: UserPreferencesData) => {
    setPreferences(next);
    localStorage.setItem('tripmate_prefs', JSON.stringify(next));
    if (user) {
      const res = await authFetch('/api/preferences', {
        method: 'POST',
        body: JSON.stringify(next),
      });
      if (!res.ok) {
        showToast('Could not save preferences to your account.', 'error');
        return;
      }
    }
    showToast('Travel preferences saved.');
  };

  const handleSaveTrip = async (plan: TripPlan) => {
    if (!user) {
      showToast('Please sign in with Google to save trips to your cloud account.', 'info');
      void handleSignIn();
      return;
    }
    try {
      const res = await authFetch('/api/save-trip', {
        method: 'POST',
        body: JSON.stringify({ plan, currency: preferences.currency }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save trip.');
      setSavedTrips((prev) => {
        const filtered = prev.filter((t) => t.threadId !== data.trip.threadId);
        return [data.trip, ...filtered];
      });
      showToast('Trip saved to My Trips.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save trip.', 'error');
    }
  };

  const handleDeleteTrip = async (id: number) => {
    try {
      const res = await authFetch(`/api/trips/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setSavedTrips((prev) => prev.filter((t) => t.id !== id));
      showToast('Trip removed.');
    } catch {
      showToast('Could not delete trip.', 'error');
    }
  };

  const handleSaveBookingRef = async (payload: {
    category: 'flight' | 'hotel' | 'train' | 'bus';
    provider: string;
    referenceCode?: string;
    title: string;
    travelDate: string;
    amountUsd: number;
    bookingUrl: string;
    details?: Record<string, string | number | undefined>;
  }) => {
    if (!user) {
      showToast('Sign in with Google to save booking references.', 'info');
      void handleSignIn();
      return;
    }
    try {
      const refCode = payload.referenceCode || `REF-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const res = await authFetch('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          category: payload.category,
          provider: payload.provider,
          referenceCode: refCode,
          title: payload.title,
          travelDate: payload.travelDate,
          amountUsd: payload.amountUsd,
          bookingUrl: payload.bookingUrl,
          details: payload.details ?? {},
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save booking reference.');
      setBookings((prev) => [data.booking, ...prev]);
      showToast('Reference saved under My Bookings (marked unverified until confirmed externally).');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save booking reference.', 'error');
    }
  };

  const handleStartBookingReview = (draft: BookingDraft) => {
    setBookingDraft(draft);
    setProfileTab('review');
    navigate('profile');
  };

  const handleSaveReviewedBooking = async (payload: {
    category: 'flight' | 'hotel' | 'train' | 'bus';
    provider: string;
    referenceCode?: string;
    title: string;
    travelDate: string;
    amountUsd: number;
    bookingUrl: string;
    status: string;
    details: Record<string, string | number | undefined>;
  }): Promise<boolean> => {
    if (!user) {
      showToast('Sign in with Google to save your booking review.', 'info');
      void handleSignIn();
      return false;
    }
    try {
      const refCode = payload.referenceCode || `REV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const allowedStatus =
        payload.status === 'Pending External Provider Confirmation'
          ? 'Pending External Provider Confirmation'
          : 'Saved Reference (Unverified)';
      const res = await authFetch('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          category: payload.category,
          provider: payload.provider,
          referenceCode: refCode,
          title: payload.title,
          travelDate: payload.travelDate,
          amountUsd: payload.amountUsd,
          bookingUrl: payload.bookingUrl,
          status: allowedStatus,
          details: payload.details ?? {},
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save booking review.');
      setBookings((prev) => [data.booking, ...prev]);
      showToast('Booking review saved as Pending External Provider Confirmation.');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save booking review.', 'error');
      return false;
    }
  };

  const handleUpdateBookingStatus = async (
    id: number,
    status: 'Saved Reference (Unverified)' | 'Pending External Provider Confirmation' | 'Cancelled by User',
  ) => {
    try {
      const res = await authFetch(`/api/bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update booking status.');
      setBookings((prev) => prev.map((b) => (b.id === id ? data.booking : b)));
      showToast(`Booking status updated to "${status}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update booking status.', 'error');
    }
  };

  const handleDeleteBooking = async (id: number) => {
    try {
      const res = await authFetch(`/api/bookings/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to remove');
      setBookings((prev) => prev.filter((b) => b.id !== id));
      showToast('Booking reference deleted.');
    } catch {
      showToast('Unable to remove booking reference.', 'error');
    }
  };

  const navigate = (page: NavPage) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddMealToItinerary = (params: {
    dayNumber: number;
    slot: 'Breakfast' | 'Lunch' | 'Evening' | 'Dinner';
    title: string;
    restaurantOrSpot: string;
    area: string;
    description: string;
    estimatedCostUsd: number;
  }) => {
    if (!activePlan) {
      showToast('Create a trip plan first to add meals to your itinerary.', 'info');
      return;
    }
    const period: 'Morning' | 'Afternoon' | 'Evening' =
      params.slot === 'Breakfast' ? 'Morning' : params.slot === 'Lunch' ? 'Afternoon' : 'Evening';
    const timeLabel =
      params.slot === 'Breakfast'
        ? '08:30 AM'
        : params.slot === 'Lunch'
          ? '01:00 PM'
          : params.slot === 'Evening'
            ? '05:00 PM'
            : '08:00 PM';

    setActivePlan((prev) => {
      if (!prev) return prev;
      const newActivity = {
        id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        period,
        time: timeLabel,
        title: `${params.slot}: ${params.title}`,
        description: params.description,
        location: params.area,
        duration: params.slot === 'Evening' ? '45 min' : '1 hr 15 min',
        transport: 'Walk / Local taxi',
        restaurantSuggestion: params.restaurantOrSpot,
        estimatedCostUsd: params.estimatedCostUsd,
        tip: 'Optional food stop added from Food & Restaurants guide. Verify hours and dietary details locally.',
      };
      const updatedItinerary = prev.itinerary.map((day) =>
        day.day === params.dayNumber
          ? { ...day, activities: [...day.activities, newActivity] }
          : day,
      );
      const addedTotalUsd = params.estimatedCostUsd * Math.max(1, prev.travellers);
      const nextFoodUsd = Math.round(prev.budget.foodUsd + addedTotalUsd);
      const nextTotalUsd = Math.round(prev.budget.totalEstimatedUsd + addedTotalUsd);
      const nextPerPerson = Math.round(nextTotalUsd / Math.max(1, prev.travellers));
      return {
        ...prev,
        itinerary: updatedItinerary,
        budget: {
          ...prev.budget,
          foodUsd: nextFoodUsd,
          totalEstimatedUsd: nextTotalUsd,
          costPerPersonUsd: nextPerPerson,
          isOverBudget: nextTotalUsd > prev.budget.targetBudgetUsd,
        },
      };
    });
    showToast(`Added ${params.slot} (${params.title}) to Day ${params.dayNumber} and updated your food budget.`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0B1F3A]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <Navbar
        activePage={activePage}
        onNavigate={navigate}
        language={preferences.language}
        onChangeLanguage={handleChangeLanguage}
        currency={preferences.currency}
        onChangeCurrency={handleChangeCurrency}
        user={user}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        isOverlay={
          activePage === 'home' ||
          activePage === 'plan' ||
          activePage === 'food' ||
          activePage === 'profile' ||
          activePage === 'weather' ||
          activePage === 'expenses' ||
          activePage === 'reviews'
        }
      />

      {ratesInfo.isEstimate && activePage !== 'home' && (
        <div className="bg-[#FFFBEB] border-b border-[#FDE68A] px-4 py-1.5 text-center text-[11.5px] text-[#92400E]">
          Showing reference currency estimates ({ratesInfo.source}).
        </div>
      )}

      <main className="flex-1">
        {activePage === 'home' && (
          <HomePage
            language={preferences.language}
            currency={preferences.currency}
            rates={ratesInfo.rates}
            tripContext={tripContext}
            onUpdateTripContext={updateTripContext}
            onNavigate={navigate}
            onStartSearch={(params) => {
              updateTripContext(params);
              setPlannerInitialForm({
                budgetUsd: preferences.defaultBudgetUsd,
                dietaryPreference: preferences.dietaryPreference,
                travelStyle: preferences.travelStyle,
              });
              setPlannerAutoTrigger(true);
              navigate('plan');
            }}
            onSelectDestination={(dest) => {
              setSelectedDest(dest);
              navigate('destinations');
            }}
            onOpenChat={(prompt) => {
              if (prompt) setChatPrompt(prompt);
              setChatOpen(true);
            }}
          />
        )}

        {activePage === 'destinations' && (
          <DestinationsView
            language={preferences.language}
            currency={preferences.currency}
            rates={ratesInfo.rates}
            initialSelected={selectedDest}
            onClearSelected={() => setSelectedDest(null)}
            onPlanDestination={(dest) => {
              updateTripContext({ destination: dest.name });
              setPlannerInitialForm({
                budgetUsd: Math.max(400, dest.estimatedDailyBudgetUsd * 4 * tripContext.travellers),
                dietaryPreference: preferences.dietaryPreference,
                travelStyle: preferences.travelStyle,
              });
              setPlannerAutoTrigger(true);
              navigate('plan');
            }}
            onSearchFlightsTo={(name) => {
              updateTripContext({ destination: name });
              navigate('flights');
            }}
            onSearchHotelsIn={(name) => {
              updateTripContext({ destination: name });
              navigate('hotels');
            }}
          />
        )}

        {activePage === 'food' && (
          <FoodRecommendationsView
            language={preferences.language}
            currency={preferences.currency}
            rates={ratesInfo.rates}
            tripContext={tripContext}
            onUpdateTripContext={updateTripContext}
            defaultDietary={preferences.dietaryPreference}
            activePlan={activePlan}
            onAddMealToItinerary={handleAddMealToItinerary}
          />
        )}

        {activePage === 'plan' && (
          <TripPlannerView
            language={preferences.language}
            currency={preferences.currency}
            rates={ratesInfo.rates}
            tripContext={tripContext}
            onUpdateTripContext={updateTripContext}
            activePlan={activePlan}
            onUpdatePlan={setActivePlan}
            onSaveTrip={handleSaveTrip}
            initialForm={plannerInitialForm}
            autoTrigger={plannerAutoTrigger}
            onAutoTriggered={() => setPlannerAutoTrigger(false)}
            onOpenFoodGuide={() => navigate('food')}
          />
        )}

        {activePage === 'flights' && (
          <FlightsView
            currency={preferences.currency}
            rates={ratesInfo.rates}
            tripContext={tripContext}
            onUpdateTripContext={updateTripContext}
            onSaveBookingRef={handleStartBookingReview}
          />
        )}

        {activePage === 'hotels' && (
          <HotelsView
            currency={preferences.currency}
            rates={ratesInfo.rates}
            tripContext={tripContext}
            onUpdateTripContext={updateTripContext}
            onSaveBookingRef={handleStartBookingReview}
          />
        )}

        {activePage === 'trains' && (
          <TrainsView
            currency={preferences.currency}
            rates={ratesInfo.rates}
            tripContext={tripContext}
            onUpdateTripContext={updateTripContext}
            onSaveBookingRef={handleStartBookingReview}
          />
        )}

        {activePage === 'buses' && (
          <BusesView
            currency={preferences.currency}
            rates={ratesInfo.rates}
            tripContext={tripContext}
            onUpdateTripContext={updateTripContext}
            onSaveBookingRef={handleStartBookingReview}
          />
        )}

        {activePage === 'trips' && (
          <MyTripsView
            user={user}
            trips={savedTrips}
            currency={preferences.currency}
            rates={ratesInfo.rates}
            onSignIn={handleSignIn}
            onOpenTrip={(trip) => {
              setActivePlan(trip.plan);
              navigate('plan');
            }}
            onDeleteTrip={handleDeleteTrip}
            onPlanNew={() => navigate('plan')}
          />
        )}

        {activePage === 'bookings' && (
          <MyBookingsView
            user={user}
            bookings={bookings}
            currency={preferences.currency}
            rates={ratesInfo.rates}
            onSignIn={handleSignIn}
            onAddBooking={async (payload) => {
              await handleSaveBookingRef(payload);
            }}
            onUpdateBookingStatus={handleUpdateBookingStatus}
            onDeleteBooking={handleDeleteBooking}
          />
        )}

        {activePage === 'weather' && (
          <WeatherPackingView
            tripContext={tripContext}
            onAskAiPacking={(prompt) => {
              setChatPrompt(prompt);
              setChatOpen(true);
            }}
          />
        )}

        {activePage === 'expenses' && (
          <ExpenseTrackerView
            user={user}
            trips={savedTrips}
            currency={preferences.currency}
            rates={ratesInfo.rates}
            onSignIn={handleSignIn}
            onNotify={showToast}
          />
        )}

        {activePage === 'reviews' && (
          <ReviewsView
            user={user}
            onSignIn={handleSignIn}
            onNotify={showToast}
          />
        )}

        {activePage === 'profile' && (
          <ProfileAndBookingView
            user={user}
            currency={preferences.currency}
            rates={ratesInfo.rates}
            initialTab={profileTab}
            bookingDraft={bookingDraft}
            onClearDraft={() => setBookingDraft(null)}
            onSignIn={handleSignIn}
            onSaveReviewedBooking={handleSaveReviewedBooking}
            onOpenBookings={() => navigate('bookings')}
            onNotify={showToast}
          />
        )}

        {activePage === 'preferences' && (
          <PreferencesView
            user={user}
            preferences={preferences}
            onSavePreferences={handleSavePreferences}
            onSignIn={handleSignIn}
          />
        )}
      </main>

      <FloatingAssistant
        open={chatOpen}
        onToggle={setChatOpen}
        language={preferences.language}
        currency={preferences.currency}
        activeTrip={activePlan}
        pendingPrompt={chatPrompt}
        onClearPendingPrompt={() => setChatPrompt(null)}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-lg shadow-lg text-sm font-medium ${
            toast.type === 'error'
              ? 'bg-[#991B1B] text-white'
              : 'bg-[#0B1F3A] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
