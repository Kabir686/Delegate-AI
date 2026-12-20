"""
tools.py - tools an agent can use besides the AI model itself.

An agent becomes much more useful when it can DO things: search, read
files, send email. Our first tool is a Wikipedia search, which needs no
API key. The Research Checker uses it to point the student to where they
can verify a claim. It never decides the claim is true; the student does.
"""

import json
import re
import urllib.parse
import urllib.request

from llm import PROVIDER

WIKI_API = "https://en.wikipedia.org/w/api.php"
HEADERS = {"User-Agent": "Delegate-AI/0.2 (student Model UN practice tool)"}


def wikipedia_search(query, limit=3, timeout=8):
    """
    Search Wikipedia. Returns a list of {"title", "url", "snippet"}.
    Returns [] if offline or anything goes wrong, so the agent keeps running.
    """
    if not query:
        return []
    if PROVIDER == "mock":
        slug = query.title().replace(" ", "_")
        return [{"title": query.title(),
                 "url": f"https://en.wikipedia.org/wiki/{slug}",
                 "snippet": "(mock search result)"}]

    params = urllib.parse.urlencode({
        "action": "query", "list": "search", "srsearch": query,
        "srlimit": limit, "format": "json",
    })
    try:
        req = urllib.request.Request(f"{WIKI_API}?{params}", headers=HEADERS)
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.load(resp)
    except Exception:  # noqa: BLE001 - offline, blocked, timeout...
        return []

    results = []
    for item in data.get("query", {}).get("search", []):
        title = item["title"]
        results.append({
            "title": title,
            "url": "https://en.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
            "snippet": re.sub(r"<[^>]+>", "", item.get("snippet", "")),
        })
    return results
