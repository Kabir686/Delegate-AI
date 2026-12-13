"""
app.py - FastAPI entrypoint for Vercel deployment.

Serves a simple web UI at / and keeps the API endpoints.
"""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

from chair import load_rubric, score_session
from opposing_delegate import analyse_speech
from prompts import AGENT_VERSION
from research_checker import build_report, extract_claims, look_up

app = FastAPI(
    title="MUN Sparring Partner",
    version=AGENT_VERSION,
    description="The AI argues. The student thinks.",
)

HERE = Path(__file__).parent
HTML = (HERE / "index.html").read_text(encoding="utf-8")


# ---------------------------------------------------------------------------
# Request / response models
# ---------------------------------------------------------------------------
class AnalyseRequest(BaseModel):
    speech: str
    country: str
    opponent: str
    committee: str
    topic: str
    n_points: int = 3


class ResearchRequest(BaseModel):
    paper: str
    country: str
    committee: str
    topic: str


class ScoreRequest(BaseModel):
    country: str
    committee: str
    topic: str
    other_countries: str = ""
    history: list[dict]


# ---------------------------------------------------------------------------
# Web UI
# ---------------------------------------------------------------------------
@app.get("/", response_class=HTMLResponse)
def root():
    return HTML


@app.get("/health")
def health():
    return {"status": "ok", "version": AGENT_VERSION}


# ---------------------------------------------------------------------------
# API endpoints
# ---------------------------------------------------------------------------
@app.post("/analyse")
def analyse(req: AnalyseRequest):
    """Step 1 of Opposing Delegate: find weak points in a speech."""
    try:
        ctx = {
            "country": req.country,
            "opponent": req.opponent,
            "committee": req.committee,
            "topic": req.topic,
        }
        weak_points = analyse_speech(ctx, req.speech, n_points=req.n_points)
        return {"weak_points": weak_points}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/research")
def research(req: ResearchRequest):
    """Full Research Checker: extract claims, look them up, return report."""
    try:
        ctx = {
            "country": req.country,
            "committee": req.committee,
            "topic": req.topic,
        }
        claims = extract_claims(ctx, req.paper)
        look_up(claims)
        report, coverage = build_report(ctx, claims)
        return {
            "claims": claims,
            "source_coverage": coverage,
            "report": report,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/score")
def score(req: ScoreRequest):
    """Score a chair session given the conversation history."""
    try:
        ctx = {
            "country": req.country,
            "committee": req.committee,
            "topic": req.topic,
            "other_countries": req.other_countries,
        }
        rubric = load_rubric()
        result = score_session(ctx, req.history, rubric)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
