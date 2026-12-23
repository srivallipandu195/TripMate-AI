export type LanguageCode = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'ml' | 'es' | 'fr';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'JPY' | 'AUD' | 'CAD';

export type DietaryPreference = 'Any' | 'Vegetarian' | 'Vegan' | 'Non-vegetarian' | 'Jain';

export type NavPage =
  | 'home'
  | 'plan'
  | 'destinations'
  | 'food'
  | 'flights'
  | 'hotels'
  | 'trains'
  | 'buses'
  | 'trips'
  | 'bookings'
  | 'weather'
  | 'expenses'
  | 'reviews'
  | 'profile'
  | 'preferences';

export interface DestinationItem {
  id: string;
  name: string;
  country: string;
  region: 'India' | 'International';
  categories: Array<'Popular' | 'International' | 'Indian' | 'Adventure' | 'Beach' | 'Historical' | 'Nature'>;
  shortDescription: string;
  longDescription: string;
  imageUrl?: string;
  accentGradient: string;
  latitude: number;
  longitude: number;
  bestTimeToVisit: string;
  estimatedDailyBudgetUsd: number;
  timezone: string;
  attractions: string[];
  localFoods: string[];
  visaNote: string;
  visaOfficialUrl: string;
  safetyNote: string;
}

export interface WeatherForecastDay {
  date: string;
  maxTempC: number;
  minTempC: number;
  precipProb: number;
  weatherCode: number;
  condition: string;
}

export interface WeatherData {
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  currentTempC: number;
  windSpeedKmh: number;
  humidity?: number;
  condition: string;
  source: string;
  updatedAt: string;
  forecast: WeatherForecastDay[];
  advice: string;
  requestedStartDate?: string;
  requestedEndDate?: string;
  forecastAvailableForDates?: boolean;
  forecastNote?: string;
}

export interface FlightResult {
  id: string;
  airline: string;
  flightNumber: string;
  from: string;
  to: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  durationMinutes: number;
  stops: number;
  travelClass: string;
  estimatedPriceUsd: number;
  isLiveConfirmed: boolean;
  dataLabel: string;
  bookingUrl: string;
  sourceName: string;
}

export interface HotelResult {
  id: string;
  name: string;
  address: string;
  area: string;
  city: string;
  description: string;
  pricePerNightUsd: number;
  rating: number | null;
  category: 'Budget' | 'Mid-range' | 'Boutique' | 'Luxury';
  amenities: string[];
  distanceFromCenterKm: number | null;
  latitude: number;
  longitude: number;
  bookingProvider: string;
  bookingUrl: string;
  isEstimate: boolean;
  imageUrl?: string;
}

export interface TrainResult {
  id: string;
  trainName: string;
  trainNumber: string;
  fromStation: string;
  toStation: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  classes: string[];
  estimatedFareUsd: number;
  bookingUrl: string;
  sourceName: string;
  isEstimate: boolean;
}

export interface BusResult {
  id: string;
  operator: string;
  busType: string;
  fromCity: string;
  toCity: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  estimatedFareUsd: number;
  availableSeatsNote: string;
  bookingUrl: string;
  sourceName: string;
  isEstimate: boolean;
}

export interface ItineraryActivity {
  id: string;
  period: 'Morning' | 'Afternoon' | 'Evening';
  time: string;
  title: string;
  description: string;
  location: string;
  duration: string;
  transport: string;
  restaurantSuggestion: string;
  estimatedCostUsd: number;
  tip: string;
  latitude?: number;
  longitude?: number;
}

export interface ItineraryDay {
  day: number;
  date: string;
  theme: string;
  summary: string;
  activities: ItineraryActivity[];
}

export interface BudgetBreakdown {
  flightsUsd: number;
  hotelsUsd: number;
  foodUsd: number;
  localTransportUsd: number;
  activitiesUsd: number;
  shoppingUsd: number;
  otherUsd: number;
  totalEstimatedUsd: number;
  targetBudgetUsd: number;
  costPerPersonUsd: number;
  isOverBudget: boolean;
  alerts: string[];
  savingsSuggestions: string[];
}

