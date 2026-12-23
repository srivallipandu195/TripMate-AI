import { runGeminiText, safeParseJson } from '../lib/gemini.ts';
import type {
  DietaryPreference,
  FoodDishItem,
  FoodGuideResponse,
  FoodRestaurantDetail,
  LanguageCode,
  SuggestedMealSlot,
} from '../types/travel.ts';

const FOOD_IMAGES = {
  regional: '/src/assets/images/food_regional_thali_1797957631981.jpg',
  street: '/src/assets/images/food_street_snacks_1797957635228.jpg',
  vegan: '/src/assets/images/food_vegan_bowl_1797957634304.jpg',
  restaurant: '/src/assets/images/food_restaurant_interior_1797957636087.jpg',
  dessert: '/src/assets/images/food_desserts_drinks_1797957635663.jpg',
  grilled: '/src/assets/images/food_grilled_speciality_1797957636832.jpg',
} as const;

const KNOWN_CITY_COORDS: Record<string, { latitude: number; longitude: number }> = {
  goa: { latitude: 15.2993, longitude: 74.124 },
  kerala: { latitude: 9.4981, longitude: 76.3388 },
  jaipur: { latitude: 26.9124, longitude: 75.7873 },
  hyderabad: { latitude: 17.385, longitude: 78.4867 },
  bangalore: { latitude: 12.9716, longitude: 77.5946 },
  bengaluru: { latitude: 12.9716, longitude: 77.5946 },
  mumbai: { latitude: 19.076, longitude: 72.8777 },
  delhi: { latitude: 28.6139, longitude: 77.209 },
  chennai: { latitude: 13.0827, longitude: 80.2707 },
  kolkata: { latitude: 22.5726, longitude: 88.3639 },
  paris: { latitude: 48.8566, longitude: 2.3522 },
  santorini: { latitude: 36.3932, longitude: 25.4615 },
  dubai: { latitude: 25.2048, longitude: 55.2708 },
  bali: { latitude: -8.3405, longitude: 115.092 },
  'new york': { latitude: 40.7128, longitude: -74.006 },
  tokyo: { latitude: 35.6762, longitude: 139.6503 },
  kyoto: { latitude: 35.0116, longitude: 135.7681 },
  london: { latitude: 51.5072, longitude: -0.1276 },
  singapore: { latitude: 1.3521, longitude: 103.8198 },
  'leh ladakh': { latitude: 34.1526, longitude: 77.5771 },
  interlaken: { latitude: 46.6863, longitude: 7.8632 },
  'swiss alps': { latitude: 46.6863, longitude: 7.8632 },
};

function pickDishImage(category: string, tags: string[]): string {
  const cat = category.toLowerCase();
  const tagText = tags.join(' ').toLowerCase();
  if (cat.includes('dessert') || cat.includes('beverage') || cat.includes('sweet')) {
    return FOOD_IMAGES.dessert;
  }
  if (cat.includes('street')) return FOOD_IMAGES.street;
  if (cat.includes('vegan') || cat.includes('jain') || tagText.includes('vegan')) {
    return FOOD_IMAGES.vegan;
  }
  if (cat.includes('non-veg') || tagText.includes('seafood') || tagText.includes('grill')) {
    return FOOD_IMAGES.grilled;
  }
  return FOOD_IMAGES.regional;
}

function pickRestaurantImage(
  cuisine: string,
  isStreetFood: boolean,
  dietaryOptions: string[],
): string {
  const text = `${cuisine} ${dietaryOptions.join(' ')}`.toLowerCase();
  if (isStreetFood) return FOOD_IMAGES.street;
  if (text.includes('dessert') || text.includes('cafe') || text.includes('bakery')) {
    return FOOD_IMAGES.dessert;
  }
  if (text.includes('vegan') || text.includes('plant-based')) return FOOD_IMAGES.vegan;
  if (text.includes('grill') || text.includes('seafood') || text.includes('steak')) {
    return FOOD_IMAGES.grilled;
  }
  return FOOD_IMAGES.restaurant;
}

function normalizePrice(val: unknown, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(1, Math.min(500, Math.round(num)));
}

