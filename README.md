# Delegate AI

**The AI argues. The student thinks.**

Three AI agents that make Model UN delegates sharper, not lazier. None of them
ever writes anything the delegate will say.

| # | Agent | What it does | What it never does |
|---|---|---|---|
| 1 | **Opposing Delegate** | Finds the weak points in your speech that another country would attack | Write your speech |
| 2 | **Chair** | Scores your speech and answers with the conference rubric | Give you the answers |
| 3 | **Research Checker** | Flags claims in your position paper that have no source, are out of date or look wrong, and links where to check | Rewrite any sentence |

## What is in this repository

| Folder | What it is |
|---|---|
| [`web/`](web/) | **The website** (Next.js + Clerk sign-in), deployed on Vercel |
| [`mun-sparring-partner/`](mun-sparring-partner/) | The original Python terminal version, including the live debate and Chair sessions. See its [README](mun-sparring-partner/README.md) |

## Run the website on your computer

Needs [Node.js](https://nodejs.org) 20.9 or newer.

```bash
cd web
npm install
cp .env.example .env.local        # PROVIDER=mock works with no key
npm run dev                       # open http://localhost:3000
```

Other commands: `npm test` (10 checks), `npm run lint` (type check), `npm run build`.

## Deploy on Vercel

1. Import this GitHub repository in Vercel.
2. In **Settings → Build and Deployment → Root Directory**, choose `web`.
   Vercel then detects Next.js by itself. (If the project used
   `mun-sparring-partner` before, change it to `web`.)
3. In **Settings → Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `PROVIDER` | `api` (or `mock` for a demo with fake replies) |
   | `API_KEY` | your AI provider key |
   | `MODEL` | e.g. `gpt-4o-mini` |
   | `BASE_URL` | only for Mistral, Gemini or another OpenAI-compatible provider |
   | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | from Clerk → API keys (`pk_live_...` or `pk_test_...`) |
   | `CLERK_SECRET_KEY` | from Clerk → API keys (`sk_live_...` or `sk_test_...`) |
   | `REQUIRE_SIGN_IN` | `true` to allow only signed-in users to run the tools (protects your AI credits), otherwise `false` |

   Sign-in appears only when **both** Clerk keys are set. Keys live only in
   these variables, never in the code.
4. **Redeploy** after adding or changing variables (Deployments → ⋯ → Redeploy).
5. Open `https://<your-site>/api/health`. It shows which settings are in place
   (never their values), e.g. `"api_key_set": true, "sign_in": "optional"`.

Each tool can run for up to 60 seconds on Vercel, so slower AI models do not time out.

Never commit `.env`, `.env.local` or any secret key: `.gitignore` keeps them out.
