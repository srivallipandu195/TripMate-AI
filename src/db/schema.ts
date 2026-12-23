import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userPreferences = pgTable('user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  language: text('language').notNull().default('en'),
  currency: text('currency').notNull().default('INR'),
  defaultBudgetUsd: doublePrecision('default_budget_usd').notNull().default(1500),
  accommodationType: text('accommodation_type').notNull().default('Mid-range'),
  dietaryPreference: text('dietary_preference').notNull().default('Vegetarian'),
  preferredActivities: text('preferred_activities').notNull().default('["Sightseeing","Local Food","Culture"]'),
  travelStyle: text('travel_style').notNull().default('Balanced'),
  defaultTravellers: integer('default_travellers').notNull().default(2),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const trips = pgTable('trips', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  threadId: text('thread_id').notNull().unique(),
  title: text('title').notNull(),
  origin: text('origin').notNull(),
  destination: text('destination').notNull(),
  country: text('country').notNull().default(''),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  travellers: integer('travellers').notNull().default(2),
  rooms: integer('rooms').notNull().default(1),
  budgetUsd: doublePrecision('budget_usd').notNull().default(1500),
  estimatedTotalUsd: doublePrecision('estimated_total_usd').notNull().default(0),
  currency: text('currency').notNull().default('INR'),
  language: text('language').notNull().default('en'),
  dietaryPreference: text('dietary_preference').notNull().default('Any'),
  travelStyle: text('travel_style').notNull().default('Balanced'),
  planJson: text('plan_json').notNull(),
  agentTraceJson: text('agent_trace_json').notNull().default('[]'),
  weatherJson: text('weather_json').notNull().default('{}'),
  packingJson: text('packing_json').notNull().default('[]'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatThreads = pgTable('chat_threads', {
  id: serial('id').primaryKey(),
  threadId: text('thread_id').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tripId: integer('trip_id').references(() => trips.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  language: text('language').notNull().default('en'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  threadId: text('thread_id')
    .references(() => chatThreads.threadId, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  metadataJson: text('metadata_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workflowCheckpoints = pgTable('workflow_checkpoints', {
  id: serial('id').primaryKey(),
  threadId: text('thread_id').notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  agentName: text('agent_name').notNull(),
  stepOrder: integer('step_order').notNull(),
  stateJson: text('state_json').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tripId: integer('trip_id').references(() => trips.id, { onDelete: 'set null' }),
  category: text('category').notNull(), // flight | hotel | train | bus
  provider: text('provider').notNull(),
  referenceCode: text('reference_code').notNull(),
  title: text('title').notNull(),
  detailsJson: text('details_json').notNull().default('{}'),
  travelDate: text('travel_date').notNull(),
  amountUsd: doublePrecision('amount_usd').notNull().default(0),
  status: text('status').notNull().default('Saved Reference (Unverified)'),
  bookingUrl: text('booking_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  fullName: text('full_name').notNull().default(''),
  countryCode: text('country_code').notNull().default('+91'),
  mobileNumber: text('mobile_number').notNull().default(''),
  email: text('email').notNull().default(''),
  dateOfBirth: text('date_of_birth').notNull().default(''),
  country: text('country').notNull().default('India'),
  emergencyContactName: text('emergency_contact_name').notNull().default(''),
  emergencyContactPhone: text('emergency_contact_phone').notNull().default(''),
  autoFillConsent: boolean('auto_fill_consent').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userDocuments = pgTable('user_documents', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  documentType: text('document_type').notNull(), // passport | national_id | visa | driving_license | other
  originalFilename: text('original_filename').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  maskedNumber: text('masked_number').notNull().default(''),
  encryptedData: text('encrypted_data').notNull(),
  iv: text('iv').notNull(),
  authTag: text('auth_tag').notNull(),
  retentionDays: integer('retention_days').notNull().default(90),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tripExpenses = pgTable('trip_expenses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tripId: integer('trip_id').references(() => trips.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  category: text('category').notNull(), // hotel | food | transport | shopping | other
  amountUsd: doublePrecision('amount_usd').notNull(),
  originalAmount: doublePrecision('original_amount').notNull(),
  originalCurrency: text('original_currency').notNull().default('USD'),
  expenseDate: text('expense_date').notNull(),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userReviews = pgTable('user_reviews', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  authorName: text('author_name').notNull(),
  entityType: text('entity_type').notNull(), // hotel | restaurant | destination
  entityName: text('entity_name').notNull(),
  location: text('location').notNull().default(''),
  rating: integer('rating').notNull(),
  title: text('title').notNull().default(''),
  comment: text('comment').notNull(),
  visitDate: text('visit_date').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  preferences: one(userPreferences, {
    fields: [users.id],
    references: [userPreferences.userId],
  }),
  profile: one(userProfiles, {
    fields: [users.id],
    references: [userProfiles.userId],
  }),
  trips: many(trips),
  chatThreads: many(chatThreads),
  bookings: many(bookings),
  documents: many(userDocuments),
  expenses: many(tripExpenses),
  reviews: many(userReviews),
}));

export const tripsRelations = relations(trips, ({ one, many }) => ({
  user: one(users, {
    fields: [trips.userId],
    references: [users.id],
  }),
  bookings: many(bookings),
  expenses: many(tripExpenses),
}));

export const tripExpensesRelations = relations(tripExpenses, ({ one }) => ({
  user: one(users, {
    fields: [tripExpenses.userId],
    references: [users.id],
  }),
  trip: one(trips, {
    fields: [tripExpenses.tripId],
    references: [trips.id],
  }),
}));

export const userReviewsRelations = relations(userReviews, ({ one }) => ({
  user: one(users, {
    fields: [userReviews.userId],
    references: [users.id],
  }),
}));

export const chatThreadsRelations = relations(chatThreads, ({ one, many }) => ({
  user: one(users, {
    fields: [chatThreads.userId],
    references: [users.id],
  }),
  messages: many(chatMessages),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  thread: one(chatThreads, {
    fields: [chatMessages.threadId],
    references: [chatThreads.threadId],
  }),
}));

export const bookingsRelations = relations(bookings, ({ one }) => ({
  user: one(users, {
    fields: [bookings.userId],
    references: [users.id],
  }),
  trip: one(trips, {
    fields: [bookings.tripId],
    references: [trips.id],
  }),
}));
