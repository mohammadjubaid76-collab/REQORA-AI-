# Reqora AI — Turn Ambiguity Into Clarity

Reqora AI is a full-stack requirement intelligence application built with **Vite, React, TypeScript, Tailwind CSS, Express (`server.ts`), Zod, and the Google Gen AI SDK (`@google/genai`)**. It turns vague client requests into structured, evidence-backed project briefs, deliverables checklists, and prioritized clarification questions.

## Prerequisites

- **Node.js**: v22.x or newer (verified with Node v22.23.5)
- **Gemini API Key**: Required for live AI analysis (optional if previewing Demo Mode)

## Gemini API Key Setup

1. Install dependencies:

```bash
npm install
```

2. Get a Gemini API key from **Google AI Studio**.
3. Create `.env.local` in the project root.
4. Add this line to `.env.local`:

```env
GEMINI_API_KEY=your_actual_gemini_api_key
```

5. Restart the development server after adding or changing `.env.local`.
6. **Security rules**: Never put the key in frontend code, commit `.env.local` to Git (`.env.local` is ignored in `.gitignore`), or share your key publicly. `.env.example` is intentionally kept blank so each developer can add their own key locally.

## Running the Complete Application

One command starts both the **Express backend API** (`/api/health`, `/api/analyze`) and the **Vite React frontend** together on `http://localhost:3000`:

```bash
npm run dev
```

Additional commands:

```bash
# Type-check all TypeScript files (frontend + Express server)
npm run lint

# Build the production frontend bundle into dist/
npm run build

# Run the production Express server (serves dist/ + /api/* routes)
npm start
```

## API Endpoints

- `GET /api/health` — Returns `{ status: "ok", geminiConfigured: boolean }` without exposing any secrets.
- `POST /api/analyze` — Accepts `{ "requestText": "..." }`, validates input with Zod, runs Gemini analysis server-side, verifies exact verbatim evidence quotes, validates the structured JSON output with Zod, and returns the analysis payload.

## Demo Mode (Without an API Key)

If `GEMINI_API_KEY` is missing in `.env.local` (or if the Gemini API is temporarily unavailable), `/api/analyze` returns a safe `503` error and the UI clearly offers **Run demo analysis (local mock)**. Demo Mode bypasses the Express/Gemini server stages (`Steps 03–07`) and displays an explicit **Demo Mode (Local Mock Data)** banner so mock output is never confused with live Gemini results.

## Data Privacy

Client requests submitted to `/api/analyze` are processed in memory solely for generating the requirement analysis and are not stored in a database, local storage, or server logs.
