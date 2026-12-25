"""Builds the Word presenter script that follows the submitted deck slide by slide.

Run from the repo root:  python -m scripts.build_presenter_script
Reads docs/slides/speaker_script.json (the words and times) and the .pptx (slide titles and key findings, read only).
Writes docs/slides/Full_Presenter_Script.docx and prints the time tables used in docs/PRESENTER_SCRIPT.md.
Needs python-docx and python-pptx.
"""
from __future__ import annotations

import json

from docx import Document
from docx.enum.text import WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from pptx import Presentation

from common.config import REPO_ROOT
from scripts.presenter_running_order import DECK, STEPS, mmss

SRC = REPO_ROOT / "docs" / "slides" / "speaker_script.json"
OUT = REPO_ROOT / "docs" / "slides" / "Full_Presenter_Script.docx"
ACCENT, MUTED, INK = RGBColor(0x1D, 0x4E, 0x89), RGBColor(0x6B, 0x6B, 0x6B), RGBColor(0x1A, 0x1A, 0x1A)
RIGHT = Cm(16)

BEFORE = [
    "One person shares the deck for the whole talk and moves the slides forward. Agree the switch points beforehand with the table below, or say \"next slide, please\".",
    "Share the PowerPoint window in Slide Show, not your whole desktop. With two screens, keep Presenter View on the second one. The speaker notes in the submitted deck are the older wording, so read from this script instead.",
    "Open pairs-trading-proj.vercel.app and pairslab-engine.onrender.com/docs in a browser 10 minutes early. The free server sleeps when nobody uses it and takes up to a minute to wake. Keep the backup video open in a third tab.",
    "Whoever runs the demo shares the browser for slide 36, then hands the share back at slide 37.",
    "Mute when you are not speaking, and turn off notifications.",
]
FAILS = [
    ("The site has not loaded within 30 seconds", "share the tab with the backup video (demo_backup.mp4) and talk over it. The older Streamlit app (pairstradingproject-nus-ml.streamlit.app) is a second fallback."),
    ("The video fails too", "share the deck again and talk through slides 4 and 17, which cover the same ideas as the pair explorer. Then go to slide 37."),
    ("Only the Pair lab is down", "the other pages still work. Skip the Pair lab and say the live server is waking up."),
    ("The Zoom share drops", "a teammate who has the deck open shares it and carries on from the same slide."),
]
FLIP = [
    ("The trade, the data, the rules and the costs", "4 to 8, 16, 17"), ("How we group ETFs and pick pairs", "9 to 15"),
    ("Results before machine learning, and costs", "18 to 20"), ("The machine learning filter", "21 to 26"),
    ("The final test, and whether it is luck", "27 to 29"), ("What we tried afterwards", "30 to 35"), ("The website and API", "36"),
]
CAREFUL = [
    ("Slide 17", "it says \"three small wins\". The gap closed three times, but one of those trades lost $15.91. Together they made $6.33, and the stop then lost $61.17. The script says \"converged three times and made about 6 dollars in total\". Do not say \"three wins\"."),
    ("Slide 34", "it says cost-aware entry \"helped most\", but the different-group bar is higher. That bar rests on only 47 trades, and it was not our pick on the training years. The script says so."),
    ("Slide 5", "it calls EEM and IEMG \"same index, two issuers\". Both are iShares funds that follow two very similar MSCI indexes. The script says they are \"almost the same fund\"."),
    ("Slide 37", "it gives pass rates of 9.4% and 8.2%, counted before we added the fourth rule. With all four rules they are 9.2% and 6.6%. The script says \"about 8% to 9%\", which matches the slide."),
    ("Slide 35", "it says cost-aware entry \"loses less in every period\". On the training years it made money, so the script says it \"does better in every period\"."),
    ("Slides 13 and 14", "they show 4,807 and 4,836 possible pairs, and 154 and 158 pairs in the same cluster. Slide 13 averages the 24 training and validation windows. Slide 14 averages all 30."),
    ("Slide 32", "it says no setting is good in both periods. A few exit and timeout settings are slightly positive in both, by less than 2% on validation. The script says \"none does well in both\"."),
]
EXTRA = [
    ("How many trades can be open at once?", "Up to 10, and at most 2 that use the same ETF. After a stop, that pair is blocked until the window ends."),
    ("Slide 18 says our pairs lost money on validation, but slide 30 shows $5 earned against $2.50 of costs. Why?", "Slide 30 counts every signal on its own. Slide 18 counts only the trades that fit our limits, such as at most 2 trades per ETF."),
    ("What happens at four times the cost?", "On the final test, cointegration only lost 46% and our ML filter lost 4%."),
    ("What else beat the original rules on validation?", "Skipping days with VIX above 25 made 0.7%, but it lost 2.5% at double costs. VIX measures how nervous the market is."),
    ("How do you correct for trying 87 configurations?", "We used the deflated Sharpe ratio, which allows for the number of tries. Our best idea scored 0.19, and 0.95 would be convincing."),
    ("How did you work out the t-stat?", "We used the Newey-West version, because a trade can last 20 days and so neighbouring days are linked."),
    ("Why predict profit after costs next?", "A first try ranked the validation trades better, with an AUC of 0.63 against 0.52. We have not tested it on new data."),
]
KEEP = [
    "The model gives \"the probability that the gap closes in time\". Do not call it the probability of profit.",
    "The 2024 to 2026 second look on slide 35 is \"not a clean test\".",
    "Say \"we found no evidence of skill\", not \"the model is useless\".",
]


