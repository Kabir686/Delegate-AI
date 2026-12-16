"""
llm.py - the ONE place where we talk to an AI model.

Every other file calls ask_model(). That means if we switch AI provider
(OpenAI, Mistral, Gemini...) we only change settings in .env, not code.

PROVIDER=mock runs without any API key, using fake replies. Use it to
learn how the program flows before spending API credits.
"""

import json
import os

from dotenv import load_dotenv

load_dotenv()

PROVIDER = os.getenv("PROVIDER", "mock").lower()
MODEL = os.getenv("MODEL", "")
BASE_URL = os.getenv("BASE_URL") or None  # e.g. https://api.mistral.ai/v1
API_KEY = os.getenv("API_KEY", "")

_client = None


class ConfigError(RuntimeError):
    """Settings are missing (API key, model...). Shown to the user as-is."""


def _get_client():
    """Create the API client once and reuse it."""
    global _client
    if _client is None:
        from openai import OpenAI  # works with any OpenAI-compatible API

        if not API_KEY:
            raise ConfigError("No API_KEY found. Add it to your .env file "
                              "(or the Vercel environment variables).")
        if not MODEL:
            raise ConfigError("No MODEL set. Add it to your .env file "
                              "(or the Vercel environment variables).")
        # A timeout keeps a slow provider from hanging the web request forever.
        _client = OpenAI(api_key=API_KEY, base_url=BASE_URL, timeout=45, max_retries=1)
    return _client


def ask_model(messages, purpose="chat", temperature=0.7):
    """
    Send a list of messages to the AI and return its reply as text.

    messages: [{"role": "system"|"user"|"assistant", "content": "..."}]
    purpose:  "analyse", "debate" or "debrief" (only used by mock mode)
    """
    if PROVIDER == "mock":
        return _mock_reply(messages, purpose)

    response = _get_client().chat.completions.create(
        model=MODEL,
        messages=messages,
        temperature=temperature,
    )
    content = response.choices[0].message.content
    if not content:
        raise RuntimeError("The AI model returned an empty reply.")
    return content.strip()


# ---------------------------------------------------------------------------
# Mock mode - pretend AI replies so the program runs with no key.
# ---------------------------------------------------------------------------
_mock_turn = 0


def _mock_reply(messages, purpose):
    global _mock_turn

    if purpose == "analyse":
        return json.dumps({
            "weak_points": [
                {
                    "quote": "fair share of the Nile",
                    "problem": "No treaty or figure is given to define 'fair'.",
                    "attack": "Which agreement defines Egypt's 'fair share', "
                              "and why should Ethiopia accept a colonial-era treaty "
                              "it never signed?",
                },
                {
                    "quote": "the dam threatens millions",
                    "problem": "No data on how much water flow would actually drop.",
                    "attack": "By what percentage will the dam reduce flow to "
                              "Egypt, and what is your source?",
                },
                {
                    "quote": "we are open to dialogue",
                    "problem": "Vague promise with no concrete proposal.",
                    "attack": "Egypt says it is open to dialogue, so what exact "
                              "filling schedule would Egypt accept?",
                },
            ]
        })

    if purpose == "debate":
        lines = [
            "Honourable delegate of Egypt, you speak of a 'fair share'. Which "
            "agreement defines that share, and why should Ethiopia be bound by "
            "a treaty it never signed?",
            "That does not answer my question. Name the treaty and the year.",
            "Noted. Next: you claim the dam threatens millions. By what "
            "percentage will flow to Egypt drop, and what is your source?",
            "Final point: what exact filling schedule would Egypt accept?",
        ]
        reply = lines[min(_mock_turn, len(lines) - 1)]
        _mock_turn += 1
        return reply

    if purpose == "debrief":
        return (
            "1. Defended well\n- You stayed calm and kept to Egypt's position.\n\n"
            "2. Still weak\n- 'Fair share': you could not name a treaty.\n"
            "- No data to back the 'millions threatened' claim.\n\n"
            "3. Research next\n- The 1959 Nile Waters Agreement and who signed it.\n"
            "- Independent estimates of GERD's effect on downstream flow.\n"
            "- The 2015 Declaration of Principles and what Egypt agreed to."
        )

    if purpose == "chair_poi":
        pois = [
            "The Chair recognises the delegate of Ethiopia with a point of "
            "information. Ethiopia asks: does Egypt deny Ethiopia's right to "
            "use its own water resources for development?",
            "The delegate of Sudan asks: Sudan also sits downstream. Why does "
            "Egypt's proposal not mention Sudan's interests at all?",
            "The delegate of the United States asks: which body would enforce "
            "the 'legally binding agreement' Egypt is calling for?",
        ]
        reply = pois[min(_mock_turn, len(pois) - 1)]
        _mock_turn += 1
        return reply

    if purpose == "chair_caucus":
        return ("The Chair opens a moderated caucus on drought-year water "
                "releases. The delegate of Egypt has the floor for 45 seconds.")

    if purpose == "chair_score":
        return json.dumps({
            "scores": [
                {"criterion": "Research and knowledge", "score": 6,
                 "evidence": "Cited the 97% figure but no treaty in POI answers.",
                 "work_on": "Know the key treaties and their dates."},
                {"criterion": "Country policy", "score": 8,
                 "evidence": "Stayed close to Egypt's real position throughout.",
                 "work_on": "Show awareness of Egypt's past negotiating offers."},
                {"criterion": "Argument and rebuttal", "score": 5,
                 "evidence": "The Sudan POI answer did not address the question.",
                 "work_on": "Answer the exact question before adding context."},
                {"criterion": "Solutions", "score": 4,
                 "evidence": "'Legally binding agreement' was never made concrete.",
                 "work_on": "Have specific mechanisms ready (who, what, when)."},
                {"criterion": "Diplomacy and delivery", "score": 8,
                 "evidence": "Formal, respectful tone in every answer.",
                 "work_on": "Keep answers shorter under time pressure."},
            ],
            "overall": "A diplomatic delegate with a solid grasp of Egypt's "
                       "position. Needs harder evidence and concrete solutions.",
        })

    if purpose == "check_claims":
        return json.dumps({"claims": [
            {"text": "Ninety-seven percent of our fresh water comes from this river",
             "type": "statistic", "has_source": False, "status": "needs_source",
             "why": "Key statistic with no citation.",
             "search_query": "Egypt Nile water dependence"},
            {"text": "the dam is 50 percent complete", "type": "statistic",
             "has_source": False, "status": "possibly_outdated",
             "why": "Construction status changes; this may be years old.",
             "search_query": "Grand Ethiopian Renaissance Dam"},
            {"text": "the 1959 Nile Waters Agreement signed by all Nile Basin countries",
             "type": "treaty", "has_source": False, "status": "check_accuracy",
             "why": "Check who actually signed this agreement.",
             "search_query": "1959 Nile Waters Agreement"},
            {"text": "the 2015 Declaration of Principles (UN Treaty Collection)",
             "type": "treaty", "has_source": True, "status": "ok",
             "why": "Cited with a source.", "search_query": ""},
        ]})

    return "(mock reply)"
