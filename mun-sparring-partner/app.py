"""
Minimal FastAPI entrypoint so Vercel can deploy this project.

The original agents are interactive CLI tools. This provides a basic
web interface / API shell until a full web version is built.
"""

from fastapi import FastAPI

app = FastAPI(title="MUN Sparring Partner", version="0.1.0")


@app.get("/")
def root():
    return {
        "message": "MUN Sparring Partner",
        "status": "running",
        "note": "This is a minimal wrapper. The full agents are currently CLI-only.",
        "agents": [
            "opposing_delegate",
            "chair",
            "research_checker"
        ]
    }


@app.get("/health")
def health():
    return {"status": "ok"}
