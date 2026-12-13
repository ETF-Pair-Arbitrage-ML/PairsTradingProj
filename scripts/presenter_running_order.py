"""Running-order table for docs/PRESENTER_SCRIPT.md, read from the deck's speaker notes.

Run from the repo root, after building the deck:  python -m scripts.presenter_running_order
Every slide's notes start with "(m:ss)" or "(m:ss, skip if running long)". This script adds the times up per step,
lists the skippable slides, and prints the two markdown tables pasted into the presenter script. The deck names no
presenters: the team splits the steps between themselves.
Needs python-pptx. It only reads the .pptx.
"""
from __future__ import annotations

import re

from pptx import Presentation

from common.config import REPO_ROOT

DECK = REPO_ROOT / "docs" / "slides" / "ETF_Pairs_Arbitrage_Presentation.pptx"
NOTE = re.compile(r"\((\d+):(\d+)(, skip[^)]*)?\)")
STEPS = ["Problem and goal", "Data and safeguards", "Grouping similar ETFs", "Pair selection", "Trading rules and backtester",
         "Baseline backtest", "ML trade filter", "Final test", "Diagnose and optimise", "Live demo", "Learnings and next steps"]


def mmss(seconds: int) -> str:
    return f"{seconds // 60}:{seconds % 60:02d}"


def main() -> None:
    deck = Presentation(DECK)
    n = len(deck.slides)
    fixed = {1: "Title", 2: "Problem statement", 3: "Our approach in 11 steps", n: "Thank you and questions"}
    rows, per_step, skipped = [], {}, []
    total = skipped_time = 0
    for i, slide in enumerate(deck.slides, 1):
        texts = [sh.text_frame.text for sh in slide.shapes if sh.has_text_frame and sh.text_frame.text.strip()]
        m = NOTE.match(slide.notes_slide.notes_text_frame.text)
        if not m:
            raise ValueError(f"slide {i}: notes must start with '(m:ss)'")
        sec, skip = int(m[1]) * 60 + int(m[2]), bool(m[3])
        total += sec
        if skip:
            skipped.append(i)
            skipped_time += sec
        title, step = fixed.get(i), ""
        if not title:
            label = [t for t in texts if t.startswith("STEP ")]
            title = [t for t in texts if not t.startswith("STEP ") and t != "KEY FINDING"][0]
            step = label[0].split("·")[0].replace("STEP", "").replace("OF 11", "").strip() if label else ""
        key = int(step) if step else (0 if i < n else 12)  # 0 = opening, 12 = close
        full, short = per_step.get(key, (0, 0))
        per_step[key] = (full + sec, short + (0 if skip else sec))
        rows.append(f"| {i} | {step} | {title} | {mmss(sec)}{' (skip if long)' if skip else ''} |")
    print(f"Full talk {mmss(total)}; skip slides {', '.join(map(str, skipped))} to save {mmss(skipped_time)} -> {mmss(total - skipped_time)}\n")
    print("| Step | Slides | Full | With skips |\n| --- | --- | --- | --- |")
    for key in sorted(per_step):
        name = "Opening (title, problem, roadmap)" if key == 0 else ("Thank you and questions" if key == 12 else f"{key}. {STEPS[key - 1]}")
        slides = [r.split(" | ")[0][2:] for r in rows if (r.split(" | ")[1] == str(key)) or (key == 0 and int(r.split(" | ")[0][2:]) <= 3)
                  or (key == 12 and int(r.split(" | ")[0][2:]) == n)]
        span = f"{slides[0]}-{slides[-1]}" if len(slides) > 1 else slides[0]
        print(f"| {name} | {span} | {mmss(per_step[key][0])} | {mmss(per_step[key][1])} |")
    print("\n| Slide | Step | Title | Time |\n| --- | --- | --- | --- |")
    print("\n".join(rows))


if __name__ == "__main__":
    main()
