# Caption AI

AI captions tuned to whichever platform you're posting to. Upload a photo, describe the post, or both — pick a platform and tone, get 3 caption options back.

This is the "Coding" step of the plan (Layout → Flowchart → **Coding** → Deployment). It implements the [Figma mockup](https://www.figma.com/design/CirLkzqWqyZbEzEu4xfvwP) and follows the [system map](https://claude.ai/code/artifact/327313a2-f1c6-4f1e-9849-83fd551a4783) — same screens, same request flow, same architecture (Next.js on Vercel → Supabase → AI provider).

## Stack

- **Next.js 16** (App Router, TypeScript, Tailwind v4)
- **Supabase** — Auth, Postgres, Storage
- **Claude or GPT-4o** (vision + text) — pick one via env vars, swappable without touching UI code

## Project structure

```
src/
  app/
    page.tsx              Landing
    login/                Sign up / log in (Supabase Auth)
    auth/callback/         Email confirmation / magic-link handler
    generate/              Core screen — upload, describe, pick platform + tone, results inline
    dashboard/              Trial status, usage stats, caption history
    api/generate/           POST — calls the AI provider, returns 3 captions
    api/captions/            POST — saves a caption to history
  components/               NavBar, LoginForm, GenerateForm
  lib/
    ai.ts                  Provider-agnostic caption generation (Claude / OpenAI / mock)
    platforms.ts             Platform style profiles — data, not code (see below)
    trial.ts                  Trial countdown logic
    supabase/                Browser + server Supabase clients
  proxy.ts                  Auth gate for /generate and /dashboard (Next 16's replacement for middleware.ts)
supabase/schema.sql          Full DB schema + RLS policies
```

### Why platforms are data, not code

`src/lib/platforms.ts` holds one row per platform — voice, hashtag/emoji conventions, max length. `/api/generate` builds its prompt from that row. Adding "Threads" or tuning Instagram's voice is an edit to that file (or later, a row in a `platform_profiles` table — the shape already matches), not a new code path.

### Why the AI provider is swappable

`src/lib/ai.ts` reads `AI_PROVIDER` (or auto-detects from whichever API key is set) and calls Claude or GPT-4o behind the same `generateCaptions()` function. Neither the UI nor the API route knows which one is running. With no key set at all, it returns clearly-labeled sample captions so the rest of the app is testable before you've picked a provider.

## Setup

1. **Install dependencies**
   ```
   npm install
   ```

2. **Create a Supabase project** at [supabase.com](https://supabase.com/dashboard), then in the SQL editor run `supabase/schema.sql` — it creates `profiles` (with a trigger that starts the trial clock at signup), `captions`, and `generation_log`, all with row-level security.

3. **Copy the env file and fill it in**
   ```
   cp .env.example .env.local
   ```
   - `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Project Settings → API in Supabase.
   - `ANTHROPIC_API_KEY` **or** `OPENAI_API_KEY` — whichever provider you want live. Get one from [console.anthropic.com](https://console.anthropic.com) or [platform.openai.com](https://platform.openai.com).

   Without Supabase configured, the Landing/Generate pages still run using sample data — useful for previewing the UI before setup is finished. Without an AI key, `/api/generate` returns sample captions instead of erroring.

4. **Run it**
   ```
   npm run dev
   ```
   → http://localhost:3000

> **Note on this repo's dev container:** the sandbox this was built in has restricted network egress and can't reach `fonts.googleapis.com`, so `next build` fails there on font fetching alone (everything else — routes, types, lint — passed clean). This is a sandbox limitation, not an app bug: Vercel's build servers and your own machine have normal internet access, so `next build`/`next dev` will fetch the fonts (Sora, Source Sans 3, IBM Plex Mono) without issue.

## Deploying

1. **Push to GitHub** — create a repo and push this project (not done yet from this session; see below).
2. **Import into Vercel** — [vercel.com/new](https://vercel.com/new), pick the repo. Framework preset (Next.js) is auto-detected.
3. **Add the same environment variables** from `.env.local` in Vercel's Project Settings → Environment Variables.
4. Deploy. Every `git push` after that auto-deploys (see the architecture diagram).

## What's not built yet

- **Stripe / freemium billing** — the trial gate (30 days, in `src/lib/trial.ts`) works today; upgrading to a paid plan is a UI stub (`Upgrade to Pro` button) with no checkout wired up yet.
- **Regenerating a single caption** — the Results section currently regenerates all 3 at once; a per-card regenerate would mean the API accepting an "exclude these" list.
- **Image storage** — uploaded photos are sent straight to the AI provider and not persisted to Supabase Storage. Worth adding once you want to show the original photo back on saved history entries.
