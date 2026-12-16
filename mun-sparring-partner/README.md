# Delegate AI (formerly MUN Sparring Partner)

**The AI argues. The student thinks.**

Three AI agents that make Model UN delegates sharper, not lazier. None of them
ever writes anything the delegate will say.

| # | Agent | What it does | What it never does |
|---|---|---|---|
| 1 | **Opposing Delegate** | Plays another country, attacks the weak points in your speech, then coaches you | Write your speech |
| 2 | **Chair** | Runs points of information and a moderated caucus, then scores you with the conference rubric | Give you the answers |
| 3 | **Research Checker** | Flags claims in your position paper that have no source, are out of date or look wrong, and links where to check | Rewrite any sentence |

## Quick start

```bash
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # PROVIDER=mock works with no key
python main.py                    # menu for all three agents
```

Run the web version locally:

```bash
uvicorn app:app --reload          # then open http://localhost:8000
```

Or run one agent directly with the sample files:

```bash
python opposing_delegate.py --speech samples/speech_egypt.txt --country Egypt \
  --opponent Ethiopia --committee "Security Council" \
  --topic "The Grand Ethiopian Renaissance Dam" --level hard

python chair.py --speech samples/speech_egypt.txt --country Egypt \
  --committee "Security Council" --topic "The Grand Ethiopian Renaissance Dam" \
  --others "Ethiopia, Sudan, United States, China"

python research_checker.py --paper samples/position_paper_egypt.txt --country Egypt \
  --committee "Security Council" --topic "The Grand Ethiopian Renaissance Dam"
```

To use a real model, set `PROVIDER=api`, `API_KEY`, `MODEL` (and `BASE_URL` for
Mistral or Gemini) in `.env`. Any provider with an OpenAI-compatible API works.

## How each agent works

**1. Opposing Delegate**
`ANALYSE` finds 3 weak points (JSON) -> `DEBATE` attacks them one question at a
time, pressing on vague answers (easy / normal / hard) -> `DEBRIEF` gives
defended well / still weak / research next.

**2. Chair**
`SPEECH` -> `POIs` from other delegations -> `MODERATED CAUCUS` on a sub-topic ->
`SCORE` with `rubric.json`. The AI gives each score with evidence; **Python**
clamps the scores, adds the total and picks the award band, so the maths is
always right. Swap in the conference's own rubric before a real session.

**3. Research Checker**
`EXTRACT` every factual claim with a status -> `LOOK UP` flagged claims with a
**tool** (Wikipedia search, no key needed) -> `REPORT` with a source-coverage %
and an optional Markdown export. The sample paper has 3 deliberate mistakes to
catch.

## Two guardrails protect the golden rule

1. **Student input:** "write my answer for me" and similar are refused *before*
   the AI sees them, and the student has to answer the same question.
2. **AI output:** every reply is checked for handing over wording ("you could
   say...", sample answers, long quoted passages). A bad reply is regenerated
   once, and blocked if it breaks the rule again.

## Files

| File | What it is |
|---|---|
| `app.py` | Web version: FastAPI server for `index.html` and the `/analyse`, `/research`, `/score` API |
| `index.html` | The website (sign-in with Clerk, the three tools, saved sessions) |
| `vercel.json` | Vercel deployment settings |
| `.env.example` | Template for your `.env` settings |
| `main.py` | Menu for all three agents and the tests |
| `opposing_delegate.py`, `chair.py`, `research_checker.py` | The three agents |
| `prompts.py` | Every instruction given to the AI, the golden rule and the version number |
| `common.py` | Shared helpers and both guardrails |
| `llm.py` | The one place that talks to the AI model (`mock` mode needs no key) |
| `tools.py` | Tools agents can use: Wikipedia search |
| `rubric.json` | Chair scoring rubric and award bands |
| `tests.py` | Test method: 20 checks across guardrails, all agents and the web API, logged per version |
| `samples/` | Sample speech and position paper (Egypt on the GERD) |

## Testing and version history

Run `python tests.py` after every change. Each run is added to `test_log.txt`
with the agent version and model. Bump `AGENT_VERSION` in `prompts.py` whenever a
prompt changes, so results can be compared version by version.

## Privacy

Terminal version: sessions and reports are only saved if the student types `y`,
and stay in the local `sessions/` and `reports/` folders. Web version: results
are only saved when the student clicks "Save this result", and stay in that
browser's local storage. In both, nothing is sent anywhere except the AI
provider (and Wikipedia search queries for the Research Checker).

## Roadmap

- [x] Agent 1: Opposing Delegate, with difficulty levels
- [x] Agent 2: Chair, with rubric scoring
- [x] Agent 3: Research Checker, with a search tool
- [x] Input and output guardrails, test suite, version log
- [ ] Run the tests against a real model and tune the prompts
- [ ] School pilot: test with 3-5 delegates before a conference, record chair scores
- [x] Web version (FastAPI + Clerk on Vercel)
- [ ] Track before/after chair scores per delegate across the season
