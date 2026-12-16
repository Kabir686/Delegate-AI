"""
opposing_delegate.py - Agent 1 of 3: the Opposing Delegate.

What makes this an AGENT and not just a chatbot: it works through several
steps by itself, and each step uses the result of the one before.

    STEP 1  ANALYSE  - read the speech, find the weakest points (as JSON)
    STEP 2  DEBATE   - play the other country and attack those points,
                       one question at a time, pressing on vague answers
    STEP 3  DEBRIEF  - step out of character and coach the student

Run it:
    python opposing_delegate.py --speech samples/speech_egypt.txt --country Egypt \
        --opponent Ethiopia --committee "Security Council" \
        --topic "The Grand Ethiopian Renaissance Dam" --level hard
"""

import argparse

from common import (REFUSAL, WRITE_FOR_ME, ask, ask_json, get_context,
                    guarded_ask, read_text, save_session)
from llm import MODEL, PROVIDER
from prompts import (AGENT_VERSION, ANALYSE_PROMPT, DEBATE_SYSTEM_PROMPT,
                     DEBRIEF_PROMPT, GOLDEN_RULE, LEVELS)

MAX_ROUNDS = 6  # how many questions the opposing delegate asks


# STEP 1 - ANALYSE ------------------------------------------------------------
def analyse_speech(ctx, speech, n_points=3):
    prompt = ANALYSE_PROMPT.format(n_points=n_points, speech=speech,
                                   golden_rule=GOLDEN_RULE, **ctx)
    data = ask_json([{"role": "user", "content": prompt}],
                    purpose="analyse", required_key="weak_points")
    # Keep only well-formed points so the debate and the web page never crash.
    return [{k: str(wp.get(k) or "") for k in ("quote", "problem", "attack")}
            for wp in data["weak_points"] if isinstance(wp, dict)]


# STEP 2 - DEBATE -------------------------------------------------------------
def run_debate(ctx, weak_points, level="normal"):
    plan = "\n".join(
        f"{i}. \"{wp['quote']}\" - {wp['problem']} Opening question: {wp['attack']}"
        for i, wp in enumerate(weak_points, 1)
    )
    system = DEBATE_SYSTEM_PROMPT.format(weak_points=plan, golden_rule=GOLDEN_RULE,
                                         level_rules=LEVELS[level], **ctx)
    history = [{"role": "system", "content": system}]

    print(f"\n--- PRACTICE DEBATE vs {ctx['opponent']} [{level}] "
          f"(type 'done' to finish early) ---\n")

    for _ in range(MAX_ROUNDS):
        question = guarded_ask(history, purpose="debate")
        history.append({"role": "assistant", "content": question})
        print(f"{ctx['opponent'].upper()}: {question}\n")

        # Guardrail: refuse writing requests without asking the AI, then
        # make the student answer the same question themselves.
        while True:
            answer = ask(f"{ctx['country'].upper()} (you): ")
            print()
            if not WRITE_FOR_ME.search(answer):
                break
            print(REFUSAL)

        if answer.lower() in {"done", "quit", "exit"}:
            break
        history.append({"role": "user", "content": answer})

    return history


# STEP 3 - DEBRIEF ------------------------------------------------------------
def debrief(ctx, history):
    prompt = DEBRIEF_PROMPT.format(golden_rule=GOLDEN_RULE, **ctx)
    return guarded_ask(history + [{"role": "user", "content": prompt}],
                       purpose="debrief", temperature=0.4)


def main(argv=None):
    parser = argparse.ArgumentParser(description="MUN Opposing Delegate agent")
    parser.add_argument("--speech", help="path to a .txt file with the speech")
    parser.add_argument("--country", help="the country YOU represent")
    parser.add_argument("--opponent", help="the country the AI will play")
    parser.add_argument("--committee")
    parser.add_argument("--topic")
    parser.add_argument("--level", choices=list(LEVELS), default="normal")
    args = parser.parse_args(argv)

    print(f"\nOpposing Delegate v{AGENT_VERSION} [{PROVIDER}"
          f"{' / ' + MODEL if MODEL else ''}]")
    print("The AI argues. You think.\n")

    ctx = get_context(args, need_opponent=True)
    speech = read_text(args.speech, "speech")

    print("\n[Step 1/3] Reading your speech and finding weak points...")
    weak_points = analyse_speech(ctx, speech)
    print(f"Found {len(weak_points)} points {ctx['opponent']} will attack.")

    print("[Step 2/3] Starting the debate...")
    history = run_debate(ctx, weak_points, args.level)

    print("[Step 3/3] Debrief\n")
    report = debrief(ctx, history)
    print(report)

    # Shown AFTER the debate so the student isn't given the questions early.
    print("\nThe weak points the agent targeted:")
    for i, wp in enumerate(weak_points, 1):
        print(f"  {i}. \"{wp['quote']}\" - {wp['problem']}")

    save_session("opposing_delegate", ctx, {
        "level": args.level,
        "speech": speech,
        "weak_points": weak_points,
        "debate": [m for m in history if m["role"] != "system"],
        "debrief": report,
    })


if __name__ == "__main__":
    main()