def read_deck() -> dict[int, dict]:
    """Title, step number and key finding of every slide, taken from the submitted deck."""
    slides = list(Presentation(DECK).slides)
    fixed = {1: "Title", 2: "Problem statement", 3: "Our approach in 11 steps", len(slides): "Thank you and questions"}
    out = {}
    for i, slide in enumerate(slides, 1):
        texts = [sh.text_frame.text.strip() for sh in slide.shapes if sh.has_text_frame and sh.text_frame.text.strip()]
        label = next((t for t in texts if t.startswith("STEP ")), "")
        body = [t for t in texts if t != label and t != "KEY FINDING"]
        out[i] = {"title": fixed.get(i) or body[0], "step": int(label.split()[1]) if label else (12 if i == len(slides) else 0),
                  "point": texts[texts.index("KEY FINDING") + 1] if "KEY FINDING" in texts else ""}
    return out


def shade(p, fill: str, left: bool = False) -> None:
    ppr = p._p.get_or_add_pPr()
    if left:
        bdr = OxmlElement("w:pBdr")
        e = OxmlElement("w:left")
        for k, v in {"val": "single", "sz": "18", "space": "6", "color": "1D4E89"}.items():
            e.set(qn(f"w:{k}"), v)
        bdr.append(e)
        ppr.append(bdr)
    s = OxmlElement("w:shd")
    for k, v in {"val": "clear", "color": "auto", "fill": fill}.items():
        s.set(qn(f"w:{k}"), v)
    ppr.append(s)


def para(doc, runs, *, style=None, after=4, before=0, keep=False, indent=None):
    p = doc.add_paragraph(style=style)
    for text, o in runs:
        r = p.add_run(text)
        r.bold, r.italic = o.get("b"), o.get("i")
        r.font.size = Pt(o["size"]) if "size" in o else None
        if "color" in o:
            r.font.color.rgb = o["color"]
    f = p.paragraph_format
    f.space_after, f.space_before, f.keep_with_next = Pt(after), Pt(before), keep
    if indent:
        f.left_indent = Cm(indent)
    return p


def zoom(doc, text: str, keep=True) -> None:
    shade(para(doc, [("ZOOM  ", {"b": True, "size": 9, "color": ACCENT}), (text, {"i": True, "size": 9.5, "color": MUTED})], after=6, keep=keep, indent=0.2), "EAF0F7", left=True)


