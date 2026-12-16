# Delegate AI

**The AI argues. The student thinks.**

Three AI agents that make Model UN delegates sharper, not lazier. None of them
ever writes anything the delegate will say.

| # | Agent | What it does | What it never does |
|---|---|---|---|
| 1 | **Opposing Delegate** | Plays another country, attacks the weak points in your speech, then coaches you | Write your speech |
| 2 | **Chair** | Runs points of information and a moderated caucus, then scores you with the conference rubric | Give you the answers |
| 3 | **Research Checker** | Flags claims in your position paper that have no source, are out of date or look wrong, and links where to check | Rewrite any sentence |

All the code lives in [`mun-sparring-partner/`](mun-sparring-partner/). Its
[README](mun-sparring-partner/README.md) explains how every agent works.

## Run it on your computer

```bash
cd mun-sparring-partner
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # PROVIDER=mock works with no key
python main.py                    # terminal menu for all three agents
uvicorn app:app --reload          # or the website, at http://localhost:8000
python tests.py                   # 20 checks
```

## Deploy the website on Vercel

1. Import this GitHub repository in Vercel.
2. In **Settings → General → Root Directory**, choose `mun-sparring-partner`.
3. In **Settings → Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `PROVIDER` | `api` (or `mock` for a demo with fake replies) |
   | `API_KEY` | your AI provider key |
   | `MODEL` | e.g. `gpt-4o-mini` |
   | `BASE_URL` | only for Mistral, Gemini or another OpenAI-compatible provider |
   | `CLERK_PUBLISHABLE_KEY` | optional: your Clerk `pk_live_...` key for production |

4. Deploy. Check `https://<your-site>/health` returns `{"status": "ok"}`.

Never commit `.env` or any secret key: `.gitignore` already keeps `.env` out.
