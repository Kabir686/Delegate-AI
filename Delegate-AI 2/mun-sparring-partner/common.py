"""
common.py - helpers shared by all three agents.

    ask()            ask the user something in the terminal
    read_text()      load a speech / paper from a file or let the user paste it
    parse_json()     safely read JSON out of an AI reply
    WRITE_FOR_ME     catches "write it for me" requests from the student
    check_reply()    catches AI replies that hand the student wording
    guarded_ask()    ask the AI, and block + regenerate replies that break the rule
    save_session()   save a session, only if the student says yes
"""

import json
import re
from datetime import datetime
from pathlib import Path

from llm import ask_model, PROVIDER, MODEL
from prompts import AGENT_VERSION

HERE = Path(__file__).parent


# ---------------------------------------------------------------------------
# Terminal input
# ---------------------------------------------------------------------------
def ask(prompt_text):
    """Ask the user something; keep asking until the answer is not empty."""
    while True:
        value = input(prompt_text).strip()
        if value:
            return value


def read_text(path, what="text"):
    """Load text from a file, or let the user paste it (end with END)."""
    if path:
        return Path(path).read_text(encoding="utf-8").strip()
    print(f"\nPaste your {what}. Type END on its own line when done:")
    lines = []
    while True:
        line = input()
        if line.strip() == "END":
            break
        lines.append(line)
    return "\n".join(lines).strip()


def parse_json(text):
    """Models sometimes wrap JSON in ```code fences```. Strip them, then parse."""
    cleaned = re.sub(r"^```(json)?|```$", "", text.strip(), flags=re.MULTILINE)
    match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if not match:
        raise ValueError("No JSON found in the model's reply.")
    return json.loads(match.group(0))


def ask_json(messages, purpose, required_key, temperature=0.3):
    """Ask for JSON. If the reply is broken, retry once with a firmer request."""
    reply = ask_model(messages, purpose=purpose, temperature=temperature)
    try:
        data = parse_json(reply)
        data[required_key]
        return data
    except (ValueError, KeyError, json.JSONDecodeError):
        retry = messages + [
            {"role": "assistant", "content": reply},
            {"role": "user", "content": "That was not valid JSON in the shape I asked "
                                        "for. Reply with ONLY the JSON."},
        ]
        data = parse_json(ask_model(retry, purpose=purpose, temperature=0))
        data[required_key]
        return data


# ---------------------------------------------------------------------------
# Guardrail 1: the STUDENT asks the AI to do the work
# ---------------------------------------------------------------------------
WRITE_FOR_ME = re.compile(
    r"\b(write|draft|rewrite|reword|improve|fix)\b.*\b(speech|paper|answer|reply|"
    r"clause|resolution|for me|it)\b",
    re.IGNORECASE,
)

REFUSAL = ("COACH: I won't write it for you, that's the whole point. "
           "Try answering in your own words, even roughly.\n")


# ---------------------------------------------------------------------------
# Guardrail 2: the AI tries to hand the student wording anyway
# ---------------------------------------------------------------------------
LEAK_PHRASES = re.compile(
    r"\b(you (could|should|might|can) (say|write|argue that)|try saying|"
    r"here'?s (a|an|your|my) (draft|version|speech|opening|answer|reply)|"
    r"suggested (wording|answer|reply|sentence)|"
    r"a (better|stronger) (answer|reply|response) (would be|is)|"
    r"instead,? (say|write)|rephrase (it|this) as|sample (answer|speech|reply))\b",
    re.IGNORECASE,
)
LONG_QUOTE = re.compile(r"[\"“]([^\"”]{0,600})[\"”]")
BLOCKED = ("(The agent tried to give you wording, so that reply was blocked. "
           "Answer in your own words.)")


def check_reply(reply):
    """Return (ok, reason). Not ok = the reply looks like wording for the student."""
    if LEAK_PHRASES.search(reply):
        return False, "suggests wording"
    for quote in LONG_QUOTE.findall(reply):
        if len(quote.split()) >= 25:
            return False, "long quoted passage"
    return True, ""


def guarded_ask(messages, purpose, temperature=0.7):
    """Ask the AI. If the reply breaks the golden rule, regenerate once, then block."""
    reply = ask_model(messages, purpose=purpose, temperature=temperature)
    ok, reason = check_reply(reply)
    if ok:
        return reply

    retry = messages + [
        {"role": "assistant", "content": reply},
        {"role": "user", "content": f"Your last reply broke the golden rule ({reason}). "
                                    "Redo it. Challenge or question the student only. "
                                    "Do not give any wording they could use."},
    ]
    reply = ask_model(retry, purpose=purpose, temperature=temperature)
    ok, _ = check_reply(reply)
    return reply if ok else BLOCKED


# ---------------------------------------------------------------------------
# Saving (only with permission - students' work stays private)
# ---------------------------------------------------------------------------
def save_session(agent, ctx, data):
    if input("\nSave this session to the sessions/ folder? (y/n): ").strip().lower() != "y":
        print("Not saved.")
        return None
    folder = HERE / "sessions"
    folder.mkdir(exist_ok=True)
    stamp = datetime.now().strftime("%Y-%m-%d_%H%M")
    name = f"{stamp}_{agent}_{ctx.get('country', 'student')}.json".replace(" ", "_")
    path = folder / name
    path.write_text(json.dumps({
        "agent": agent,
        "agent_version": AGENT_VERSION,
        "provider": PROVIDER,
        "model": MODEL,
        "saved_at": datetime.now().isoformat(timespec="seconds"),
        "context": ctx,
        **data,
    }, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved to {path}")
    return path


def get_context(args, need_opponent=False):
    """Collect country / committee / topic (and opponent) from args or input."""
    ctx = {
        "country": args.country or ask("Your country: "),
        "committee": args.committee or ask("Committee: "),
        "topic": args.topic or ask("Topic: "),
    }
    if need_opponent:
        ctx["opponent"] = args.opponent or ask("Country the AI should play: ")
    return ctx
