import { and, desc, eq, lt } from 'drizzle-orm';
import { db } from './index.ts';
import {
  bookings,
  chatMessages,
  chatThreads,
  tripExpenses,
  trips,
  userDocuments,
  userPreferences,
  userProfiles,
  userReviews,
  users,
  workflowCheckpoints,
} from './schema.ts';
import type {
  AgentStepTrace,
  BookingRecord,
  ChatMessageItem,
  CurrencyCode,
  DietaryPreference,
  DocumentCategory,
  ExpenseCategory,
  LanguageCode,
  ReviewEntityType,
  SavedTripRecord,
  SecureDocumentMeta,
  TripExpenseItem,
  TripPlan,
  UserPreferencesData,
  UserProfileData,
  UserReviewItem,
} from '../types/travel.ts';

function sanitizeDbError(context: string, error: unknown): Error {
  console.error(`Database error (${context}):`, error);
  return new Error('Database request could not be completed. Please try again shortly.', {
    cause: error,
  });
}

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const rows = await db
      .insert(users)
      .values({ uid, email, displayName })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName: displayName || undefined },
      })
      .returning();
    return rows[0];
  } catch (error) {
    throw sanitizeDbError('getOrCreateUser', error);
  }
}

export async function getPreferencesForUser(uid: string): Promise<UserPreferencesData> {
  try {
    const [row] = await db
      .select({ pref: userPreferences })
      .from(userPreferences)
      .innerJoin(users, eq(userPreferences.userId, users.id))
      .where(eq(users.uid, uid));

    if (!row) {
      return {
        language: 'en',
        currency: 'INR',
        defaultBudgetUsd: 1500,
        accommodationType: 'Mid-range',
        dietaryPreference: 'Vegetarian',
        preferredActivities: ['Sightseeing', 'Local Food', 'Culture'],
        travelStyle: 'Balanced',
        defaultTravellers: 2,
      };
    }

    let activities: string[] = ['Sightseeing', 'Local Food'];
    try {
      activities = JSON.parse(row.pref.preferredActivities);
    } catch {
      activities = ['Sightseeing', 'Local Food'];
    }

    return {
      language: row.pref.language as LanguageCode,
      currency: row.pref.currency as CurrencyCode,
      defaultBudgetUsd: row.pref.defaultBudgetUsd,
      accommodationType: row.pref.accommodationType as UserPreferencesData['accommodationType'],
      dietaryPreference: row.pref.dietaryPreference as DietaryPreference,
      preferredActivities: activities,
      travelStyle: row.pref.travelStyle as UserPreferencesData['travelStyle'],
      defaultTravellers: row.pref.defaultTravellers,
    };
  } catch (error) {
    throw sanitizeDbError('getPreferencesForUser', error);
  }
}

export async function upsertPreferencesForUser(
  uid: string,
  email: string,
  displayName: string,
  prefs: UserPreferencesData,
): Promise<UserPreferencesData> {
  const user = await getOrCreateUser(uid, email, displayName);
  try {
    await db
      .insert(userPreferences)
      .values({
        userId: user.id,
        language: prefs.language,
        currency: prefs.currency,
        defaultBudgetUsd: prefs.defaultBudgetUsd,
        accommodationType: prefs.accommodationType,
        dietaryPreference: prefs.dietaryPreference,
        preferredActivities: JSON.stringify(prefs.preferredActivities),
        travelStyle: prefs.travelStyle,
        defaultTravellers: prefs.defaultTravellers,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          language: prefs.language,
          currency: prefs.currency,
          defaultBudgetUsd: prefs.defaultBudgetUsd,
          accommodationType: prefs.accommodationType,
          dietaryPreference: prefs.dietaryPreference,
          preferredActivities: JSON.stringify(prefs.preferredActivities),
          travelStyle: prefs.travelStyle,
          defaultTravellers: prefs.defaultTravellers,
          updatedAt: new Date(),
        },
      });
    return prefs;
  } catch (error) {
    throw sanitizeDbError('upsertPreferencesForUser', error);
  }
}

