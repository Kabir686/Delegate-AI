"""
research_checker.py - Agent 3 of 3: the Research Checker.

Reads a position paper and flags claims that have no source, may be out of
date, or look wrong. It never rewrites a sentence; it only tells the
student what to check and where to start looking.

    STEP 1  EXTRACT  - the AI lists every factual claim and gives it a status
    STEP 2  LOOK UP  - for every flagged claim, the agent DECIDES to use a
                       tool (Wikipedia search) and collects places to verify
    STEP 3  REPORT   - Python builds the report and a source-coverage score,
                       and can export it as a Markdown file

Run it:
    python research_checker.py --paper samples/position_paper_egypt.txt \
        --country Egypt --committee "Security Council" \
        --topic "The Grand Ethiopian Renaissance Dam"
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import date

from common import HERE, ask_json, check_reply, get_context, read_text, save_session
from llm import MODEL, PROVIDER
from prompts import AGENT_VERSION, CHECK_PROMPT, GOLDEN_RULE
from tools import wikipedia_search

STATUS_LABELS = {
    "ok": "OK",
    "needs_source": "NEEDS SOURCE",
    "possibly_outdated": "POSSIBLY OUT OF DATE",
    "check_accuracy": "CHECK ACCURACY",
}


# STEP 1 - EXTRACT ------------------------------------------------------------
def extract_claims(ctx, paper):
    prompt = CHECK_PROMPT.format(today=date.today().isoformat(), paper=paper,
                                 golden_rule=GOLDEN_RULE, **ctx)
    data = ask_json([{"role": "user", "content": prompt}],
                    purpose="check_claims", required_key="claims", temperature=0.2)
    claims = []
    for c in data["claims"]:
        if not isinstance(c, dict):
            continue
        status = c.get("status", "needs_source")
        if status not in STATUS_LABELS:
            status = "needs_source"
        why = c.get("why", "")
        if not check_reply(why)[0]:          # golden rule applies here too
            why = "(blocked: it suggested wording)"
        claims.append({**c, "status": status, "why": why})
    return claims


# STEP 2 - LOOK UP (tool use) -------------------------------------------------
def look_up(claims):
    """Search every flagged claim. Searches run in parallel so a long paper
    does not take (claims x 8 seconds) when Wikipedia is slow."""
    todo = []
    for c in claims:
        c["lookups"] = []
        if c["status"] != "ok" and c.get("search_query"):
            todo.append(c)
    if todo:
        with ThreadPoolExecutor(max_workers=min(8, len(todo))) as pool:
            for c, results in zip(todo, pool.map(
                    lambda c: wikipedia_search(c["search_query"]), todo)):
                c["lookups"] = results
    return len(todo)


# STEP 3 - REPORT -------------------------------------------------------------
def build_report(ctx, claims):
    total = len(claims)
    sourced = sum(1 for c in claims if c.get("has_source"))
    flagged = [c for c in claims if c["status"] != "ok"]
    coverage = round(100 * sourced / total) if total else 0

    lines = [
        f"# Research check: {ctx['country']} - {ctx['topic']}",
        f"Committee: {ctx['committee']}  |  Checked: {date.today().isoformat()}  |  "
        f"Agent v{AGENT_VERSION}",
        "",
        f"**{total} claims found. {sourced} have a source ({coverage}% coverage). "
        f"{len(flagged)} need attention.**",
        "",
    ]
    for status, label in STATUS_LABELS.items():
        group = [c for c in claims if c["status"] == status]
        if not group or status == "ok":
            continue
        lines.append(f"## {label} ({len(group)})")
        for c in group:
            lines.append(f"- \"{c.get('text', '')}\"")
            lines.append(f"  - Why: {c['why']}")
            for r in c.get("lookups", []):
                lines.append(f"  - Start here: [{r['title']}]({r['url']})")
            if c["status"] != "ok" and not c.get("lookups"):
                lines.append(f"  - Search for: {c.get('search_query') or 'find a primary source'}")
        lines.append("")

    ok = [c for c in claims if c["status"] == "ok"]
    if ok:
        lines.append(f"## OK ({len(ok)})")
        lines += [f"- \"{c.get('text', '')}\"" for c in ok]
        lines.append("")

    lines.append("_Links are starting points, not proof. Find the original source "
                 "(UN documents, government sites, reputable news) before citing._")
    return "\n".join(lines), coverage


def main(argv=None):
    parser = argparse.ArgumentParser(description="MUN Research Checker agent")
    parser.add_argument("--paper", help="path to the position paper .txt")
    parser.add_argument("--country")
    parser.add_argument("--committee")
    parser.add_argument("--topic")
    args = parser.parse_args(argv)

    print(f"\nResearch Checker v{AGENT_VERSION} [{PROVIDER}"
          f"{' / ' + MODEL if MODEL else ''}]\n")

    ctx = get_context(args)
    paper = read_text(args.paper, "position paper")

    print("\n[Step 1/3] Finding every factual claim...")
    claims = extract_claims(ctx, paper)
    print(f"Found {len(claims)} claims.")

    print("[Step 2/3] Looking up flagged claims...")
    n = look_up(claims)
    print(f"Used the search tool for {n} claims.")

    print("[Step 3/3] Report\n")
    report, coverage = build_report(ctx, claims)
    print(report)

    if input("\nExport the report as a Markdown file? (y/n): ").strip().lower() == "y":
        folder = HERE / "reports"
        folder.mkdir(exist_ok=True)
        path = folder / f"{date.today().isoformat()}_{ctx['country']}_research_check.md".replace(" ", "_")
        path.write_text(report, encoding="utf-8")
        print(f"Exported to {path}")

    save_session("research_checker", ctx, {
        "paper": paper, "claims": claims, "source_coverage": coverage,
    })


if __name__ == "__main__":
    main()
