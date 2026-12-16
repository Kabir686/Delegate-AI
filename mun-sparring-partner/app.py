"""
app.py - FastAPI entrypoint for the web version (deployed on Vercel).

Serves the web UI at / and three JSON endpoints:

    POST /analyse    Opposing Delegate - weak points in a speech
    POST /research   Research Checker  - flag claims in a position paper
    POST /score      Chair             - rubric score for a session
    GET  /health     simple status check
"""

import logging
import os
import re
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse, Response
from pydantic import BaseModel, Field

from chair import load_rubric, score_session
from llm import ConfigError
from opposing_delegate import analyse_speech
from prompts import AGENT_VERSION, CHAIR_SYSTEM_PROMPT, GOLDEN_RULE
from research_checker import build_report, extract_claims, look_up

log = logging.getLogger("delegate-ai")

app = FastAPI(
    title="Delegate AI",
    version=AGENT_VERSION,
    description="The AI argues. The student thinks.",
)

HERE = Path(__file__).parent

# The Clerk publishable key comes ONLY from the CLERK_PUBLISHABLE_KEY
# environment variable (Vercel: Settings -> Environment Variables). It is never
# stored in the code. If it is missing or malformed, sign-in is switched off
# and the practice tools keep working.
CLERK_KEY_PATTERN = re.compile(r"^pk_(test|live)_[A-Za-z0-9+/=]+$")
HTML_TEMPLATE = (HERE / "index.html").read_text(encoding="utf-8")


def clerk_key() -> str:
    key = os.getenv("CLERK_PUBLISHABLE_KEY", "").strip()
    if key and not CLERK_KEY_PATTERN.match(key):
        log.warning("CLERK_PUBLISHABLE_KEY is not a valid publishable key; sign-in is off.")
        return ""
    return key


def render_page() -> str:
    return (HTML_TEMPLATE
            .replace("__CLERK_PUBLISHABLE_KEY__", clerk_key())
            .replace("__AGENT_VERSION__", AGENT_VERSION))


# Limits stop huge inputs from running up the AI bill or timing out.
SHORT = 120          # country, committee, opponent
TOPIC = 300
LONG = 20_000        # speech or position paper
MAX_HISTORY = 40


# ---------------------------------------------------------------------------
# Request models
# ---------------------------------------------------------------------------
class AnalyseRequest(BaseModel):
    speech: str = Field(min_length=20, max_length=LONG)
    country: str = Field(min_length=1, max_length=SHORT)
    opponent: str = Field(min_length=1, max_length=SHORT)
    committee: str = Field(min_length=1, max_length=SHORT)
    topic: str = Field(min_length=1, max_length=TOPIC)
    n_points: int = Field(default=3, ge=1, le=5)


class ResearchRequest(BaseModel):
    paper: str = Field(min_length=20, max_length=LONG)
    country: str = Field(min_length=1, max_length=SHORT)
    committee: str = Field(min_length=1, max_length=SHORT)
    topic: str = Field(min_length=1, max_length=TOPIC)


class Message(BaseModel):
    # Only the student's own words can be sent. The browser can never add
    # "system" or "assistant" messages and rewrite the Chair's instructions.
    role: Literal["user"] = "user"
    content: str = Field(min_length=1, max_length=LONG)


class ScoreRequest(BaseModel):
    country: str = Field(min_length=1, max_length=SHORT)
    committee: str = Field(min_length=1, max_length=SHORT)
    topic: str = Field(min_length=1, max_length=TOPIC)
    other_countries: str = Field(default="", max_length=TOPIC)
    history: list[Message] = Field(min_length=1, max_length=MAX_HISTORY)


def _clean(value: str) -> str:
    return " ".join(value.split())


# ---------------------------------------------------------------------------
# Errors: short, readable messages for the page; details go to the logs only
# ---------------------------------------------------------------------------
FIELD_NAMES = {"speech": "Speech", "paper": "Position paper", "country": "Your country",
               "opponent": "Opponent", "committee": "Committee", "topic": "Topic",
               "other_countries": "Other countries", "history": "Session",
               "content": "Answer"}


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exc: RequestValidationError):
    problems = []
    for err in exc.errors():
        field = next((str(p) for p in reversed(err.get("loc", ())) if isinstance(p, str)
                      and p not in ("body",)), "input")
        name = FIELD_NAMES.get(field, field)
        if err.get("type") == "string_too_short":
            problems.append(f"{name} is missing or too short.")
        elif err.get("type") == "string_too_long":
            problems.append(f"{name} is too long.")
        else:
            problems.append(f"{name}: {err.get('msg', 'invalid value')}.")
    return JSONResponse(status_code=422, content={"detail": " ".join(dict.fromkeys(problems))})


def _run(fn):
    """Run an agent step and turn any failure into a clean HTTP error."""
    try:
        return fn()
    except HTTPException:
        raise
    except ConfigError as e:
        log.error("Configuration error: %s", e)
        raise HTTPException(status_code=503, detail=f"The server is not set up yet. {e}")
    except Exception:  # noqa: BLE001
        log.exception("Agent failed")
        raise HTTPException(status_code=502, detail="The AI could not finish this "
                            "request. Please try again in a moment.")


# ---------------------------------------------------------------------------
# Web UI
# ---------------------------------------------------------------------------
@app.get("/", response_class=HTMLResponse)
def root():
    return HTMLResponse(render_page(), headers={
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
    })


FAVICON = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
           '<rect width="64" height="64" rx="14" fill="#0071e3"/>'
           '<text x="32" y="44" font-family="Arial,sans-serif" font-size="32" '
           'font-weight="700" text-anchor="middle" fill="#fff">D</text></svg>')


@app.get("/favicon.ico", include_in_schema=False)
@app.get("/favicon.svg", include_in_schema=False)
def favicon():
    return Response(FAVICON, media_type="image/svg+xml",
                    headers={"Cache-Control": "public, max-age=86400"})


@app.get("/health")
def health():
    return {"status": "ok", "version": AGENT_VERSION}


# ---------------------------------------------------------------------------
# API endpoints
# ---------------------------------------------------------------------------
@app.post("/analyse")
def analyse(req: AnalyseRequest):
    """Step 1 of Opposing Delegate: find weak points in a speech."""
    ctx = {"country": _clean(req.country), "opponent": _clean(req.opponent),
           "committee": _clean(req.committee), "topic": _clean(req.topic)}
    weak_points = _run(lambda: analyse_speech(ctx, req.speech.strip(),
                                              n_points=req.n_points))
    return {"weak_points": weak_points}


@app.post("/research")
def research(req: ResearchRequest):
    """Full Research Checker: extract claims, look them up, return report."""
    ctx = {"country": _clean(req.country), "committee": _clean(req.committee),
           "topic": _clean(req.topic)}

    def work():
        claims = extract_claims(ctx, req.paper.strip())
        look_up(claims)
        report, coverage = build_report(ctx, claims)
        return {"claims": claims, "source_coverage": coverage, "report": report}

    return _run(work)


@app.post("/score")
def score(req: ScoreRequest):
    """Score a chair session given the student's speech and answers."""
    ctx = {"country": _clean(req.country), "committee": _clean(req.committee),
           "topic": _clean(req.topic),
           "other_countries": _clean(req.other_countries) or "other delegations"}

    history = [{"role": "system",
                "content": CHAIR_SYSTEM_PROMPT.format(golden_rule=GOLDEN_RULE, **ctx)}]
    history += [{"role": "user", "content": m.content.strip()} for m in req.history]

    return _run(lambda: score_session(ctx, history, load_rubric()))