export async function saveTripForUser(
  uid: string,
  email: string,
  displayName: string,
  plan: TripPlan,
  currency: CurrencyCode,
): Promise<SavedTripRecord> {
  const user = await getOrCreateUser(uid, email, displayName);
  try {
    const [row] = await db
      .insert(trips)
      .values({
        userId: user.id,
        threadId: plan.threadId,
        title: plan.title,
        origin: plan.origin,
        destination: plan.destination,
        country: plan.country,
        startDate: plan.startDate,
        endDate: plan.endDate,
        travellers: plan.travellers,
        rooms: plan.rooms,
        budgetUsd: plan.budgetUsd,
        estimatedTotalUsd: plan.budget.totalEstimatedUsd,
        currency,
        language: plan.language,
        dietaryPreference: plan.dietaryPreference,
        travelStyle: plan.travelStyle,
        planJson: JSON.stringify(plan),
        agentTraceJson: JSON.stringify(plan.agentTrace ?? []),
        weatherJson: JSON.stringify(plan.weather ?? {}),
        packingJson: JSON.stringify(plan.packingChecklist ?? []),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: trips.threadId,
        set: {
          title: plan.title,
          budgetUsd: plan.budgetUsd,
          estimatedTotalUsd: plan.budget.totalEstimatedUsd,
          currency,
          language: plan.language,
          planJson: JSON.stringify(plan),
          packingJson: JSON.stringify(plan.packingChecklist ?? []),
          updatedAt: new Date(),
        },
      })
      .returning();

    return {
      id: row.id,
      threadId: row.threadId,
      title: row.title,
      origin: row.origin,
      destination: row.destination,
      country: row.country,
      startDate: row.startDate,
      endDate: row.endDate,
      travellers: row.travellers,
      rooms: row.rooms,
      budgetUsd: row.budgetUsd,
      estimatedTotalUsd: row.estimatedTotalUsd,
      currency: row.currency as CurrencyCode,
      language: row.language as LanguageCode,
      dietaryPreference: row.dietaryPreference as DietaryPreference,
      travelStyle: row.travelStyle,
      plan,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    throw sanitizeDbError('saveTripForUser', error);
  }
}

export async function getTripsForUser(uid: string): Promise<SavedTripRecord[]> {
  try {
    const rows = await db
      .select({ trip: trips })
      .from(trips)
      .innerJoin(users, eq(trips.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(trips.updatedAt));

    return rows.map(({ trip }) => ({
      id: trip.id,
      threadId: trip.threadId,
      title: trip.title,
      origin: trip.origin,
      destination: trip.destination,
      country: trip.country,
      startDate: trip.startDate,
      endDate: trip.endDate,
      travellers: trip.travellers,
      rooms: trip.rooms,
      budgetUsd: trip.budgetUsd,
      estimatedTotalUsd: trip.estimatedTotalUsd,
      currency: trip.currency as CurrencyCode,
      language: trip.language as LanguageCode,
      dietaryPreference: trip.dietaryPreference as DietaryPreference,
      travelStyle: trip.travelStyle,
      plan: JSON.parse(trip.planJson) as TripPlan,
      createdAt: trip.createdAt.toISOString(),
      updatedAt: trip.updatedAt.toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError('getTripsForUser', error);
  }
}

export async function deleteTripForUser(uid: string, tripId: number): Promise<boolean> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return false;
    const deleted = await db
      .delete(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, user.id)))
      .returning({ id: trips.id });
    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError('deleteTripForUser', error);
  }
}

export async function recordWorkflowCheckpoint(
  threadId: string,
  userId: number | null,
  step: AgentStepTrace,
  stateSnapshot: Record<string, unknown>,
) {
  try {
    await db.insert(workflowCheckpoints).values({
      threadId,
      userId,
      agentName: step.agentName,
      stepOrder: step.order,
      stateJson: JSON.stringify(stateSnapshot),
    });
  } catch (error) {
    console.warn('Non-fatal checkpoint write failed:', error instanceof Error ? error.message : 'unknown');
  }
}

export async function ensureChatThread(
  uid: string,
  email: string,
  displayName: string,
  threadId: string,
  title: string,
  language: LanguageCode,
) {
  const user = await getOrCreateUser(uid, email, displayName);
  try {
    await db
      .insert(chatThreads)
      .values({
        threadId,
        userId: user.id,
        title,
        language,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: chatThreads.threadId,
        set: { updatedAt: new Date(), language },
      });
  } catch (error) {
    throw sanitizeDbError('ensureChatThread', error);
  }
}

export async function appendChatMessage(
  threadId: string,
  role: 'user' | 'assistant',
  content: string,
  metadata: Record<string, unknown> = {},
) {
  try {
    await db.insert(chatMessages).values({
      threadId,
      role,
      content,
      metadataJson: JSON.stringify(metadata),
    });
  } catch (error) {
    throw sanitizeDbError('appendChatMessage', error);
  }
}

export async function getChatMessagesForThread(
  uid: string,
  threadId: string,
): Promise<ChatMessageItem[]> {
  try {
    const rows = await db
      .select({ msg: chatMessages })
      .from(chatMessages)
      .innerJoin(chatThreads, eq(chatMessages.threadId, chatThreads.threadId))
      .innerJoin(users, eq(chatThreads.userId, users.id))
      .where(and(eq(users.uid, uid), eq(chatMessages.threadId, threadId)))
      .orderBy(chatMessages.createdAt);

    return rows.map(({ msg }) => {
      let meta: Record<string, unknown> = {};
      try {
        meta = JSON.parse(msg.metadataJson);
      } catch {
        meta = {};
      }
      return {
        id: msg.id,
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
        createdAt: msg.createdAt.toISOString(),
        suggestions: Array.isArray(meta['suggestions']) ? (meta['suggestions'] as string[]) : undefined,
      };
    });
  } catch (error) {
    throw sanitizeDbError('getChatMessagesForThread', error);
  }
}

export async function getBookingsForUser(uid: string): Promise<BookingRecord[]> {
  try {
    const rows = await db
      .select({ booking: bookings })
      .from(bookings)
      .innerJoin(users, eq(bookings.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(bookings.createdAt));

    return rows.map(({ booking }) => ({
      id: booking.id,
      tripId: booking.tripId,
      category: booking.category as BookingRecord['category'],
      provider: booking.provider,
      referenceCode: booking.referenceCode,
      title: booking.title,
      details: JSON.parse(booking.detailsJson || '{}'),
      travelDate: booking.travelDate,
      amountUsd: booking.amountUsd,
      status: booking.status,
      bookingUrl: booking.bookingUrl,
      createdAt: booking.createdAt.toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError('getBookingsForUser', error);
  }
}

export async function createBookingForUser(
  uid: string,
  email: string,
  displayName: string,
  input: Omit<BookingRecord, 'id' | 'createdAt'>,
): Promise<BookingRecord> {
  const user = await getOrCreateUser(uid, email, displayName);
  try {
    const [row] = await db
      .insert(bookings)
      .values({
        userId: user.id,
        tripId: input.tripId,
        category: input.category,
        provider: input.provider,
        referenceCode: input.referenceCode,
        title: input.title,
        detailsJson: JSON.stringify(input.details ?? {}),
        travelDate: input.travelDate,
        amountUsd: input.amountUsd,
        status: input.status || 'Saved Reference (Unverified)',
        bookingUrl: input.bookingUrl || '',
      })
      .returning();

    return {
      id: row.id,
      tripId: row.tripId,
      category: row.category as BookingRecord['category'],
      provider: row.provider,
      referenceCode: row.referenceCode,
      title: row.title,
      details: input.details ?? {},
      travelDate: row.travelDate,
      amountUsd: row.amountUsd,
      status: row.status,
      bookingUrl: row.bookingUrl,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    throw sanitizeDbError('createBookingForUser', error);
  }
}

export async function deleteBookingForUser(uid: string, bookingId: number): Promise<boolean> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return false;
    const deleted = await db
      .delete(bookings)
      .where(and(eq(bookings.id, bookingId), eq(bookings.userId, user.id)))
      .returning({ id: bookings.id });
    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError('deleteBookingForUser', error);
  }
}

export async function getProfileForUser(
  uid: string,
  fallbackEmail = '',
  fallbackName = '',
): Promise<UserProfileData> {
  try {
    const [row] = await db
      .select({ profile: userProfiles })
      .from(userProfiles)
      .innerJoin(users, eq(userProfiles.userId, users.id))
      .where(eq(users.uid, uid));

    if (!row) {
      return {
        fullName: fallbackName,
        countryCode: '+91',
        mobileNumber: '',
        email: fallbackEmail,
        dateOfBirth: '',
        country: 'India',
        emergencyContactName: '',
        emergencyContactPhone: '',
        autoFillConsent: true,
      };
    }

    return {
      fullName: row.profile.fullName,
      countryCode: row.profile.countryCode,
      mobileNumber: row.profile.mobileNumber,
      email: row.profile.email || fallbackEmail,
      dateOfBirth: row.profile.dateOfBirth,
      country: row.profile.country,
      emergencyContactName: row.profile.emergencyContactName,
      emergencyContactPhone: row.profile.emergencyContactPhone,
      autoFillConsent: row.profile.autoFillConsent,
    };
  } catch (error) {
    throw sanitizeDbError('getProfileForUser', error);
  }
}

export async function upsertProfileForUser(
  uid: string,
  email: string,
  displayName: string,
  profile: UserProfileData,
): Promise<UserProfileData> {
  const user = await getOrCreateUser(uid, email, displayName);
  try {
    await db
      .insert(userProfiles)
      .values({
        userId: user.id,
        fullName: profile.fullName,
        countryCode: profile.countryCode,
        mobileNumber: profile.mobileNumber,
        email: profile.email,
        dateOfBirth: profile.dateOfBirth,
        country: profile.country,
        emergencyContactName: profile.emergencyContactName,
        emergencyContactPhone: profile.emergencyContactPhone,
        autoFillConsent: profile.autoFillConsent,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          fullName: profile.fullName,
          countryCode: profile.countryCode,
          mobileNumber: profile.mobileNumber,
          email: profile.email,
          dateOfBirth: profile.dateOfBirth,
          country: profile.country,
          emergencyContactName: profile.emergencyContactName,
          emergencyContactPhone: profile.emergencyContactPhone,
          autoFillConsent: profile.autoFillConsent,
          updatedAt: new Date(),
        },
      });
    return profile;
  } catch (error) {
    throw sanitizeDbError('upsertProfileForUser', error);
  }
}

export async function listDocumentsForUser(uid: string): Promise<SecureDocumentMeta[]> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return [];

    // Automatically prune expired documents for this user
    await db
      .delete(userDocuments)
      .where(and(eq(userDocuments.userId, user.id), lt(userDocuments.expiresAt, new Date())));

    const rows = await db
      .select({
        id: userDocuments.id,
        documentType: userDocuments.documentType,
        originalFilename: userDocuments.originalFilename,
        mimeType: userDocuments.mimeType,
        sizeBytes: userDocuments.sizeBytes,
        maskedNumber: userDocuments.maskedNumber,
        retentionDays: userDocuments.retentionDays,
        expiresAt: userDocuments.expiresAt,
        createdAt: userDocuments.createdAt,
      })
      .from(userDocuments)
      .where(eq(userDocuments.userId, user.id))
      .orderBy(desc(userDocuments.createdAt));

    return rows.map((r) => ({
      id: r.id,
      documentType: r.documentType as DocumentCategory,
      originalFilename: r.originalFilename,
      mimeType: r.mimeType as SecureDocumentMeta['mimeType'],
      sizeBytes: r.sizeBytes,
      maskedNumber: r.maskedNumber,
      retentionDays: r.retentionDays,
      expiresAt: r.expiresAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError('listDocumentsForUser', error);
  }
}

export async function createDocumentForUser(
  uid: string,
  email: string,
  displayName: string,
  input: {
    documentType: DocumentCategory;
    originalFilename: string;
    mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
    sizeBytes: number;
    maskedNumber: string;
    encryptedData: string;
    iv: string;
    authTag: string;
    retentionDays: number;
  },
): Promise<SecureDocumentMeta> {
  const user = await getOrCreateUser(uid, email, displayName);
  const expiresAt = new Date(Date.now() + input.retentionDays * 24 * 60 * 60 * 1000);
  try {
    const [row] = await db
      .insert(userDocuments)
      .values({
        userId: user.id,
        documentType: input.documentType,
        originalFilename: input.originalFilename,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        maskedNumber: input.maskedNumber,
        encryptedData: input.encryptedData,
        iv: input.iv,
        authTag: input.authTag,
        retentionDays: input.retentionDays,
        expiresAt,
      })
      .returning({
        id: userDocuments.id,
        documentType: userDocuments.documentType,
        originalFilename: userDocuments.originalFilename,
        mimeType: userDocuments.mimeType,
        sizeBytes: userDocuments.sizeBytes,
        maskedNumber: userDocuments.maskedNumber,
        retentionDays: userDocuments.retentionDays,
        expiresAt: userDocuments.expiresAt,
        createdAt: userDocuments.createdAt,
      });

    return {
      id: row.id,
      documentType: row.documentType as DocumentCategory,
      originalFilename: row.originalFilename,
      mimeType: row.mimeType as SecureDocumentMeta['mimeType'],
      sizeBytes: row.sizeBytes,
      maskedNumber: row.maskedNumber,
      retentionDays: row.retentionDays,
      expiresAt: row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    throw sanitizeDbError('createDocumentForUser', error);
  }
}

export async function getDocumentEncryptedForUser(uid: string, docId: number) {
  try {
    const [row] = await db
      .select({ doc: userDocuments })
      .from(userDocuments)
      .innerJoin(users, eq(userDocuments.userId, users.id))
      .where(and(eq(users.uid, uid), eq(userDocuments.id, docId)));

    if (!row) return null;
    if (row.doc.expiresAt.getTime() < Date.now()) {
      await db.delete(userDocuments).where(eq(userDocuments.id, docId));
      return null;
    }
    return row.doc;
  } catch (error) {
    throw sanitizeDbError('getDocumentEncryptedForUser', error);
  }
}

export async function deleteDocumentForUser(uid: string, docId: number): Promise<boolean> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return false;
    const deleted = await db
      .delete(userDocuments)
      .where(and(eq(userDocuments.id, docId), eq(userDocuments.userId, user.id)))
      .returning({ id: userDocuments.id });
    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError('deleteDocumentForUser', error);
  }
}

export async function updateBookingStatusForUser(
  uid: string,
  bookingId: number,
  nextStatus: 'Saved Reference (Unverified)' | 'Pending External Provider Confirmation' | 'Cancelled by User',
): Promise<BookingRecord | null> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return null;
    const [row] = await db
      .update(bookings)
      .set({ status: nextStatus })
      .where(and(eq(bookings.id, bookingId), eq(bookings.userId, user.id)))
      .returning();
    if (!row) return null;
    return {
      id: row.id,
      tripId: row.tripId,
      category: row.category as BookingRecord['category'],
      provider: row.provider,
      referenceCode: row.referenceCode,
      title: row.title,
      details: JSON.parse(row.detailsJson || '{}'),
      travelDate: row.travelDate,
      amountUsd: row.amountUsd,
      status: row.status,
      bookingUrl: row.bookingUrl,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    throw sanitizeDbError('updateBookingStatusForUser', error);
  }
}

// ---------- Trip Expense Tracker ----------
export async function listExpensesForUser(uid: string, tripId?: number): Promise<TripExpenseItem[]> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return [];
    const condition = tripId
      ? and(eq(tripExpenses.userId, user.id), eq(tripExpenses.tripId, tripId))
      : eq(tripExpenses.userId, user.id);

    const rows = await db
      .select()
      .from(tripExpenses)
      .where(condition)
      .orderBy(desc(tripExpenses.expenseDate), desc(tripExpenses.id));

    return rows.map((r) => ({
      id: r.id,
      tripId: r.tripId,
      title: r.title,
      category: r.category as ExpenseCategory,
      amountUsd: r.amountUsd,
      originalAmount: r.originalAmount,
      originalCurrency: r.originalCurrency as CurrencyCode,
      expenseDate: r.expenseDate,
      notes: r.notes,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  } catch (error) {
    throw sanitizeDbError('listExpensesForUser', error);
  }
}

export async function createExpenseForUser(
  uid: string,
  email: string,
  displayName: string,
  input: {
    tripId: number | null;
    title: string;
    category: ExpenseCategory;
    amountUsd: number;
    originalAmount: number;
    originalCurrency: CurrencyCode;
    expenseDate: string;
    notes: string;
  },
): Promise<TripExpenseItem> {
  const user = await getOrCreateUser(uid, email, displayName);
  try {
    let validTripId: number | null = null;
    if (input.tripId !== null) {
      const [ownedTrip] = await db
        .select({ id: trips.id })
        .from(trips)
        .where(and(eq(trips.id, input.tripId), eq(trips.userId, user.id)));
      validTripId = ownedTrip ? ownedTrip.id : null;
    }

    const [row] = await db
      .insert(tripExpenses)
      .values({
        userId: user.id,
        tripId: validTripId,
        title: input.title,
        category: input.category,
        amountUsd: input.amountUsd,
        originalAmount: input.originalAmount,
        originalCurrency: input.originalCurrency,
        expenseDate: input.expenseDate,
        notes: input.notes,
      })
      .returning();

    return {
      id: row.id,
      tripId: row.tripId,
      title: row.title,
      category: row.category as ExpenseCategory,
      amountUsd: row.amountUsd,
      originalAmount: row.originalAmount,
      originalCurrency: row.originalCurrency as CurrencyCode,
      expenseDate: row.expenseDate,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    throw sanitizeDbError('createExpenseForUser', error);
  }
}

export async function updateExpenseForUser(
  uid: string,
  expenseId: number,
  input: {
    tripId: number | null;
    title: string;
    category: ExpenseCategory;
    amountUsd: number;
    originalAmount: number;
    originalCurrency: CurrencyCode;
    expenseDate: string;
    notes: string;
  },
): Promise<TripExpenseItem | null> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return null;

    let validTripId: number | null = null;
    if (input.tripId !== null) {
      const [ownedTrip] = await db
        .select({ id: trips.id })
        .from(trips)
        .where(and(eq(trips.id, input.tripId), eq(trips.userId, user.id)));
      validTripId = ownedTrip ? ownedTrip.id : null;
    }

    const [row] = await db
      .update(tripExpenses)
      .set({
        tripId: validTripId,
        title: input.title,
        category: input.category,
        amountUsd: input.amountUsd,
        originalAmount: input.originalAmount,
        originalCurrency: input.originalCurrency,
        expenseDate: input.expenseDate,
        notes: input.notes,
        updatedAt: new Date(),
      })
      .where(and(eq(tripExpenses.id, expenseId), eq(tripExpenses.userId, user.id)))
      .returning();

    if (!row) return null;
    return {
      id: row.id,
      tripId: row.tripId,
      title: row.title,
      category: row.category as ExpenseCategory,
      amountUsd: row.amountUsd,
      originalAmount: row.originalAmount,
      originalCurrency: row.originalCurrency as CurrencyCode,
      expenseDate: row.expenseDate,
      notes: row.notes,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    throw sanitizeDbError('updateExpenseForUser', error);
  }
}

export async function deleteExpenseForUser(uid: string, expenseId: number): Promise<boolean> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return false;
    const deleted = await db
      .delete(tripExpenses)
      .where(and(eq(tripExpenses.id, expenseId), eq(tripExpenses.userId, user.id)))
      .returning({ id: tripExpenses.id });
    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError('deleteExpenseForUser', error);
  }
}

// ---------- User-Submitted Reviews & Ratings ----------
export async function listReviews(
  viewerUid: string | null,
  filters?: { entityType?: ReviewEntityType; search?: string },
): Promise<UserReviewItem[]> {
  try {
    let viewerUserId: number | null = null;
    if (viewerUid) {
      const [u] = await db.select({ id: users.id }).from(users).where(eq(users.uid, viewerUid));
      viewerUserId = u?.id ?? null;
    }

    const rows = filters?.entityType
      ? await db
          .select()
          .from(userReviews)
          .where(eq(userReviews.entityType, filters.entityType))
          .orderBy(desc(userReviews.createdAt))
      : await db.select().from(userReviews).orderBy(desc(userReviews.createdAt));

    const q = (filters?.search ?? '').trim().toLowerCase();
    return rows
      .filter((r) =>
        q
          ? r.entityName.toLowerCase().includes(q) ||
            r.location.toLowerCase().includes(q) ||
            r.comment.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q)
          : true,
      )
      .map((r) => ({
        id: r.id,
        isOwner: viewerUserId !== null && r.userId === viewerUserId,
        authorName: r.authorName,
        entityType: r.entityType as ReviewEntityType,
        entityName: r.entityName,
        location: r.location,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        visitDate: r.visitDate,
        createdAt: r.createdAt.toISOString(),
      }));
  } catch (error) {
    throw sanitizeDbError('listReviews', error);
  }
}

