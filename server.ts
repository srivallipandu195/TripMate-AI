import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { formatGeminiError, runGeminiText, safeParseJson } from './src/lib/gemini.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  appendChatMessage,
  createBookingForUser,
  createDocumentForUser,
  createExpenseForUser,
  createReviewForUser,
  deleteBookingForUser,
  deleteDocumentForUser,
  deleteExpenseForUser,
  deleteReviewForUser,
  deleteTripForUser,
  ensureChatThread,
  getBookingsForUser,
  getChatMessagesForThread,
  getDocumentEncryptedForUser,
  getOrCreateUser,
  getPreferencesForUser,
  getProfileForUser,
  getTripsForUser,
  listDocumentsForUser,
  listExpensesForUser,
  listReviews,
  saveTripForUser,
  updateBookingStatusForUser,
  updateExpenseForUser,
  upsertPreferencesForUser,
  upsertProfileForUser,
} from './src/db/repository.ts';
import {
  decryptBuffer,
  encryptBuffer,
  maskIdNumber,
  sanitizeFilename,
  verifyDocumentMagicBytes,
} from './src/server/crypto.ts';
import { fetchLiveCurrencyRates, fetchLiveWeather } from './src/server/externalApis.ts';
import {
  regenerateSingleDay,
  runMultiAgentTripPlan,
  searchBusesGrounded,
  searchFlightsGrounded,
  searchHotelsGrounded,
  searchTrainsGrounded,
} from './src/server/multiAgent.ts';
import { generateFoodRecommendations } from './src/server/foodService.ts';
import { getLanguageName } from './src/i18n/translations.ts';
import type { CurrencyCode, DietaryPreference, ItineraryDay, LanguageCode, TripPlan } from './src/types/travel.ts';

const app = express();
app.use(express.json({ limit: '4mb' }));

// ---------- Live Utilities ----------
app.get('/api/currency-rates', async (_req, res) => {
  try {
    const data = await fetchLiveCurrencyRates();
    res.json(data);
  } catch (error) {
    console.error('Currency rates route failed:', error);
    res.status(500).json({ error: 'Unable to fetch currency rates right now.' });
  }
});

app.get('/api/weather', async (req, res) => {
  const city = String(req.query['city'] ?? '').trim();
  if (!city) {
    res.status(400).json({ error: 'City query parameter is required.' });
    return;
  }
  const startDateRaw = String(req.query['startDate'] ?? '').trim();
  const endDateRaw = String(req.query['endDate'] ?? '').trim();
  const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;
  const options =
    isoDateRe.test(startDateRaw) && isoDateRe.test(endDateRaw)
      ? { startDate: startDateRaw, endDate: endDateRaw }
      : undefined;
  const weather = await fetchLiveWeather(city, options);
  if (!weather) {
    res.status(404).json({ error: 'Weather information is currently unavailable for that location.' });
    return;
  }
  res.json(weather);
});

// ---------- Travel Search Endpoints ----------
const flightSearchSchema = z.object({
  from: z.string().min(2).max(100),
  to: z.string().min(2).max(100),
  departureDate: z.string().min(6).max(30),
  returnDate: z.string().optional(),
  passengers: z.number().int().min(1).max(12).default(1),
  travelClass: z.string().min(2).max(40).default('Economy'),
});

