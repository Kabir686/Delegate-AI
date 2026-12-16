"""
chair.py - Agent 2 of 3: the Chair.

Runs a mini practice session the way a real MUN chair would, then scores
the delegate with the conference's rubric (rubric.json).

    STEP 1  SPEECH   - the student gives their opening speech
    STEP 2  POIs     - the Chair recognises points of information from
                       other delegations, one at a time
    STEP 3  CAUCUS   - the Chair opens a moderated caucus on a sub-topic
    STEP 4  SCORE    - the Chair scores every rubric criterion with evidence.
                       Python (not the AI) adds up the total and picks the
                       award band, so the maths is always right.

Run it:
    python chair.py --speech samples/speech_egypt.txt --country Egypt \
        --committee "Security Council" --topic "The Grand Ethiopian Renaissance Dam" \
        --others "Ethiopia, Sudan, United States, China"
"""

import argparse
import json

from common import (HERE, REFUSAL, WRITE_FOR_ME, ask, ask_json, check_reply,
                    get_context, guarded_ask, read_text, save_session)
from llm import MODEL, PROVIDER
from prompts import (AGENT_VERSION, CHAIR_CAUCUS_INSTRUCTION, CHAIR_POI_INSTRUCTION,
                     CHAIR_SCORE_PROMPT, CHAIR_SYSTEM_PROMPT, GOLDEN_RULE)


def load_rubric(path=None):
    return json.loads((HERE / (path or "rubric.json")).read_text(encoding="utf-8"))


def rubric_text(rubric):
    return "\n".join(f"- {c['name']} (max {c['max']}): {c['description']}"
                     for c in rubric["criteria"])


def student_turn(ctx, history, label):
    """Get the student's answer (with the write-for-me guardrail) and log it."""
    while True:
        answer = ask(f"{ctx['country'].upper()} (you): ")
        print()
        if not WRITE_FOR_ME.search(answer):
            break
        print(REFUSAL)
    history.append({"role": "user",
                    "content": f"[{label} - delegate of {ctx['country']}]: {answer}"})
    return answer


def chair_turn(history, instruction, purpose):
    history.append({"role": "user", "content": instruction})
    reply = guarded_ask(history, purpose=purpose)
    history.append({"role": "assistant", "content": reply})
    print(f"CHAIR: {reply}\n")
    return reply


# STEP 4 - SCORE --------------------------------------------------------------
def score_session(ctx, history, rubric):
    prompt = CHAIR_SCORE_PROMPT.format(rubric=rubric_text(rubric),
                                       golden_rule=GOLDEN_RULE, **ctx)
    data = ask_json(history + [{"role": "user", "content": prompt}],
                    purpose="chair_score", required_key="scores", temperature=0.2)

    # Python checks the AI's work: known criteria only, scores clamped to range.
    by_name = {str(s.get("criterion") or "").strip().lower(): s
               for s in data["scores"] if isinstance(s, dict)}
    card = []
    for c in rubric["criteria"]:
        s = by_name.get(c["name"].lower(), {})
        try:
            score = max(0, min(round(float(s.get("score", 0))), c["max"]))
        except (TypeError, ValueError):
            score = 0
        work_on = str(s.get("work_on") or "")
        if not check_reply(work_on)[0]:
            work_on = "(blocked: it suggested wording)"
        card.append({"criterion": c["name"], "score": score, "max": c["max"],
                     "evidence": str(s.get("evidence") or ""), "work_on": work_on})

    total = sum(c["score"] for c in card)
    max_total = sum(c["max"] for c in card)
    percent = round(100 * total / max_total) if max_total else 0
    award = next((a["award"] for a in sorted(rubric["awards"],
                                             key=lambda a: -a["min_percent"])
                  if percent >= a["min_percent"]), "No award band")
    return {"card": card, "total": total, "max_total": max_total,
            "percent": percent, "award": award, "overall": str(data.get("overall") or "")}


def print_scorecard(result):
    print("=" * 60)
    print("SCORECARD")
    print("=" * 60)
    for c in result["card"]:
        print(f"{c['criterion']:<26} {c['score']:>2}/{c['max']}")
        print(f"   Evidence: {c['evidence']}")
        print(f"   Work on:  {c['work_on']}")
    print("-" * 60)
    print(f"TOTAL {result['total']}/{result['max_total']} ({result['percent']}%)  "
          f"->  {result['award']}")
    print(f"\n{result['overall']}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="MUN Chair agent")
    parser.add_argument("--speech", help="path to the opening speech .txt")
    parser.add_argument("--country")
    parser.add_argument("--committee")
    parser.add_argument("--topic")
    parser.add_argument("--others", help="other delegations, comma separated")
    parser.add_argument("--pois", type=int, default=3, help="points of information")
    parser.add_argument("--caucus", type=int, default=1, help="moderated caucus turns")
    parser.add_argument("--rubric", help="rubric file (default rubric.json)")
    args = parser.parse_args(argv)

    print(f"\nChair v{AGENT_VERSION} [{PROVIDER}{' / ' + MODEL if MODEL else ''}]\n")

    ctx = get_context(args)
    others = args.others or ask("Other delegations in the room (comma separated): ")
    ctx["other_countries"] = others
    rubric = load_rubric(args.rubric)
    speech = read_text(args.speech, "opening speech")

    history = [
        {"role": "system", "content": CHAIR_SYSTEM_PROMPT.format(
            golden_rule=GOLDEN_RULE, **ctx)},
        {"role": "user", "content": f"[Opening speech - delegate of {ctx['country']}]: "
                                    f"{speech}"},
    ]

    print(f"\n[Step 1/4] Opening speech received. Session begins.\n")
    print(f"[Step 2/4] Points of information ({args.pois})\n")
    for _ in range(args.pois):
        chair_turn(history, CHAIR_POI_INSTRUCTION.format(**ctx), "chair_poi")
        if student_turn(ctx, history, "Answer to POI").lower() == "done":
            break

    print(f"[Step 3/4] Moderated caucus ({args.caucus})\n")
    for _ in range(args.caucus):
        chair_turn(history, CHAIR_CAUCUS_INSTRUCTION.format(**ctx), "chair_caucus")
        if student_turn(ctx, history, "Caucus speech").lower() == "done":
            break

    print("[Step 4/4] Scoring with the rubric...\n")
    result = score_session(ctx, history, rubric)
    print_scorecard(result)

    save_session("chair", ctx, {
        "rubric": rubric["name"],
        "speech": speech,
        "session": [m for m in history if m["role"] != "system"],
        "result": result,
    })


if __name__ == "__main__":
    main()
