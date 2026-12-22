# Delegate AI

**The AI argues. The student thinks.**

Three AI agents that make Model UN delegates sharper, not lazier. None of them
ever writes anything the delegate will say.

| # | Agent | What it does | What it never does |
|---|---|---|---|
| 1 | **Opposing Delegate** | Plays another country, finds the weak points in your speech and debates you on them live, then a coach debriefs you | Write your speech |
| 2 | **Chair** | Scores your speech and answers with the conference rubric, and tracks your scores over time | Give you the answers |
| 3 | **Research Checker** | Flags claims in your position paper that have no source, are out of date or look wrong, and links where to check | Rewrite any sentence |

## What is in this repository

| Folder | What it is |
|---|---|
| [`web/`](web/) | **The website** (Next.js + Clerk sign-in), deployed on Vercel |
| [`mun-sparring-partner/`](mun-sparring-partner/) | The original Python terminal version, including the live debate and Chair sessions. See its [README](mun-sparring-partner/README.md) |

## The website

| Page | What it does |
|---|---|
| `/` | Landing page |
| `/dashboard` | Progress at a glance: chair score over time, score by rubric criterion, practice streak, recent sessions |
| `/practice/debate` | Live debate with the Opposing Delegate (easy / normal / hard), then a coach's debrief |
| `/practice/research` | Research Checker for a position paper, with Wikipedia starting points |
| `/practice/chair` | Chair score with the rubric |
| `/history` | Every saved session, with filters and search |
| `/settings` | Delegate profile (fills in every form), import / export / delete data, account |

Saved sessions and the profile stay in the browser's local storage. Nothing is
stored on a server.

## Run the website on your computer

Needs [Node.js](https://nodejs.org) 20.9 or newer.

```bash
cd web
npm install
cp .env.example .env.local        # PROVIDER=mock works with no key
npm run dev                       # open http://localhost:3000
```

Other commands: `npm test` (25 checks), `npm run lint` (type check), `npm run build`.

## Deploy on Vercel

1. Import this GitHub repository in Vercel.
2. In **Settings → Build and Deployment → Root Directory**, choose `web`.
   Vercel then detects Next.js by itself. (If the project used
   `mun-sparring-partner` before, change it to `web`.)
3. In **Settings → Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `PROVIDER` | `api` (`mock` = demo mode with fixed example replies) |
   | `API_KEY` | your Perplexity key, `pplx-...` (perplexity.ai → Settings → API) |
   | `MODEL` | `sonar-pro` (a Perplexity preset). Or a model written as provider/model, e.g. `openai/gpt-4o`. If it is not accepted, the error lists the models your key can use |
   | `BASE_URL` | `https://api.perplexity.ai` |
   | `API_STYLE` | optional, leave it out. Perplexity automatically uses its newer Responses API (`/v1/responses`); other providers use chat completions. Set `responses` or `chat` only to force one |
   | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | from Clerk → API keys (`pk_live_...` or `pk_test_...`) |
   | `CLERK_SECRET_KEY` | from Clerk → API keys (`sk_live_...` or `sk_test_...`) |
   | `REQUIRE_SIGN_IN` | `true` to allow only signed-in users to run the tools (protects your AI credits), otherwise `false` |

   Sign-in appears only when **both** Clerk keys are set. Keys live only in
   these variables, never in the code. Type the values without quotes.

   Another OpenAI-compatible provider works too: OpenAI needs no `BASE_URL`
   (`MODEL` e.g. `gpt-4o-mini`), others take their own `BASE_URL`.

   `/api/health` shows `"model"` and `"api_style"` (`responses` for Perplexity), so you can
   check them after a deploy.
4. **Redeploy** after adding or changing variables (Deployments → ⋯ → Redeploy).
5. Open `https://<your-site>/api/health`. `"ai": "real model"` means results are real.
   If it says `DEMO MODE`, every tool returns the same fixed example about Egypt
   and the Nile, whatever you paste in (the site also shows a yellow banner).
   It also shows which settings are in place
   (never their values), e.g. `"api_key_set": true, "sign_in": "optional"`.

Each tool can run for up to 60 seconds on Vercel, so slower AI models do not time out.

Never commit `.env`, `.env.local` or any secret key: `.gitignore` keeps them out.