export async function createReviewForUser(
  uid: string,
  email: string,
  displayName: string,
  input: {
    entityType: ReviewEntityType;
    entityName: string;
    location: string;
    rating: number;
    title: string;
    comment: string;
    visitDate: string;
  },
): Promise<UserReviewItem> {
  const user = await getOrCreateUser(uid, email, displayName);
  const safeAuthor = (displayName || email.split('@')[0] || 'Verified Traveler').slice(0, 80);
  try {
    const [row] = await db
      .insert(userReviews)
      .values({
        userId: user.id,
        authorName: safeAuthor,
        entityType: input.entityType,
        entityName: input.entityName,
        location: input.location,
        rating: input.rating,
        title: input.title,
        comment: input.comment,
        visitDate: input.visitDate,
      })
      .returning();

    return {
      id: row.id,
      isOwner: true,
      authorName: row.authorName,
      entityType: row.entityType as ReviewEntityType,
      entityName: row.entityName,
      location: row.location,
      rating: row.rating,
      title: row.title,
      comment: row.comment,
      visitDate: row.visitDate,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    throw sanitizeDbError('createReviewForUser', error);
  }
}

export async function deleteReviewForUser(uid: string, reviewId: number): Promise<boolean> {
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return false;
    const deleted = await db
      .delete(userReviews)
      .where(and(eq(userReviews.id, reviewId), eq(userReviews.userId, user.id)))
      .returning({ id: userReviews.id });
    return deleted.length > 0;
  } catch (error) {
    throw sanitizeDbError('deleteReviewForUser', error);
  }
}
