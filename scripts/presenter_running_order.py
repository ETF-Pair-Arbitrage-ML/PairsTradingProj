"""Running-order table for docs/PRESENTER_SCRIPT.md, read from the deck's speaker notes.

Run from the repo root, after building the deck:  python -m scripts.presenter_running_order
Every slide's notes start with "NAME (m:ss)" or "NAME (m:ss, skip if running long)". This script adds those up per
presenter, lists the skippable slides, and prints the markdown table pasted into the presenter script.
Needs python-pptx. It only reads the .pptx.
"""
from __future__ import annotations

import re

from pptx import Presentation

from common.config import REPO_ROOT

DECK = REPO_ROOT / "docs" / "slides" / "ETF_Pairs_Arbitrage_Presentation.pptx"
NOTE = re.compile(r"(\w+) \((\d+):(\d+)(, skip[^)]*)?\)")
# The line each presenter says when handing over, keyed by the slide title it follows.
HAND_OFF = {
    "Safeguards against fooling ourselves": '"Syahid will show how we grouped the 100 ETFs and picked pairs."',
    "Rejecting opposite-moving pairs": '"Lincoln, over to the backtester."',
    "Sensitivity to costs": '"So Qingya built a filter to skip the bad signals."',
    "Is any of it more than luck?": '"Lincoln will show where the money went."',
    "Cost-aware entry across all periods": '"Syahid will show you all of this live."',
    "Live demo": '"Back to Lincoln to close."',
}


def mmss(seconds: int) -> str:
    return f"{seconds // 60}:{seconds % 60:02d}"


def main() -> None:
    deck = Presentation(DECK)
    n = len(deck.slides)
    fixed = {1: "Title", 2: "Problem statement", 3: "Our approach in 11 steps", n: "Close and questions"}
    rows, per_person, skipped = [], {}, []
    total = skipped_time = 0
    for i, slide in enumerate(deck.slides, 1):
        texts = [sh.text_frame.text for sh in slide.shapes if sh.has_text_frame and sh.text_frame.text.strip()]
        m = NOTE.match(slide.notes_slide.notes_text_frame.text)
        if not m:
            raise ValueError(f"slide {i}: notes must start with 'NAME (m:ss)'")
        who, sec, skip = m[1], int(m[2]) * 60 + int(m[3]), bool(m[4])
        per_person[who] = per_person.get(who, 0) + sec
        total += sec
        if skip:
            skipped.append(i)
            skipped_time += sec
        title, step = fixed.get(i), ""
        if not title:
            label = [t for t in texts if t.startswith("STEP ")]
            title = [t for t in texts if not t.startswith("STEP ") and t != "KEY FINDING"][0]
            step = label[0].split("·")[0].replace("STEP", "").replace("OF 11", "").strip() if label else ""
        rows.append(f"| {i} | {step} | {title} | {who.title()} | {mmss(sec)}{' (skip if long)' if skip else ''} | {HAND_OFF.get(title, '')} |")
    print("Per presenter: " + ", ".join(f"{k.title()} {mmss(v)}" for k, v in per_person.items()))
    print(f"Full talk {mmss(total)}; skip slides {', '.join(map(str, skipped))} to save {mmss(skipped_time)} -> {mmss(total - skipped_time)}\n")
    print("| Slide | Step | Title | Presenter | Time | Hand-off line |\n| --- | --- | --- | --- | --- | --- |")
    print("\n".join(rows))


if __name__ == "__main__":
    main()
