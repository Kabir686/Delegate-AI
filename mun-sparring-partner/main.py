"""
main.py - one menu for all three agents.

    python main.py
"""

import chair
import opposing_delegate
import research_checker
import tests
from llm import MODEL, PROVIDER
from prompts import AGENT_VERSION

MENU = {
    "1": ("Opposing Delegate  - debate another country", opposing_delegate.main),
    "2": ("Chair              - POIs, caucus and a rubric score", chair.main),
    "3": ("Research Checker   - flag weak claims in a position paper", research_checker.main),
    "4": ("Run tests", tests.main),
}


def main():
    print(f"\n=== MUN Sparring Partner v{AGENT_VERSION} "
          f"[{PROVIDER}{' / ' + MODEL if MODEL else ''}] ===")
    print("The AI argues. You think.\n")
    for key, (label, _) in MENU.items():
        print(f"  {key}. {label}")
    choice = input("\nChoose 1-4: ").strip()
    if choice not in MENU:
        print("Not an option.")
        return
    fn = MENU[choice][1]
    fn([]) if choice != "4" else fn()


if __name__ == "__main__":
    main()