def table(doc, header, rows, widths) -> None:
    t = doc.add_table(rows=0, cols=len(header))
    t.style = "Table Grid"
    t.autofit = False
    for col, w in zip(t.columns, widths):
        col.width = Cm(w)
    for i, row in enumerate([header, *rows]):
        cells = t.add_row().cells
        for c, text, w in zip(cells, row, widths):
            c.width = Cm(w)
            p = c.paragraphs[0]
            p.paragraph_format.space_after = p.paragraph_format.space_before = Pt(2)
            r = p.add_run(str(text))
            r.font.size = Pt(10)
            if i == 0:
                r.bold, r.font.color.rgb = True, RGBColor(255, 255, 255)
                shd = OxmlElement("w:shd")
                for k, v in {"val": "clear", "color": "auto", "fill": "1D4E89"}.items():
                    shd.set(qn(f"w:{k}"), v)
                c._tc.get_or_add_tcPr().append(shd)
    head = t.rows[0]._tr.get_or_add_trPr()
    h = OxmlElement("w:tblHeader")
    h.set(qn("w:val"), "true")
    head.append(h)
    doc.add_paragraph().paragraph_format.space_after = Pt(4)


def slide_block(doc, e: dict, info: dict) -> None:
    p = doc.add_heading(level=2)
    p.add_run(f"Slide {e['slide']} · {info['title']}")
    r = p.add_run(f"\t{'can skip · ' if e.get('skip') else ''}{mmss(e['seconds'])}")
    r.font.size, r.font.color.rgb, r.bold = Pt(10), MUTED, False
    p.paragraph_format.tab_stops.add_tab_stop(RIGHT, WD_TAB_ALIGNMENT.RIGHT)
    if info["point"]:
        para(doc, [("On the slide: ", {"size": 9.5, "color": MUTED}), (info["point"], {"b": True, "size": 9.5, "color": ACCENT})], after=3, keep=True)
    if e.get("zoom"):
        zoom(doc, e["zoom"])
    for t in e["say"]:
        para(doc, [(t, {})], after=5)
    for i, (page, when, act, say) in enumerate(e.get("demo", []), 1):
        para(doc, [(f"{i}. {page} ", {"b": True}), (f"({when})  ", {"color": MUTED}), (act, {"i": True, "color": MUTED})], after=1, before=3, keep=True)
        para(doc, [(say, {})], after=4, indent=0.6)
    if e.get("after"):
        zoom(doc, e["after"], keep=False)


def bullets(doc, items) -> None:
    for it in items:
        runs = [(it, {})] if isinstance(it, str) else [(f"{it[0]}: ", {"b": True}), (it[1], {})]
        para(doc, runs, style="List Bullet", after=3)