export interface RestaurantRecommendation {
  name: string;
  cuisine: string;
  dietaryTags: string[];
  signatureDish: string;
  area: string;
  priceTier: 'Budget' | 'Moderate' | 'Fine Dining';
  estimatedMealUsd: number;
  latitude?: number;
  longitude?: number;
}

export interface PackingItem {
  id: string;
  category: 'Documents' | 'Clothing' | 'Essentials' | 'Health & Safety' | 'Gear';
  item: string;
  reason: string;
  checked: boolean;
}

export interface AgentStepTrace {
  order: number;
  agentName: string;
  role: string;
  status: 'completed' | 'fallback';
  summary: string;
  durationMs: number;
}

export interface SourceCitation {
  url: string;
  title?: string;
}

export interface TripPlan {
  threadId: string;
  title: string;
  origin: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  travellers: number;
  rooms: number;
  budgetUsd: number;
  language: LanguageCode;
  dietaryPreference: DietaryPreference;
  travelStyle: string;
  overview: string;
  coordinates: { latitude: number; longitude: number };
  recommendedAttractions: Array<{
    name: string;
    category: string;
    description: string;
    estimatedVisitHours: string;
    latitude?: number;
    longitude?: number;
  }>;
  hiddenGems: string[];
  flights: FlightResult[];
  hotels: HotelResult[];
  itinerary: ItineraryDay[];
  budget: BudgetBreakdown;
  restaurants: RestaurantRecommendation[];
  localDishes: string[];
  travelTips: string[];
  safetyGuidance: string[];
  visaGuidance: {
    summary: string;
    officialUrl: string;
  };
  timezone: string;
  packingChecklist: PackingItem[];
  weather: WeatherData | null;
  agentTrace: AgentStepTrace[];
  citations: SourceCitation[];
  generatedAt: string;
  disclaimer: string;
}

export interface SavedTripRecord {
  id: number;
  threadId: string;
  title: string;
  origin: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  travellers: number;
  rooms: number;
  budgetUsd: number;
  estimatedTotalUsd: number;
  currency: CurrencyCode;
  language: LanguageCode;
  dietaryPreference: DietaryPreference;
  travelStyle: string;
  plan: TripPlan;
  createdAt: string;
  updatedAt: string;
}

export interface BookingRecord {
  id: number;
  tripId: number | null;
  category: 'flight' | 'hotel' | 'train' | 'bus';
  provider: string;
  referenceCode: string;
  title: string;
  details: Record<string, string | number | undefined>;
  travelDate: string;
  amountUsd: number;
  status: string;
  bookingUrl: string;
  createdAt: string;
}

export interface UserPreferencesData {
  language: LanguageCode;
  currency: CurrencyCode;
  defaultBudgetUsd: number;
  accommodationType: 'Budget' | 'Mid-range' | 'Boutique' | 'Luxury';
  dietaryPreference: DietaryPreference;
  preferredActivities: string[];
  travelStyle: 'Relaxed' | 'Balanced' | 'Fast-paced' | 'Luxury' | 'Backpacker';
  defaultTravellers: number;
}

export interface ChatMessageItem {
  id?: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: string;
  updatedItinerary?: ItineraryDay[];
  suggestions?: string[];
  citations?: SourceCitation[];
}

export interface CurrencyRatesResponse {
  base: 'USD';
  rates: Record<CurrencyCode, number>;
  source: string;
  isEstimate: boolean;
  updatedAt: string;
}

export interface SharedTripContext {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  travellers: number;
  rooms: number;
}

