# TripMate AI

Intelligent multi-agent travel planning platform built with React, Vite, Express (`server.ts`), Drizzle ORM, PostgreSQL (Cloud SQL), Firebase Authentication, Leaflet maps, Recharts, jsPDF, and server-side Gemini AI (`@google/genai`).

## Features

- **Animated Homepage**: Scenic coastal-mountain hero, drifting cloud layers, subtle airplane animation, typing tagline, glassmorphism search panel, and 10 curated travel sections.
- **9-Agent Orchestrated Trip Planner**: Coordinates Request Understanding, Destination Recommendation, Flight Research, Hotel Research, Itinerary Planning, Budget Management, Food Recommendation, Travel Information, and Final Coordinator agents over a shared workflow state with PostgreSQL checkpoints.
- **Multilingual & Multi-Currency**: Supports 8 languages (English, Telugu, Hindi, Tamil, Kannada, Malayalam, Spanish, French) and 9 currencies (INR, USD, EUR, GBP, AED, SGD, JPY, AUD, CAD) with live ExchangeRate-API conversion.
- **Destination Explorer & Live Weather**: Filterable Indian and international destinations with live Open-Meteo forecasts, attractions, local cuisine, safety tips, and official visa portal links.
- **Flights, Hotels, Trains & Buses**: Grounded research search pages with filtering, sorting, interactive Leaflet hotel map, external booking links, and honest estimate labels. Optional `AVIATIONSTACK_API_KEY` enriches flight schedules.
- **Smart Itinerary & Budget Dashboard**: Add/remove/reorder activities, regenerate individual days via AI, export downloadable PDFs, and inspect category-wise budget charts with alerts.
- **My Trips, My Bookings & Preferences**: Google Sign-In powered PostgreSQL persistence for saved trips, trip comparison, unverified booking references, chat threads, and user preferences.

## Environment Variables

Copy `.env.example` to `.env` and configure:
- `GEMINI_API_KEY` — Gemini API key (server-side only).
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` — PostgreSQL connection parameters.
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` — Admin credentials for schema migrations.
- `AVIATIONSTACK_API_KEY` (optional) — Enriches flight corridor schedules when set.

## Run Locally

```bash
npm install
npx drizzle-kit push --config=src/db/drizzle.config.ts
npm run dev
```

Open `http://localhost:3000`.

## Build & Start

```bash
npm run build
npm start
```