function findKnownCoords(destination: string): { latitude: number; longitude: number } | null {
  const key = destination.trim().toLowerCase();
  for (const [k, v] of Object.entries(KNOWN_CITY_COORDS)) {
    if (key.includes(k) || k.includes(key)) return v;
  }
  return null;
}

interface RawFoodPayload {
  summary?: string;
  coordinates?: { latitude?: number; longitude?: number };
  restaurants?: Array<{
    name?: string;
    cuisine?: string;
    locationArea?: string;
    priceRangeLabel?: string;
    estimatedMinUsd?: number;
    estimatedMaxUsd?: number;
    popularDishes?: string[];
    dietaryOptions?: string[];
    description?: string;
    isStreetFood?: boolean;
    isBudgetFriendly?: boolean;
  }>;
  dishes?: Array<{
    name?: string;
    category?: string;
    description?: string;
    estimatedPriceUsd?: number;
    whereToFind?: string;
    spiceLevel?: string;
    dietaryTags?: string[];
  }>;
  suggestedDailyMeals?: Array<{
    slot?: string;
    title?: string;
    restaurantOrSpot?: string;
    description?: string;
    estimatedCostUsd?: number;
    area?: string;
    dietaryTags?: string[];
  }>;
  allergenNotes?: string[];
}

export async function generateFoodRecommendations(params: {
  destination: string;
  dietaryPreference: DietaryPreference;
  restrictions?: string;
  language?: LanguageCode;
}): Promise<FoodGuideResponse> {
  const destination = params.destination.trim();
  const dietaryPreference = params.dietaryPreference || 'Any';
  const restrictions = (params.restrictions ?? '').trim();
  const language = params.language ?? 'en';

  const systemInstruction = [
    'You are TripMate AI Culinary Curator, an expert local food and restaurant travel advisor.',
    'Respond strictly with valid JSON matching the requested schema.',
    'Honesty rules: Do NOT invent star ratings, exact street numbers/addresses, phone numbers, or opening hours.',
    'Only list general well-known neighborhoods/areas and real, widely recognized local cuisines/dishes/iconic establishments.',
    'All prices must be clearly realistic estimated USD amounts per person.',
  ].join(' ');

  const prompt = `
Create a personalized local food and restaurant guide for "${destination}".
Primary dietary preference: "${dietaryPreference === 'Any' ? 'No Preference (include Veg, Non-Veg, Vegan & Jain-friendly options)' : dietaryPreference}".
Additional dietary restrictions / allergies: "${restrictions || 'None specified'}".
Response language code: "${language}" (keep dish/restaurant proper names recognizable).

Return valid JSON with this exact shape:
{
  "summary": "2 concise sentences highlighting ${destination}'s culinary identity tailored to the dietary preference.",
  "coordinates": { "latitude": number, "longitude": number },
  "restaurants": [
    {
      "name": "Well-known local restaurant, market, or cafe name",
      "cuisine": "Cuisine type",
      "locationArea": "Neighborhood or district only (no invented street numbers)",
      "priceRangeLabel": "Budget" | "Moderate" | "Upscale",
      "estimatedMinUsd": number,
      "estimatedMaxUsd": number,
      "popularDishes": ["Dish 1", "Dish 2"],
      "dietaryOptions": ["Vegetarian", "Vegan", "Non-Vegetarian", "Jain Friendly", etc.],
      "description": "1 concise sentence about what makes it special",
      "isStreetFood": boolean,
      "isBudgetFriendly": boolean
    }
  ],
  "dishes": [
    {
      "name": "Dish or beverage name",
      "category": "Popular Dish" | "Street Food" | "Vegetarian" | "Non-Vegetarian" | "Vegan" | "Jain Friendly" | "Dessert & Beverage" | "Regional Speciality",
      "description": "1 concise sentence describing ingredients/flavor",
      "estimatedPriceUsd": number,
      "whereToFind": "Neighborhood/type of eatery",
      "spiceLevel": "Mild" | "Medium" | "Spicy" | "Sweet" | "N/A",
      "dietaryTags": ["Vegetarian", etc.]
    }
  ],
  "suggestedDailyMeals": [
    { "slot": "Breakfast", "title": "...", "restaurantOrSpot": "...", "description": "...", "estimatedCostUsd": number, "area": "...", "dietaryTags": ["..."] },
    { "slot": "Lunch", "title": "...", "restaurantOrSpot": "...", "description": "...", "estimatedCostUsd": number, "area": "...", "dietaryTags": ["..."] },
    { "slot": "Evening", "title": "...", "restaurantOrSpot": "...", "description": "...", "estimatedCostUsd": number, "area": "...", "dietaryTags": ["..."] },
    { "slot": "Dinner", "title": "...", "restaurantOrSpot": "...", "description": "...", "estimatedCostUsd": number, "area": "...", "dietaryTags": ["..."] }
  ],
  "allergenNotes": ["1-2 practical tips based on the restrictions or common local ingredients"]
}

Include:
- 6 to 8 restaurants (mix of famous local restaurants, street food markets/spots, budget-friendly places, and options aligned with "${dietaryPreference}").
- 8 to 10 dishes covering Popular Dishes, Street Food, Vegetarian, Non-Vegetarian (if compatible or clearly labeled as local classic), Vegan, Jain Friendly (when applicable), Dessert & Beverage, and Regional Speciality.
- Exactly 4 suggestedDailyMeals: Breakfast, Lunch, Evening, Dinner tailored strictly to "${dietaryPreference}" and "${restrictions || 'no extra restrictions'}".
`;

  const { text } = await runGeminiText({
    input: prompt,
    systemInstruction,
    thinkingLevel: 'low',
    jsonMode: true,
  });

  const parsed = safeParseJson<RawFoodPayload>(text, {});
  const knownCoords = findKnownCoords(destination);
  const rawLat = Number(parsed.coordinates?.latitude);
  const rawLng = Number(parsed.coordinates?.longitude);
  const baseCoords =
    knownCoords ??
    (Number.isFinite(rawLat) && Number.isFinite(rawLng) && Math.abs(rawLat) <= 90 && Math.abs(rawLng) <= 180
      ? { latitude: rawLat, longitude: rawLng }
      : null);

  const restaurants: FoodRestaurantDetail[] = (parsed.restaurants ?? [])
    .filter((r) => r?.name)
    .slice(0, 8)
    .map((r, idx) => {
      const name = String(r.name).trim();
      const cuisine = String(r.cuisine ?? 'Local Cuisine').trim();
      const area = String(r.locationArea ?? destination).trim();
      const dietaryOptions = Array.isArray(r.dietaryOptions)
        ? r.dietaryOptions.map(String).filter(Boolean).slice(0, 5)
        : [];
      const isStreetFood = Boolean(r.isStreetFood);
      const isBudgetFriendly = Boolean(r.isBudgetFriendly) || r.priceRangeLabel === 'Budget';
      const minUsd = normalizePrice(r.estimatedMinUsd, isBudgetFriendly ? 4 : 12);
      const maxUsd = Math.max(minUsd, normalizePrice(r.estimatedMaxUsd, minUsd + (isBudgetFriendly ? 6 : 18)));
      const priceLabel: FoodRestaurantDetail['priceRangeLabel'] =
        r.priceRangeLabel === 'Budget' || r.priceRangeLabel === 'Upscale' ? r.priceRangeLabel : 'Moderate';

      // Spread city-level fallback offsets slightly so map pins remain clickable without overlapping
      const offsetAngle = (idx * Math.PI * 2) / Math.max(1, (parsed.restaurants ?? []).length);
      const lat = baseCoords ? Number((baseCoords.latitude + Math.sin(offsetAngle) * 0.012).toFixed(5)) : null;
      const lng = baseCoords ? Number((baseCoords.longitude + Math.cos(offsetAngle) * 0.012).toFixed(5)) : null;

      return {
        id: `rest-${idx}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
        name,
        cuisine,
        locationArea: area,
        priceRangeLabel: priceLabel,
        estimatedMinUsd: minUsd,
        estimatedMaxUsd: maxUsd,
        popularDishes: Array.isArray(r.popularDishes)
          ? r.popularDishes.map(String).filter(Boolean).slice(0, 4)
          : [],
        dietaryOptions,
        description: String(r.description ?? `Well-known local spot in ${area}.`).trim(),
        // Never invent unverified ratings or opening hours
        rating: null,
        openingHours: null,
        isStreetFood,
        isBudgetFriendly,
        latitude: lat,
        longitude: lng,
        imageUrl: pickRestaurantImage(cuisine, isStreetFood, dietaryOptions),
        isEstimate: true,
        mapsSearchUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, ${area}, ${destination}`)}`,
      };
    });

  const validCategories: FoodDishItem['category'][] = [
    'Popular Dish',
    'Street Food',
    'Vegetarian',
    'Non-Vegetarian',
    'Vegan',
    'Jain Friendly',
    'Dessert & Beverage',
    'Regional Speciality',
  ];

  const dishes: FoodDishItem[] = (parsed.dishes ?? [])
    .filter((d) => d?.name)
    .slice(0, 12)
    .map((d, idx) => {
      const cat = validCategories.includes(d.category as FoodDishItem['category'])
        ? (d.category as FoodDishItem['category'])
        : 'Popular Dish';
      const tags = Array.isArray(d.dietaryTags) ? d.dietaryTags.map(String).filter(Boolean).slice(0, 4) : [cat];
      const spice =
        d.spiceLevel === 'Mild' ||
        d.spiceLevel === 'Medium' ||
        d.spiceLevel === 'Spicy' ||
        d.spiceLevel === 'Sweet' ||
        d.spiceLevel === 'N/A'
          ? d.spiceLevel
          : 'Medium';

      return {
        id: `dish-${idx}-${String(d.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`,
        name: String(d.name).trim(),
        category: cat,
        description: String(d.description ?? '').trim(),
        estimatedPriceUsd: normalizePrice(d.estimatedPriceUsd, cat === 'Street Food' ? 4 : 9),
        whereToFind: String(d.whereToFind ?? `Local eateries in ${destination}`).trim(),
        spiceLevel: spice,
        dietaryTags: tags,
        imageUrl: pickDishImage(cat, tags),
        isEstimate: true,
      };
    });

  const slots: SuggestedMealSlot['slot'][] = ['Breakfast', 'Lunch', 'Evening', 'Dinner'];
  const suggestedDailyMeals: SuggestedMealSlot[] = slots.map((slot, idx) => {
    const match = (parsed.suggestedDailyMeals ?? []).find(
      (m) => String(m?.slot ?? '').toLowerCase() === slot.toLowerCase(),
    );
    const fallbackCost = slot === 'Breakfast' ? 8 : slot === 'Evening' ? 6 : slot === 'Lunch' ? 14 : 20;
    return {
      slot,
      title: String(match?.title ?? `Local ${slot} Speciality`).trim(),
      restaurantOrSpot: String(
        match?.restaurantOrSpot ?? restaurants[idx % Math.max(1, restaurants.length)]?.name ?? `${destination} local market`,
      ).trim(),
      description: String(
        match?.description ?? `A recommended ${slot.toLowerCase()} option aligned with ${dietaryPreference} preferences.`,
      ).trim(),
      estimatedCostUsd: normalizePrice(match?.estimatedCostUsd, fallbackCost),
      area: String(match?.area ?? destination).trim(),
      dietaryTags: Array.isArray(match?.dietaryTags)
        ? match.dietaryTags.map(String).filter(Boolean).slice(0, 4)
        : [dietaryPreference === 'Any' ? 'Local Classic' : dietaryPreference],
    };
  });

  const estimatedDailyFoodUsd = suggestedDailyMeals.reduce((sum, m) => sum + m.estimatedCostUsd, 0);

  return {
    destination,
    dietaryPreference,
    restrictions,
    summary: String(
      parsed.summary ??
        `Explore ${destination}'s signature regional dishes, street food hubs, and welcoming dining spots tailored to your preferences.`,
    ).trim(),
    coordinates: baseCoords,
    restaurants,
    dishes,
    suggestedDailyMeals,
    estimatedDailyFoodUsd,
    allergenNotes: Array.isArray(parsed.allergenNotes)
      ? parsed.allergenNotes.map(String).filter(Boolean).slice(0, 4)
      : [
          'Always confirm ingredients, cross-contamination handling, and allergens directly with restaurant staff before ordering.',
        ],
    sourceNote:
      'AI-curated culinary guide. Prices are indicative estimates per person; ratings, exact street addresses, and opening hours should be verified via Google Maps before visiting.',
    generatedAt: new Date().toISOString(),
  };
}