app.post('/api/search-flights', async (req, res) => {
  try {
    const parsed = flightSearchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid flight search parameters.' });
      return;
    }
    const result = await searchFlightsGrounded(parsed.data);
    res.json(result);
  } catch (error) {
    const info = formatGeminiError(error);
    console.error('Flight search failed:', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

const hotelSearchSchema = z.object({
  destination: z.string().min(2).max(100),
  checkIn: z.string().min(6).max(30),
  checkOut: z.string().min(6).max(30),
  guests: z.number().int().min(1).max(16).default(2),
  rooms: z.number().int().min(1).max(8).default(1),
  category: z.string().optional(),
});

app.post('/api/search-hotels', async (req, res) => {
  try {
    const parsed = hotelSearchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid hotel search parameters.' });
      return;
    }
    const result = await searchHotelsGrounded(parsed.data);
    res.json(result);
  } catch (error) {
    const info = formatGeminiError(error);
    console.error('Hotel search failed:', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

const trainSearchSchema = z.object({
  fromStation: z.string().min(2).max(100),
  toStation: z.string().min(2).max(100),
  date: z.string().min(6).max(30),
  passengers: z.number().int().min(1).max(12).default(1),
});

app.post('/api/search-trains', async (req, res) => {
  try {
    const parsed = trainSearchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid train search parameters.' });
      return;
    }
    const result = await searchTrainsGrounded(parsed.data);
    res.json(result);
  } catch (error) {
    const info = formatGeminiError(error);
    console.error('Train search failed:', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

const busSearchSchema = z.object({
  fromCity: z.string().min(2).max(100),
  toCity: z.string().min(2).max(100),
  date: z.string().min(6).max(30),
  passengers: z.number().int().min(1).max(12).default(1),
});

app.post('/api/search-buses', async (req, res) => {
  try {
    const parsed = busSearchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bus search parameters.' });
      return;
    }
    const result = await searchBusesGrounded(parsed.data);
    res.json(result);
  } catch (error) {
    const info = formatGeminiError(error);
    console.error('Bus search failed:', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

// ---------- Food & Restaurants Recommendations ----------
const foodRecsSchema = z.object({
  destination: z.string().min(2).max(100),
  dietaryPreference: z
    .enum(['Any', 'Vegetarian', 'Vegan', 'Non-vegetarian', 'Jain'])
    .default('Any'),
  restrictions: z.string().max(300).optional(),
  language: z.enum(['en', 'te', 'hi', 'ta', 'kn', 'ml', 'es', 'fr']).default('en'),
});

app.post('/api/food-recommendations', async (req, res) => {
  try {
    const parsed = foodRecsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid destination and dietary preference.' });
      return;
    }
    const result = await generateFoodRecommendations(parsed.data);
    res.json(result);
  } catch (error) {
    const info = formatGeminiError(error);
    console.error('Food recommendations failed:', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

// ---------- Multi-Agent Trip Planner ----------
const planTripSchema = z.object({
  prompt: z.string().max(1000).optional(),
  origin: z.string().min(2).max(100),
  destination: z.string().min(2).max(100),
  startDate: z.string().min(6).max(30),
  endDate: z.string().min(6).max(30),
  travellers: z.number().int().min(1).max(16).default(2),
  rooms: z.number().int().min(1).max(8).default(1),
  budgetUsd: z.number().positive().max(100000).default(1500),
  language: z.enum(['en', 'te', 'hi', 'ta', 'kn', 'ml', 'es', 'fr']).default('en'),
  dietaryPreference: z.enum(['Any', 'Vegetarian', 'Vegan', 'Non-vegetarian', 'Jain']).default('Any'),
  travelStyle: z.string().max(60).default('Balanced'),
});

app.post('/api/plan-trip', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = planTripSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide valid origin, destination, dates, and budget.' });
      return;
    }
    let userId: number | null = null;
    if (req.user) {
      try {
        const user = await getOrCreateUser(
          req.user.uid,
          req.user.email ?? '',
          req.user.name ?? '',
        );
        userId = user.id;
      } catch (dbErr) {
        console.warn('Could not attach user ID to checkpoint:', dbErr);
      }
    }

    const plan = await runMultiAgentTripPlan({
      ...parsed.data,
      userId,
    });
    res.json({ plan });
  } catch (error) {
    const info = formatGeminiError(error);
    console.error('Multi-agent trip plan failed:', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/regenerate-day', async (req, res) => {
  try {
    const schema = z.object({
      destination: z.string().min(2),
      dayNumber: z.number().int().min(1).max(14),
      date: z.string(),
      dietaryPreference: z.enum(['Any', 'Vegetarian', 'Vegan', 'Non-vegetarian', 'Jain']).default('Any'),
      travelStyle: z.string().default('Balanced'),
      language: z.enum(['en', 'te', 'hi', 'ta', 'kn', 'ml', 'es', 'fr']).default('en'),
      userNote: z.string().max(400).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid day regeneration request.' });
      return;
    }
    const day = await regenerateSingleDay(parsed.data);
    res.json({ day });
  } catch (error) {
    const info = formatGeminiError(error);
    console.error('Regenerate day failed:', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

// ---------- Conversational AI Assistant ----------
app.post('/api/chat', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      threadId: z.string().min(3).max(80),
      message: z.string().min(1).max(2000),
      language: z.enum(['en', 'te', 'hi', 'ta', 'kn', 'ml', 'es', 'fr']).default('en'),
      currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'JPY', 'AUD', 'CAD']).default('INR'),
      history: z
        .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() }))
        .max(20)
        .default([]),
      activeTrip: z.any().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid chat message.' });
      return;
    }

    const { threadId, message, language, currency, history, activeTrip } = parsed.data;
    const languageName = getLanguageName(language as LanguageCode);

    if (req.user) {
      try {
        await ensureChatThread(
          req.user.uid,
          req.user.email ?? '',
          req.user.name ?? '',
          threadId,
          activeTrip?.title ?? message.slice(0, 48),
          language as LanguageCode,
        );
        await appendChatMessage(threadId, 'user', message);
      } catch (dbErr) {
        console.warn('Chat history save warning:', dbErr);
      }
    }

    const historyText = history
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'Traveler' : 'TripMate AI'}: ${m.content}`)
      .join('\n');

    const activeContext = activeTrip
      ? `Active Trip Context:\nTitle: ${activeTrip.title}\nDestination: ${activeTrip.destination}\nDates: ${activeTrip.startDate} to ${activeTrip.endDate}\nTravellers: ${activeTrip.travellers}\nBudget (USD): $${activeTrip.budgetUsd}\nDietary: ${activeTrip.dietaryPreference}\nCurrent Days: ${JSON.stringify(
          (activeTrip.itinerary ?? []).map((d: ItineraryDay) => ({
            day: d.day,
            theme: d.theme,
            activities: d.activities.map((a) => `${a.period}: ${a.title}`),
          })),
        )}`
      : 'No active trip selected yet.';

    let savedTripsSummary = 'No saved trips loaded (sign in to view personal trips).';
    if (req.user) {
      try {
        const userTrips = await getTripsForUser(req.user.uid);
        if (userTrips.length > 0) {
          savedTripsSummary = userTrips
            .slice(0, 6)
            .map(
              (t) =>
                `- ${t.title} (${t.origin} -> ${t.destination}, ${t.startDate} to ${t.endDate}, ${t.travellers} traveller(s), budget $${t.budgetUsd} USD, style: ${t.travelStyle}, diet: ${t.dietaryPreference})`,
            )
            .join('\n');
        } else {
          savedTripsSummary = 'User is signed in but has no saved trips yet.';
        }
      } catch {
        savedTripsSummary = 'Saved trips temporarily unavailable.';
      }
    }

    const result = await runGeminiText({
      thinkingLevel: 'low',
      jsonMode: true,
      systemInstruction: `You are TripMate AI, a warm, knowledgeable multi-agent travel planning assistant.
Always respond in ${languageName}. Mention prices with ${currency} awareness (clearly noting estimates).
Help with destinations, itineraries, food recommendations, hotels/transport, budgets, weather & packing advice, and questions about the traveler's saved trips.
Never claim confirmed live bookings or invented live seat availability.
Return ONLY valid JSON:
{
  "reply": "string (helpful, concise, actionable Markdown response in ${languageName})",
  "suggestions": ["string (2-3 short follow-up prompts in ${languageName})"],
  "suggestedAction": "none" | "plan_trip" | "update_budget" | "update_diet",
  "destinationHint": "string (optional destination if user asked to plan a new trip)"
}`,
      input: `${activeContext}\n\nSaved Trips:\n${savedTripsSummary}\n\nConversation History:\n${historyText}\n\nLatest Traveler Message:\n${message}`,
    });

    const citations = result.citations;
    const parsedReply = safeParseJson<{
      reply?: string;
      suggestions?: string[];
      suggestedAction?: string;
      destinationHint?: string;
    }>(result.text, {
      reply: result.text || 'I can help plan or adjust your trip. Could you share a destination and dates?',
      suggestions: [],
    });

    const replyText = parsedReply.reply || result.text || 'How can I help with your next trip?';
    const suggestions = Array.isArray(parsedReply.suggestions) ? parsedReply.suggestions.slice(0, 3) : [];

    if (req.user) {
      try {
        await appendChatMessage(threadId, 'assistant', replyText, { suggestions });
      } catch (dbErr) {
        console.warn('Assistant chat save warning:', dbErr);
      }
    }

    res.json({
      threadId,
      reply: replyText,
      suggestions,
      citations,
      destinationHint: parsedReply.destinationHint,
    });
  } catch (error) {
    const info = formatGeminiError(error);
    console.error('Chat route failed:', info.status, info.message);
    res.status(info.status).json({ error: info.message });
  }
});

app.get('/api/chat/:threadId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const messages = await getChatMessagesForThread(req.user!.uid, String(req.params['threadId']));
    res.json({ messages });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to load conversation.' });
  }
});

// ---------- Authenticated PostgreSQL Persistence Routes ----------
app.get('/api/my-trips', requireAuth, async (req: AuthRequest, res) => {
  try {
    const trips = await getTripsForUser(req.user!.uid);
    res.json({ trips });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch saved trips.' });
  }
});

app.post('/api/save-trip', requireAuth, async (req: AuthRequest, res) => {
  try {
    const plan = req.body?.plan as TripPlan | undefined;
    const currency = (req.body?.currency ?? 'INR') as CurrencyCode;
    if (!plan || !plan.threadId || !plan.destination) {
      res.status(400).json({ error: 'Valid trip plan payload is required.' });
      return;
    }
    const saved = await saveTripForUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name ?? '',
      plan,
      currency,
    );
    res.json({ trip: saved });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save trip.' });
  }
});

app.delete('/api/trips/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid trip ID.' });
      return;
    }
    const ok = await deleteTripForUser(req.user!.uid, id);
    if (!ok) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete trip.' });
  }
});

app.get('/api/my-bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bookings = await getBookingsForUser(req.user!.uid);
    res.json({ bookings });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load bookings.' });
  }
});

app.post('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      tripId: z.number().int().nullable().optional(),
      category: z.enum(['flight', 'hotel', 'train', 'bus']),
      provider: z.string().min(1).max(120),
      referenceCode: z.string().min(1).max(80),
      title: z.string().min(1).max(180),
      details: z.record(z.string(), z.any()).optional(),
      travelDate: z.string().min(4).max(40),
      amountUsd: z.number().nonnegative().default(0),
      status: z
        .enum(['Saved Reference (Unverified)', 'Pending External Provider Confirmation'])
        .optional(),
      bookingUrl: z
        .string()
        .max(500)
        .refine((val) => {
          if (!val) return true;
          try {
            const u = new URL(val);
            return u.protocol === 'https:' || u.protocol === 'http:';
          } catch {
            return false;
          }
        }, 'Invalid booking URL protocol')
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required booking reference fields.' });
      return;
    }
    const booking = await createBookingForUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name ?? '',
      {
        tripId: parsed.data.tripId ?? null,
        category: parsed.data.category,
        provider: parsed.data.provider,
        referenceCode: parsed.data.referenceCode,
        title: parsed.data.title,
        details: (parsed.data.details ?? {}) as Record<string, string | number | undefined>,
        travelDate: parsed.data.travelDate,
        amountUsd: parsed.data.amountUsd,
        status: parsed.data.status ?? 'Saved Reference (Unverified)',
        bookingUrl: parsed.data.bookingUrl ?? '',
      },
    );
    res.json({ booking });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save booking.' });
  }
});

app.delete('/api/bookings/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid booking ID.' });
      return;
    }
    const ok = await deleteBookingForUser(req.user!.uid, id);
    if (!ok) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to remove booking.' });
  }
});

app.get('/api/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const preferences = await getPreferencesForUser(req.user!.uid);
    res.json({ preferences });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch preferences.' });
  }
});

app.post('/api/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      language: z.enum(['en', 'te', 'hi', 'ta', 'kn', 'ml', 'es', 'fr']),
      currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'JPY', 'AUD', 'CAD']),
      defaultBudgetUsd: z.number().positive().max(100000),
      accommodationType: z.enum(['Budget', 'Mid-range', 'Boutique', 'Luxury']),
      dietaryPreference: z.enum(['Any', 'Vegetarian', 'Vegan', 'Non-vegetarian', 'Jain']),
      preferredActivities: z.array(z.string()).max(15),
      travelStyle: z.enum(['Relaxed', 'Balanced', 'Fast-paced', 'Luxury', 'Backpacker']),
      defaultTravellers: z.number().int().min(1).max(16),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid preferences data.' });
      return;
    }
    const saved = await upsertPreferencesForUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name ?? '',
      parsed.data,
    );
    res.json({ preferences: saved });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save preferences.' });
  }
});

// ---------- User Profile & Passenger Details (Authenticated) ----------
app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await getProfileForUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name ?? '',
    );
    res.json({ profile });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch profile.' });
  }
});

app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      fullName: z.string().trim().min(1).max(120),
      countryCode: z.string().trim().regex(/^\+\d{1,4}$/).default('+91'),
      mobileNumber: z.string().trim().max(24).default(''),
      email: z.string().trim().email().max(160),
      dateOfBirth: z.string().trim().max(20).default(''),
      country: z.string().trim().max(80).default('India'),
      emergencyContactName: z.string().trim().max(120).default(''),
      emergencyContactPhone: z.string().trim().max(32).default(''),
      autoFillConsent: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter valid profile details (full name, email, and country code).' });
      return;
    }
    const saved = await upsertProfileForUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name ?? '',
      parsed.data,
    );
    res.json({ profile: saved });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save profile.' });
  }
});

// ---------- Secure Encrypted Travel Documents (Authenticated) ----------
const MAX_DOCUMENT_BYTES = 2.5 * 1024 * 1024; // 2.5 MB raw binary

app.get('/api/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    const documents = await listDocumentsForUser(req.user!.uid);
    res.json({ documents });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to list documents.' });
  }
});

app.post('/api/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      documentType: z.enum(['passport', 'national_id', 'visa', 'driving_license', 'other']),
      filename: z.string().trim().min(1).max(160),
      mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
      contentBase64: z.string().min(8).max(4_000_000),
      documentNumber: z.string().max(64).optional(),
      retentionDays: z.number().int().min(1).max(365).default(90),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid document upload. Only PDF, JPG, or PNG files are accepted.' });
      return;
    }

    const buffer = Buffer.from(parsed.data.contentBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_DOCUMENT_BYTES) {
      res.status(400).json({ error: 'Document must be smaller than 2.5 MB.' });
      return;
    }
    if (!verifyDocumentMagicBytes(buffer, parsed.data.mimeType)) {
      res.status(400).json({ error: 'File contents do not match the selected PDF, JPG, or PNG format.' });
      return;
    }

    const safeName = sanitizeFilename(parsed.data.filename);
    const maskedNumber = maskIdNumber(parsed.data.documentNumber);
    const { encryptedData, iv, authTag } = encryptBuffer(buffer);

    const document = await createDocumentForUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name ?? '',
      {
        documentType: parsed.data.documentType,
        originalFilename: safeName,
        mimeType: parsed.data.mimeType,
        sizeBytes: buffer.length,
        maskedNumber,
        encryptedData,
        iv,
        authTag,
        retentionDays: parsed.data.retentionDays,
      },
    );

    res.status(201).json({ document });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to store document securely.' });
  }
});

app.get('/api/documents/:id/download', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }
    const doc = await getDocumentEncryptedForUser(req.user!.uid, id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found or expired.' });
      return;
    }
    const plain = decryptBuffer(doc.encryptedData, doc.iv, doc.authTag);
    const safeName = sanitizeFilename(doc.originalFilename).replace(/"/g, '');
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.send(plain);
  } catch (error) {
    res.status(500).json({ error: 'Unable to decrypt document. Check DOCUMENT_ENCRYPTION_KEY configuration.' });
  }
});

app.delete('/api/documents/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }
    const ok = await deleteDocumentForUser(req.user!.uid, id);
    if (!ok) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete document.' });
  }
});

app.patch('/api/bookings/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid booking ID.' });
      return;
    }
    const schema = z.object({
      status: z.enum([
        'Saved Reference (Unverified)',
        'Pending External Provider Confirmation',
        'Cancelled by User',
      ]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid booking status.' });
      return;
    }
    const updated = await updateBookingStatusForUser(req.user!.uid, id, parsed.data.status);
    if (!updated) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    res.json({ booking: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update booking status.' });
  }
});

// ---------- Travel Expense Tracker (Authenticated) ----------
const expenseSchema = z.object({
  tripId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(1).max(160),
  category: z.enum(['hotel', 'food', 'transport', 'shopping', 'other']),
  amountUsd: z.number().nonnegative().max(1_000_000),
  originalAmount: z.number().nonnegative().max(100_000_000),
  originalCurrency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'JPY', 'AUD', 'CAD']).default('USD'),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(400).default(''),
});

app.get('/api/expenses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tripIdRaw = req.query['tripId'];
    const tripId =
      typeof tripIdRaw === 'string' && tripIdRaw.trim() !== '' && Number.isInteger(Number(tripIdRaw))
        ? Number(tripIdRaw)
        : undefined;
    const expenses = await listExpensesForUser(req.user!.uid, tripId);
    res.json({ expenses });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load expenses.' });
  }
});

app.post('/api/expenses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter valid expense details, category, amount, and date.' });
      return;
    }
    const expense = await createExpenseForUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name ?? '',
      {
        tripId: parsed.data.tripId ?? null,
        title: parsed.data.title,
        category: parsed.data.category,
        amountUsd: parsed.data.amountUsd,
        originalAmount: parsed.data.originalAmount,
        originalCurrency: parsed.data.originalCurrency,
        expenseDate: parsed.data.expenseDate,
        notes: parsed.data.notes,
      },
    );
    res.status(201).json({ expense });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to add expense.' });
  }
});

app.put('/api/expenses/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid expense ID.' });
      return;
    }
    const parsed = expenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter valid expense details.' });
      return;
    }
    const updated = await updateExpenseForUser(req.user!.uid, id, {
      tripId: parsed.data.tripId ?? null,
      title: parsed.data.title,
      category: parsed.data.category,
      amountUsd: parsed.data.amountUsd,
      originalAmount: parsed.data.originalAmount,
      originalCurrency: parsed.data.originalCurrency,
      expenseDate: parsed.data.expenseDate,
      notes: parsed.data.notes,
    });
    if (!updated) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    res.json({ expense: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update expense.' });
  }
});

app.delete('/api/expenses/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid expense ID.' });
      return;
    }
    const ok = await deleteExpenseForUser(req.user!.uid, id);
    if (!ok) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete expense.' });
  }
});

// ---------- User Reviews & Ratings (Genuine User Submissions Only) ----------
app.get('/api/reviews', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const rawType = String(req.query['entityType'] ?? '').trim();
    const entityType =
      rawType === 'hotel' || rawType === 'restaurant' || rawType === 'destination'
        ? rawType
        : undefined;
    const search = String(req.query['q'] ?? '').trim();
    const reviews = await listReviews(req.user?.uid ?? null, { entityType, search });
    const count = reviews.length;
    const avgRating =
      count > 0 ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(2)) : null;
    res.json({ reviews, count, averageRating: avgRating });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load reviews.' });
  }
});

app.post('/api/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      entityType: z.enum(['hotel', 'restaurant', 'destination']),
      entityName: z.string().trim().min(2).max(120),
      location: z.string().trim().max(120).default(''),
      rating: z.number().int().min(1).max(5),
      title: z.string().trim().max(120).default(''),
      comment: z.string().trim().min(10).max(1200),
      visitDate: z.string().trim().max(20).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please enter a valid place name, rating (1–5), and review comment (at least 10 characters).',
      });
      return;
    }
    const review = await createReviewForUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name ?? '',
      parsed.data,
    );
    res.status(201).json({ review });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to submit review.' });
  }
});

app.delete('/api/reviews/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid review ID.' });
      return;
    }
    const ok = await deleteReviewForUser(req.user!.uid, id);
    if (!ok) {
      res.status(404).json({ error: 'Review not found or you do not have permission to delete it.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete review.' });
  }
});

// ---------- Vite Middleware (Dev) / Static Assets (Prod) ----------
const PORT = 3000;

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TripMate AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TripMate AI server:', err);
  process.exit(1);
});