def main() -> None:
    words = json.loads(SRC.read_text())["slides"]
    info = read_deck()
    if [e["slide"] for e in words] != list(info):
        raise ValueError("speaker_script.json must have one entry per slide of the deck, in order")
    name = {0: "Opening (title, problem, roadmap)", 12: "Thank you and questions", **{i: f"{i}. {t}" for i, t in enumerate(STEPS, 1)}}
    steps = {k: [e for e in words if info[e["slide"]]["step"] == k] for k in range(13)}
    full = {k: sum(e["seconds"] for e in v) for k, v in steps.items()}
    short = {k: sum(e["seconds"] for e in v if not e.get("skip")) for k, v in steps.items()}
    total, brief = sum(full.values()), sum(short.values())
    skips = ", ".join(str(e["slide"]) for e in words if e.get("skip"))
    rows = [(name[k], f"{v[0]['slide']}-{v[-1]['slide']}" if len(v) > 1 else str(v[0]["slide"]), mmss(full[k]), mmss(short[k])) for k, v in steps.items()]
    rows.append(("Total", "", mmss(total), mmss(brief)))
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    sec.left_margin = sec.right_margin = Cm(2.5)
    sec.top_margin = sec.bottom_margin = Cm(2.2)
    base = doc.styles["Normal"]
    base.font.name, base.font.size, base.font.color.rgb = "Calibri", Pt(11.5), INK
    base.paragraph_format.line_spacing = 1.12
    for name, size, before in [("Title", 22, 0), ("Heading 1", 15, 14), ("Heading 2", 12.5, 10)]:
        st = doc.styles[name]
        st.font.name, st.font.size, st.font.bold, st.font.color.rgb = "Cambria", Pt(size), True, ACCENT
        rf = st.element.get_or_add_rPr().get_or_add_rFonts()
        for a in ("asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"):
            rf.attrib.pop(qn(f"w:{a}"), None)
        rf.set(qn("w:hAnsi"), "Cambria")
        st.paragraph_format.space_before, st.paragraph_format.space_after, st.paragraph_format.keep_with_next = Pt(before), Pt(4), True
    bdr = doc.styles["Title"].element.find(".//" + qn("w:pBdr"))
    if bdr is not None:
        bdr.getparent().remove(bdr)

    doc.add_paragraph("ETF Pairs Arbitrage: Full Presenter Script", style="Title")
    para(doc, [("This script follows the submitted 41-slide deck. ", {"b": True}), (f"All 41 slides take about {mmss(total)} at a normal speaking pace, including a 2-minute demo. The limit is 20 minutes, so plan to "
                f"skip the seven slides marked \"can skip\" ({skips}). That brings the talk to about {mmss(brief)}.", {})], after=6)
    para(doc, [("Under each slide title is the key finding exactly as the slide shows it, then the words to read aloud. Shaded boxes are instructions, not things to say.", {})], after=6)
    doc.add_heading("Before you go live on Zoom", 1)
    bullets(doc, BEFORE)
    doc.add_heading("Time for each step", 1)
    table(doc, ["Step", "Slides", "All slides", "With skips"], rows, [8.2, 2.4, 2.7, 2.7])

    doc.add_heading("The script", 1)
    white = RGBColor(255, 255, 255)
    for k, entries in steps.items():
        head = {0: "OPENING", 12: "CLOSE"}.get(k) or f"STEP {k} OF 11 · {STEPS[k - 1].upper()}"
        p = para(doc, [(head, {"b": True, "size": 10, "color": white}), (f"\t{mmss(full[k])}", {"size": 10, "color": white})], before=12, after=2, keep=True)
        p.paragraph_format.tab_stops.add_tab_stop(RIGHT, WD_TAB_ALIGNMENT.RIGHT)
        shade(p, "1D4E89")
        for e in entries:
            slide_block(doc, e, info[e["slide"]])

    doc.add_heading("Slides where you should follow the script, not the slide", 1)
    para(doc, [("The wording on these submitted slides is not quite right. The script already says the correct thing. This list is here in case someone asks.", {})], after=6)
    bullets(doc, CAREFUL)
    doc.add_heading("If the live site fails", 1)
    bullets(doc, FAILS)
    doc.add_heading("Questions: which slide to open", 1)
    para(doc, [("Agree before the talk who takes each topic. The Learning Guide has 21 likely questions with answers.", {})], after=6)
    table(doc, ["Topic", "Slides"], FLIP, [8, 8])
    doc.add_heading("More questions someone might ask", 1)
    for q, a in EXTRA:
        para(doc, [(q, {"b": True})], after=1, before=3, keep=True)
        para(doc, [(a, {})], after=4)
    doc.add_heading("Lines to keep consistent", 1)
    bullets(doc, KEEP)

    fp = sec.footer.paragraphs[0]
    fp.alignment = 1
    fp.add_run("Full Presenter Script · page ").font.size = Pt(9)
    r = fp.add_run()
    r.font.size = Pt(9)
    for kind, text in [("begin", None), (None, "PAGE"), ("end", None)]:
        el = OxmlElement("w:fldChar" if kind else "w:instrText")
        if kind:
            el.set(qn("w:fldCharType"), kind)
        else:
            el.text = text
        r._r.append(el)
    doc.core_properties.title = "ETF Pairs Arbitrage: Full Presenter Script"
    doc.core_properties.author = ""
    doc.save(OUT)
    print(f"Wrote {OUT.relative_to(REPO_ROOT)}: {mmss(total)} in full, {mmss(brief)} without slides {skips}\n")
    print("| Step | Slides | Full | With skips |\n| --- | --- | --- | --- |")
    print("\n".join("| " + " | ".join(r) + " |" for r in rows))
    print("\n| Slide | Step | Title | Time |\n| --- | --- | --- | --- |")
    for e in words:
        i = info[e["slide"]]
        print(f"| {e['slide']} | {i['step'] if 0 < i['step'] < 12 else ''} | {i['title']} | {mmss(e['seconds'])}{' (can skip)' if e.get('skip') else ''} |")


if __name__ == "__main__":
    main()
