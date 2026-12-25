"""Running-order table for docs/PRESENTER_SCRIPT.md, read from the deck's speaker notes.

Run from the repo root, after building the deck:  python -m scripts.presenter_running_order
Every slide's notes start with "(m:ss)", or "(m:ss, hidden slide: ...)" for the slides Slide Show skips. This script adds
the times up per step, lists the hidden slides, and prints the two markdown tables pasted into the presenter script. The deck names no
presenters: the team splits the steps between themselves.
Needs python-pptx. It only reads the .pptx.
"""
from __future__ import annotations

import re

from pptx import Presentation
from pptx.enum.shapes import PP_PLACEHOLDER

from common.config import REPO_ROOT

DECK = REPO_ROOT / "docs" / "slides" / "ETF_Pairs_Arbitrage_Presentation.pptx"
NOTE = re.compile(r"\((\d+):(\d+)(, hidden[^)]*)?\)")
STEPS = ["Problem and goal", "Data and safeguards", "Grouping similar ETFs", "Pair selection", "Trading rules and backtester",
         "Baseline backtest", "ML trade filter", "Final test", "Diagnose and optimise", "Live demo", "Learnings and next steps"]


def mmss(seconds: int) -> str:
    return f"{seconds // 60}:{seconds % 60:02d}"


def running_order(deck_path=DECK) -> dict:
    """Every slide's number, step, title, seconds and hidden flag, plus the time per step without the hidden slides."""
    deck = Presentation(deck_path)
    n = len(deck.slides)
    fixed = {1: "Title", 2: "Problem statement", n: "Thank you and questions"}
    slides, steps = [], {}
    for i, slide in enumerate(deck.slides, 1):
        m = NOTE.match(slide.notes_slide.notes_text_frame.text)
        if not m:
            raise ValueError(f"slide {i}: notes must start with '(m:ss)'")
        hidden = slide._element.get("show") == "0"
        if hidden != bool(m[3]):
            raise ValueError(f"slide {i}: the notes and the hidden setting disagree")
        title = next((sh.text_frame.text for sh in slide.placeholders if sh.placeholder_format.type == PP_PLACEHOLDER.TITLE), "")
        shapes = {sh.name: sh.text_frame.text for sh in slide.shapes if sh.has_text_frame}
        label = shapes.get("step label", "")
        key = int(label.split()[1]) if label else (0 if i < n else 12)  # 0 = opening, 12 = close
        sec = int(m[1]) * 60 + int(m[2])
        slides.append({"slide": i, "step": key, "title": fixed.get(i) or title, "seconds": sec, "hidden": hidden,
                       "point": shapes.get("key finding", "")})
        steps.setdefault(key, {"slides": [], "seconds": 0})
        steps[key]["slides"].append(i)
        steps[key]["seconds"] += 0 if hidden else sec
    names = {0: "Opening (title, problem, approach)", 12: "Thank you and questions"}
    for k, v in steps.items():
        v["name"] = names.get(k) or f"{k}. {STEPS[k - 1]}"
        v["span"] = f"{v['slides'][0]}-{v['slides'][-1]}" if len(v["slides"]) > 1 else str(v["slides"][0])
    return {"slides": slides, "steps": steps, "total": sum(s["seconds"] for s in slides if not s["hidden"]), "hidden": [s["slide"] for s in slides if s["hidden"]]}


def main() -> None:
    o = running_order()
    print(f"Talk {mmss(o['total'])}; hidden slides {', '.join(map(str, o['hidden']))}\n")
    print("| Step | Slides | Time |\n| --- | --- | --- |")
    for k in sorted(o["steps"]):
        v = o["steps"][k]
        print(f"| {v['name']} | {v['span']} | {mmss(v['seconds'])} |")
    print("\n| Slide | Step | Title | Time |\n| --- | --- | --- | --- |")
    for s in o["slides"]:
        step = s["step"] if 0 < s["step"] < 12 else ""
        print(f"| {s['slide']} | {step} | {s['title']} | {mmss(s['seconds'])}{' (hidden)' if s['hidden'] else ''} |")


if __name__ == "__main__":
    main()