export interface FoodDishItem {
  id: string;
  name: string;
  category:
    | 'Popular Dish'
    | 'Street Food'
    | 'Vegetarian'
    | 'Non-Vegetarian'
    | 'Vegan'
    | 'Jain Friendly'
    | 'Dessert & Beverage'
    | 'Regional Speciality';
  description: string;
  estimatedPriceUsd: number;
  whereToFind: string;
  spiceLevel?: 'Mild' | 'Medium' | 'Spicy' | 'Sweet' | 'N/A';
  dietaryTags: string[];
  imageUrl: string;
  isEstimate: boolean;
}

export interface FoodRestaurantDetail {
  id: string;
  name: string;
  cuisine: string;
  locationArea: string;
  priceRangeLabel: 'Budget' | 'Moderate' | 'Upscale';
  estimatedMinUsd: number;
  estimatedMaxUsd: number;
  popularDishes: string[];
  dietaryOptions: string[];
  description: string;
  rating: number | null;
  openingHours: string | null;
  isStreetFood: boolean;
  isBudgetFriendly: boolean;
  latitude: number | null;
  longitude: number | null;
  imageUrl: string;
  isEstimate: boolean;
  mapsSearchUrl: string;
}

export interface SuggestedMealSlot {
  slot: 'Breakfast' | 'Lunch' | 'Evening' | 'Dinner';
  title: string;
  restaurantOrSpot: string;
  description: string;
  estimatedCostUsd: number;
  area: string;
  dietaryTags: string[];
}

export interface FoodGuideResponse {
  destination: string;
  dietaryPreference: DietaryPreference;
  restrictions: string;
  summary: string;
  coordinates: { latitude: number; longitude: number } | null;
  restaurants: FoodRestaurantDetail[];
  dishes: FoodDishItem[];
  suggestedDailyMeals: SuggestedMealSlot[];
  estimatedDailyFoodUsd: number;
  allergenNotes: string[];
  sourceNote: string;
  generatedAt: string;
}

export interface UserProfileData {
  fullName: string;
  countryCode: string;
  mobileNumber: string;
  email: string;
  dateOfBirth: string;
  country: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  autoFillConsent: boolean;
}

export type DocumentCategory =
  | 'passport'
  | 'national_id'
  | 'visa'
  | 'driving_license'
  | 'other';

export interface SecureDocumentMeta {
  id: number;
  documentType: DocumentCategory;
  originalFilename: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  sizeBytes: number;
  maskedNumber: string;
  retentionDays: number;
  expiresAt: string;
  createdAt: string;
}

export interface BookingDraft {
  category: 'flight' | 'hotel' | 'train' | 'bus';
  provider: string;
  referenceCode?: string;
  title: string;
  travelDate: string;
  amountUsd: number;
  bookingUrl: string;
  details?: Record<string, string | number | undefined>;
}

export interface PassengerDetailsPayload {
  fullName: string;
  countryCode: string;
  mobileNumber: string;
  email: string;
  dateOfBirth?: string;
  gender?: 'Male' | 'Female' | 'Other' | 'Prefer not to say' | '';
  age?: number;
  guestCount?: number;
  maskedIdNote?: string;
  providerRequirementsNote?: string;
  attachedDocumentIds?: number[];
  documentConsentConfirmed: boolean;
  externalSubmissionConfirmed: boolean;
}

export type ExpenseCategory = 'hotel' | 'food' | 'transport' | 'shopping' | 'other';

export interface TripExpenseItem {
  id: number;
  tripId: number | null;
  title: string;
  category: ExpenseCategory;
  amountUsd: number;
  originalAmount: number;
  originalCurrency: CurrencyCode;
  expenseDate: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type ReviewEntityType = 'hotel' | 'restaurant' | 'destination';

export interface UserReviewItem {
  id: number;
  isOwner: boolean;
  authorName: string;
  entityType: ReviewEntityType;
  entityName: string;
  location: string;
  rating: number;
  title: string;
  comment: string;
  visitDate: string;
  createdAt: string;
}
