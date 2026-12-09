**Bell**

Bell is a live video app built on LiveKit and Supabase. It has two parts in one codebase:

**Bell Live** (at `/demo`) is a live sales demo tool. A presenter builds a personalized, animated presentation for one prospect, then presents it inside a video call. The slides are animated Remotion compositions that render on every participant's screen, so there is no screen share, no blur and no lag.

**Bell Live** (at `/`) is the original social video app: rooms, music, watch parties and reactions.

Live preview: https://bell-demo-opal.vercel.app/demo

**What Bell Live does**

| Area | What you get |
|---|---|
| Studio | Four steps: template, prospect (typed in or imported from HubSpot or Salesforce), your material (PDF, PowerPoint, Word, Excel, text and more), and cues. AI writes the deck from your material and the prospect. |
| Slides | Five template families (Results, Creativity, Analytics, Visual, Innovation), each with its own layouts, plus a style library per slide type: pricing cards with terms, booking slots, timelines, checklists, donut and bar charts, logo grids. |
| Editing | Canva style editing on the live preview: click any piece to recolor, resize, move, hide, retype or restyle it (font, weight, spacing, alignment); add text, shapes, images and icons; multi select, grouping, layers, undo and redo. Charts, steps, connections and pricing cards stay whole and are edited through their numbers and words. |
| Presenting | A full screen live preview before the call, a rocket launch into the room with a spoken "You are now live", and a waiting room that plays your own slides until guests arrive. |
| In the call | A floating cue panel with notes, voice cues that advance slides when you say a phrase, a private AI assistant, a laser pointer and spotlight, guest votes on pricing cards, guests picking a booking time, and reactions. Votes and bookings are saved per deck and shown under Results. |

**Tech**

React 19 and Vite, LiveKit (video and data channel), Supabase (auth, Postgres, storage, row level security), Remotion 4 (slides), GSAP (interface motion), Claude through the Anthropic SDK (deck writing, plan filling, assistant), ElevenLabs (the "You are now live" voice), lucide-react icons.

**Run it locally**

You need Node 22 or newer and `livekit-server` installed (`brew install livekit`).

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Supabase URL and publishable key.
3. Sign in to the Anthropic CLI with `ant auth login`, or set `ANTHROPIC_API_KEY` in `.env.local`.
4. `npm run demo` starts the LiveKit dev server, the local API on port 3001 and Vite on http://localhost:5174.

Open http://localhost:5174/demo, sign in, build a presentation and press Start demo.

**Deploy**

The app runs on Vercel. The `api/` folder holds the server routes as Vercel Functions (thin wrappers over `server/*.mjs`), and `vercel.json` sends every other path to the app. Set these in the Vercel project settings, never in the code:

| Variable | What it is |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Public Supabase values for the browser |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | The same values for the server routes |
| `VITE_LIVEKIT_URL` | Your LiveKit Cloud `wss://` address |
| `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | LiveKit Cloud keys, server only |
| `INVITE_SECRET` | A long random string that signs guest invite links |
| `ANTHROPIC_API_KEY` | Claude key for the AI features, server only |
| `NANGO_SECRET_KEY` | Optional, for CRM import |

Then run `npm run deploy` (which is `vercel deploy --prod`). `.vercelignore` keeps every `.env` file out of the upload.

**Where things live**

| Path | Contents |
|---|---|
| `src/demo/` | Studio, call room, editors, live interaction layer, motion |
| `src/slides/` | Remotion templates, style library, fonts, slide player |
| `src/presentation/` | Shared data rules: modes, looks, variants, icons |
| `server/` | Token, invite, AI, research, brand and CRM handlers |
| `api/` | Vercel Function wrappers for `server/` |
| `remotion/` | Still renders and the template gallery for checking slides |
| `public/sounds/` | The "You are now live" voice clip |

**Database**

Supabase tables `demo_decks`, `demo_materials` and `demo_results`, all owner only through row level security. Slide photos and material files live in Supabase Storage under each owner's folder.

**License**

MIT.
