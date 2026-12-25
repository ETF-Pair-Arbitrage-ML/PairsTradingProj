// Builds the presentation deck from the saved charts and numbers.
// Run from the repo root, after `python -m scripts.presentation_figures`:
//   npm install pptxgenjs jszip   (once, anywhere on NODE_PATH)
//   node docs/slides/build_deck.js
// Output: docs/slides/ETF_Pairs_Arbitrage_Presentation.pptx
//
// Structure: the talk walks through the method in 11 steps. One point per slide: a short title, the point in a
// pale-blue box, and one simple picture. The spoken words for every slide are in speaker_script.json and go into
// the speaker notes, so anything a slide says is also said out loud. Hidden slides stay in their step: Slide Show
// skips them, and typing the slide number opens one during questions.
// Every chart is built by code: native PowerPoint charts from deck_data.json, or matplotlib charts
// from scripts/presentation_figures.py.
// Style: white slides, one accent colour for our strategy, greys for everything else.
const path = require("path");
const fs = require("fs");
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..", "..");
const FIG = path.join(ROOT, "docs", "figures", "guide"), FIG_DECK = path.join(ROOT, "docs", "figures", "deck");
const figPath = name => path.join(name.startsWith("deck_") ? FIG_DECK : FIG, name + ".png");
const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, "deck_data.json"), "utf8"));
const SCRIPT = JSON.parse(fs.readFileSync(path.join(__dirname, "speaker_script.json"), "utf8"));
const OUT = path.join(__dirname, "ETF_Pairs_Arbitrage_Presentation.pptx");

const THEME = {
  name: "Pairs Arbitrage",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1A1A1A", lt1: "FFFFFF", dk2: "1D4E89", lt2: "F3F5F8",
    accent1: "1D4E89", accent2: "9DB4CF", accent3: "7A7A7A", accent4: "C4C4C4",
    accent5: "2E7D5B", accent6: "B03A2E", hlink: "1D4E89", folHlink: "7A7A7A",
  },
};
const HEX = { ink: "1A1A1A", accent: "1D4E89", tint: "9DB4CF", wash: "EAF0F7", muted: "6B6B6B",
  grey: "B3B3B3", light: "D6D6D6", darkGrey: "7A7A7A", rule: "D9D9D9", grid: "E6E6E6", red: "B03A2E", green: "2E7D5B" };

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in
pres.title = "ML-Assisted Statistical ETF Pairs Arbitrage";
pres.author = "Lincoln You, He Qingya, Muhammad Syahid";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const W = 13.333, H = 7.5, M = 0.75;
const FOOT = "NUS Fintech Society · ML-Assisted ETF Pairs Arbitrage";
const STEPS = ["Problem and goal", "Data and safeguards", "Grouping similar ETFs", "Pair selection", "Trading rules and backtester",
  "Baseline backtest", "ML trade filter", "Final test", "Diagnose and optimise", "Live demo", "Learnings and next steps"];

// ------------------------------------------------------------------ layouts (all white)
pres.defineSlideMaster({
  title: "COVER",
  background: { color: C.background1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 1.6, w: 10.8, h: 2.3, fontSize: 44, bold: true, color: C.text1, valign: "bottom", align: "left", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: M, y: 4.25, w: 10.8, h: 2.3, fontSize: 18, color: C.text1, valign: "top", align: "left", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({ title: "PLAIN", background: { color: C.background1 }, objects: [] }); // no placeholders, so no empty boxes in PowerPoint
pres.defineSlideMaster({
  title: "STEP",
  background: { color: C.background1 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.55, w: W - 2 * M, h: 0.75, fontSize: 32, bold: true, color: C.text1, valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: FOOT, options: { x: M, y: H - 0.45, w: 7, h: 0.3, fontSize: 10, color: "7F7F7F", margin: 0 } } },
  ],
  slideNumber: { x: W - M - 0.6, y: H - 0.45, w: 0.6, h: 0.3, fontSize: 10, color: "7F7F7F", align: "right" },
});

// ------------------------------------------------------------------ helpers
let SLIDE_NO = 0;
const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
// Speaker notes for the slide just added: its time, then the words from speaker_script.json.
function notes(s) {
  const e = SCRIPT.slides[SLIDE_NO - 1];
  if (e.slide !== SLIDE_NO) throw new Error(`speaker_script.json is out of order at slide ${SLIDE_NO}`);
  const words = e.say.join(" ").split(/\s+/).length;
  const sec = e.seconds || Math.max(10, Math.round(words / SCRIPT.words_per_minute * 12) * 5);
  const demo = (e.demo || []).map(([page, when, act, say], i) => `${i + 1}. ${page} (${when}). [${act}] ${say}`);
  s.addNotes([`(${mmss(sec)}${e.hidden ? ", hidden slide: only show it if someone asks" : ""})`, ...e.say, ...demo].join("\n\n"));
  if (e.hidden) s.hidden = true;
}
// A step slide. Returns the slide and the free content box {x, y, w, h}.
function step(n, title, { point, label = "KEY FINDING", caption } = {}) {
  const s = pres.addSlide({ masterName: "STEP", sectionTitle: n ? `${n}. ${STEPS[n - 1]}` : "Opening" });
  SLIDE_NO++;
  if (n) s.addText(`STEP ${n} OF ${STEPS.length} · ${STEPS[n - 1].toUpperCase()}`, { x: M, y: 0.3, w: 9, h: 0.3, fontSize: 11, bold: true, color: HEX.muted, charSpacing: 2, isTextBox: true, margin: 0, objectName: "step label" });
  s.addText(title, { placeholder: "title" });
  let top = 1.55, bottom = 6.85;
  if (point) {
    s.addShape(pres.shapes.RECTANGLE, { x: M, y: 1.4, w: W - 2 * M, h: 0.8, fill: { color: HEX.wash }, line: { color: HEX.wash }, objectName: "key finding box" });
    s.addText(label, { x: M + 0.3, y: 1.4, w: 2.0, h: 0.8, fontSize: 12, bold: true, color: HEX.accent, charSpacing: 2, valign: "middle", isTextBox: true, margin: 0 });
    s.addText(point, { x: M + 2.1, y: 1.4, w: W - 2 * M - 2.3, h: 0.8, fontSize: 20, bold: true, color: HEX.accent, valign: "middle", isTextBox: true, margin: 0, objectName: "key finding" });
    top = 2.5;
  }
  if (caption) {
    s.addText(caption, { x: M, y: 6.4, w: W - 2 * M, h: 0.4, fontSize: 15, color: HEX.muted, valign: "middle", isTextBox: true, margin: 0, objectName: "caption" });
    bottom = 6.3;
  }
  notes(s);
  return { s, box: { x: M, y: top, w: W - 2 * M, h: bottom - top } };
}
// an image fitted and centred inside a box
function img(s, name, b, top = false) {
  const [pw, ph] = DATA.img[name];
  const r = Math.min(b.w / pw, b.h / ph);
  const iw = pw * r, ih = ph * r;
  if (process.env.SLOTS) console.log(`slot ${name} ${b.w.toFixed(2)} x ${b.h.toFixed(2)} -> ${iw.toFixed(2)} x ${ih.toFixed(2)}`);
  s.addImage({ path: figPath(name), x: b.x + (b.w - iw) / 2, y: top ? b.y : b.y + (b.h - ih) / 2, w: iw, h: ih, altText: name.replace(/_/g, " ") });
}
function stack(b, frac = 0.5, gap = 0.15) {
  const h1 = (b.h - gap) * frac;
  return [{ x: b.x, y: b.y, w: b.w, h: h1 }, { x: b.x, y: b.y + h1 + gap, w: b.w, h: b.h - h1 - gap }];
}
function split(b, frac = 0.5, gap = 0.35) {
  const w1 = (b.w - gap) * frac;
  return [{ x: b.x, y: b.y, w: w1, h: b.h }, { x: b.x + w1 + gap, y: b.y, w: b.w - w1 - gap, h: b.h }];
}
// A block panel: a header bar, the content box, and an optional takeaway line in a dashed box underneath.
function panel(s, b, title, note) {
  s.addShape(pres.shapes.RECTANGLE, { x: b.x, y: b.y, w: b.w, h: 0.38, fill: { color: HEX.accent }, line: { color: HEX.accent }, objectName: "panel header" });
  s.addText(title, { x: b.x, y: b.y, w: b.w, h: 0.38, fontSize: 14, bold: true, color: "FFFFFF", align: "center", valign: "middle", isTextBox: true, margin: 0, objectName: "panel title" });
  let h = b.h - 0.5;
  if (note) {
    s.addText(note, { x: b.x, y: b.y + b.h - 0.6, w: b.w, h: 0.6, fontSize: 15, color: HEX.ink, align: "center", valign: "middle", isTextBox: true, margin: 4,
      line: { color: HEX.accent, width: 1, dashType: "dash" }, objectName: "panel takeaway" });
    h -= 0.72;
  }
  return { x: b.x, y: b.y + 0.5, w: b.w, h };
}
// A panel holding one chart image, with the takeaway placed right under the image.
function imgPanel(s, b, title, name, note, noteY) {
  const inner = panel(s, b, title);
  const [pw, ph] = DATA.img[name];
  const r = Math.min(inner.w / pw, (inner.h - (note ? 0.75 : 0)) / ph);
  const iw = pw * r, ih = ph * r;
  if (process.env.SLOTS) console.log(`slot ${name} ${inner.w.toFixed(2)} x ${(inner.h - (note ? 0.75 : 0)).toFixed(2)} -> ${iw.toFixed(2)} x ${ih.toFixed(2)}`);
  s.addImage({ path: figPath(name), x: inner.x + (inner.w - iw) / 2, y: inner.y, w: iw, h: ih, altText: name.replace(/_/g, " ") });
  if (note) s.addText(note, { x: b.x, y: noteY || inner.y + ih + 0.15, w: b.w, h: 0.6, fontSize: 15, color: HEX.ink, align: "center", valign: "middle", isTextBox: true, margin: 4,
    line: { color: HEX.accent, width: 1, dashType: "dash" }, objectName: "panel takeaway" });
}
// Two image panels side by side, with both takeaways on one line under the taller image.
function imgPair(s, box, left, right) {
  const halves = split(box, 0.5, 0.35);
  const bottoms = [left, right].map(([, name], i) => {
    const b = halves[i], [pw, ph] = DATA.img[name];
    const r = Math.min(b.w / pw, (b.h - 0.5 - 0.75) / ph);
    return b.y + 0.5 + ph * r;
  });
  const y = Math.max(...bottoms) + 0.15;
  [left, right].forEach(([title, name, note], i) => imgPanel(s, halves[i], title, name, note, y));
}
// A plain finance table: rule under the header, hairlines between rows, highlighted rows in a pale wash.
function table(s, rows, { x, y, w, colW, hl = [], red = [], size = 14, rowH = 0.42, align, name = "table" }) {
  const data = rows.map((r, i) => r.map((c, j) => ({
    text: String(c),
    options: {
      bold: i === 0 || hl.includes(i),
      color: i === 0 ? HEX.muted : (red.includes(i) ? HEX.red : (hl.includes(i) ? HEX.accent : HEX.ink)),
      fontSize: i === 0 ? size - 2 : size,
      fill: { color: hl.includes(i) ? HEX.wash : "FFFFFF" },
      align: align ? align[j] : (j === 0 ? "left" : "right"),
      valign: "middle",
      border: [{ type: "none" }, { type: "none" },
        { type: "solid", pt: i === 0 ? 1.25 : 0.5, color: i === 0 ? HEX.ink : HEX.rule }, { type: "none" }],
    },
  })));
  s.addTable(data, { x, y, w, colW, rowH, objectName: name });
}
const L = n => Array(n).fill("left");
const chartText = { catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", dataLabelFontFace: "+mn-lt", legendFontFace: "+mn-lt",
  titleFontFace: "+mn-lt", catAxisLabelColor: "444444", valAxisLabelColor: "6B6B6B", catAxisLabelFontSize: 15, valAxisLabelFontSize: 12,
  dataLabelFontSize: 15, dataLabelColor: "1A1A1A", valGridLine: { color: HEX.grid, size: 0.75 }, catGridLine: { style: "none" }, legendFontSize: 15,
  titleColor: "1A1A1A", titleFontSize: 15 };
const T = DATA.test, E = DATA.filter_effect, D = DATA.diag, V = DATA.variants, X = DATA.exits, MO = DATA.models, Q = DATA.simple;
const PCT2 = "+0.00\"%\";-0.00\"%\";0.00\"%\"", PCT1 = "+0.0\"%\";-0.0\"%\";0.0\"%\"";

// A two-column text table for the wordier slides: a bold label, then one short line.
const YEARS = ["Training years 2012-20", "Validation years 2021-23"];
function rowsTable(s, box, header, rows, { lw = 5.0, size = 18, rowH, red = [], name }) {
  const w = box.w, h = rowH || Math.min(0.85, (box.h - 0.5) / rows.length);
  const cell = (t, o) => ({ text: t, options: { valign: "middle", align: "left", fill: { color: "FFFFFF" }, ...o } });
  const line = (pt, color) => [{ type: "none" }, { type: "none" }, { type: "solid", pt, color }, { type: "none" }];
  s.addTable([
    header.map(t => cell(t, { fontSize: 14, bold: true, color: HEX.muted, border: line(1.25, HEX.ink) })),
    ...rows.map(([k, v], i) => [cell(k, { fontSize: size, bold: true, color: red.includes(i) ? HEX.red : HEX.accent, border: line(0.5, HEX.rule) }),
      cell(v, { fontSize: size, color: red.includes(i) ? HEX.red : HEX.ink, border: line(0.5, HEX.rule) })]),
  ], { x: box.x, y: box.y, w, colW: [lw, w - lw], rowH: [0.45, ...rows.map(() => h)], objectName: name });
}
// Big number with a line of text under it, in a pale box.
function bigNumber(s, b, num, text, { dark = false, size = 54 } = {}) {
  const ink = dark ? "FFFFFF" : HEX.accent;
  s.addShape(pres.shapes.RECTANGLE, { ...b, fill: { color: dark ? HEX.accent : HEX.wash }, line: { color: dark ? HEX.accent : HEX.wash }, objectName: "number box" });
  s.addText([{ text: num, options: { fontSize: size, bold: true, color: ink, breakLine: true } }, { text, options: { fontSize: 16, color: dark ? "FFFFFF" : HEX.ink } }],
    { x: b.x + 0.2, y: b.y, w: b.w - 0.4, h: b.h, align: "center", valign: "middle", isTextBox: true, margin: 0, objectName: "number" });
}

// ================================================================== opening
pres.addSection({ title: "Opening" });
let s = pres.addSlide({ masterName: "COVER", sectionTitle: "Opening" });
SLIDE_NO++;
s.addText("ML-Assisted Statistical Pairs Arbitrage", { placeholder: "title" });
s.addText([
  { text: "Lincoln You (Tech Lead) · He Qingya · Muhammad Syahid", options: { breakLine: true, bold: true, color: HEX.accent } },
  { text: "NUS Fintech Society ML/AI Capstone", options: { breakLine: true } },
  { text: "December 2026", options: { color: HEX.muted } },
], { placeholder: "body" });
notes(s);

s = pres.addSlide({ masterName: "PLAIN", sectionTitle: "Opening" });
SLIDE_NO++;
s.addText("PROBLEM STATEMENT", { x: M, y: 2.0, w: 6, h: 0.4, fontSize: 14, bold: true, color: HEX.accent, charSpacing: 3, isTextBox: true, margin: 0, objectName: "problem label" });
s.addText("Can machine learning tell which ETF pairs trades are worth taking?", { x: M, y: 2.5, w: 11.2, h: 2.4, fontSize: 44, bold: true, fontFace: "Cambria", color: HEX.ink, valign: "top", isTextBox: true, margin: 0, objectName: "problem statement" });
notes(s);

let r = step(0, "Our approach in four parts");
{
  const parts = [["1", "Find the pairs", "Steps 1 to 4"], ["2", "Trade them", "Steps 5 and 6"], ["3", "Add machine learning", "Steps 7 and 8"], ["4", "Learn from it", "Steps 9 to 11"]];
  const gap = 0.3, w = (r.box.w - gap * 3) / 4, y = 2.1, h = 3.2;
  parts.forEach(([n, t, d], i) => {
    const x = r.box.x + i * (w + gap);
    r.s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: HEX.wash }, line: { color: HEX.wash }, objectName: `part ${n} box` });
    r.s.addText(n, { x: x + 0.25, y: y + 0.25, w: 1, h: 0.75, fontSize: 40, bold: true, color: HEX.accent, isTextBox: true, margin: 0, objectName: `part ${n} number` });
    r.s.addText(t, { x: x + 0.25, y: y + 1.1, w: w - 0.4, h: 0.85, fontSize: 22, bold: true, color: HEX.ink, valign: "top", isTextBox: true, margin: 0, objectName: `part ${n} name` });
    r.s.addText(d, { x: x + 0.25, y: y + 2.1, w: w - 0.4, h: 0.45, fontSize: 16, color: HEX.muted, valign: "top", isTextBox: true, margin: 0, objectName: `part ${n} steps` });
  });
}

// ================================================================== 1. problem and goal
pres.addSection({ title: "1. Problem and goal" });
r = step(1, "The trade we automate", { label: "KEY IDEA", point: "When two similar ETFs drift apart, we bet that the gap will close" });
{
  const [a, b] = split(r.box, 0.63, 0.45);
  const ia = panel(r.s, a, "The gap between two oil funds, XLE and XOP");
  img(r.s, "deck_trade", ia);
  const ib = panel(r.s, b, "What we do");
  const acts = [["Gap is normal", "Wait"], ["Gap is too wide", "Buy the cheaper fund, short the pricier one"], ["Gap closes", "Take the profit"]];
  const gap = 0.18, h = (ib.h - gap * 2) / 3;
  acts.forEach(([t, d], i) => {
    const y = ib.y + i * (h + gap);
    r.s.addShape(pres.shapes.RECTANGLE, { x: ib.x, y, w: ib.w, h, fill: { color: HEX.wash }, line: { color: HEX.wash }, objectName: `action ${i + 1} box` });
    r.s.addText([{ text: t, options: { bold: true, color: HEX.accent, fontSize: 18, breakLine: true } }, { text: d, options: { color: HEX.ink, fontSize: 17 } }],
      { x: ib.x + 0.25, y, w: ib.w - 0.5, h, valign: "middle", isTextBox: true, margin: 0, objectName: `action ${i + 1}` });
  });
}

r = step(1, "Why these pairs move together", { label: "KEY IDEA", point: "The same thing drives both ETFs. When that driver changes, the pair can break" });
{
  const PC = DATA.pair_corr;
  const [a, b] = split(r.box, 0.44, 0.45);
  const ia = panel(r.s, a, "Four of the pairs we found");
  table(r.s, [["Pair", "What drives both"], ["XLE / XOP", "Oil price"], ["TLT / IEF", "US interest rates"], ["GLD / SLV", "Precious metals"], ["EWH / MCHI", "Hong Kong and China stocks"]],
    { x: ia.x, y: ia.y, w: ia.w, colW: [1.7, ia.w - 1.7], size: 17, rowH: 0.7, align: L(2), hl: [4], name: "pair driver table" });
  const ib = panel(r.s, b, "How closely each pair moves (correlation, 1 = exactly together)");
  const yl = PC.labels.map((y, i) => (i === 0 || y !== PC.labels[i - 1]) && +y % 2 === 0 ? y : "");
  const show = [["XLE / XOP", "XLE / XOP (oil)"], ["EWH / MCHI", "EWH / MCHI (China)"]];
  r.s.addChart(pres.charts.LINE, show.map(([k, name]) => ({ name, labels: yl, values: PC.series[k] })), {
    ...ib, chartColors: [HEX.grey, HEX.accent], lineSize: 2.5, lineDataSymbol: "none", valAxisMinVal: 0.4, valAxisMaxVal: 1.0, valAxisMajorUnit: 0.2,
    valAxisLabelFormatCode: "0.0", catAxisMajorTickMark: "none", catAxisMinorTickMark: "none", catAxisLabelPos: "low", showLegend: true, legendPos: "b", ...chartText,
    catAxisLabelFontSize: 13, objectName: "rolling correlation chart" });
}

// ================================================================== 2. data and safeguards
pres.addSection({ title: "2. Data and safeguards" });
r = step(2, "100 ETFs to choose from", { label: "KEY IDEA", point: "100 heavily traded US ETFs give us many related funds to pair up", caption: "Daily prices, 2011 to 4 December 2026, downloaded once and never changed" });
{
  const G = [["sector", "Sector (energy, banks)"], ["country", "Country"], ["broad", "Broad market"], ["bond", "Bond"], ["commodity", "Commodity"]];
  r.s.addChart(pres.charts.BAR, [{ name: "Number of ETFs", labels: G.map(g => g[1]), values: G.map(g => Q.groups[g[0]]) }], {
    ...r.box, barDir: "bar", catAxisOrientation: "maxMin", chartColors: [HEX.accent], showValue: true, dataLabelPosition: "outEnd", valAxisHidden: true, valAxisMinVal: 0,
    showLegend: false, ...chartText, catAxisLabelFontSize: 16, dataLabelFontSize: 17, valGridLine: { style: "none" }, barGapWidthPct: 45, objectName: "universe chart" });
}

r = step(2, "Pick, trade, repeat", { label: "KEY IDEA", point: "We pick pairs on one year, trade the next six months, then start again" });
{
  const b = r.box, x0 = b.x + 1.2, unit = 1.7, rh = 0.42; // one unit = six months
  [["Round 1", 0], ["Round 2", 1], ["Round 3", 2]].forEach(([t, k], i) => {
    const y = b.y + 0.1 + i * (rh + 0.14), x = x0 + k * unit;
    r.s.addText(t, { x: b.x, y, w: 1.5, h: rh, fontSize: 16, color: HEX.muted, valign: "middle", isTextBox: true, margin: 0, objectName: `${t} label` });
    r.s.addShape(pres.shapes.RECTANGLE, { x, y, w: 2 * unit, h: rh, fill: { color: HEX.light }, line: { color: "FFFFFF" }, objectName: `${t} pick bar` });
    r.s.addText("Pick pairs: 12 months", { x, y, w: 2 * unit, h: rh, fontSize: 15, color: HEX.ink, align: "center", valign: "middle", isTextBox: true, margin: 0 });
    r.s.addShape(pres.shapes.RECTANGLE, { x: x + 2 * unit, y, w: unit, h: rh, fill: { color: HEX.accent }, line: { color: "FFFFFF" }, objectName: `${t} trade bar` });
    r.s.addText("Trade: 6 months", { x: x + 2 * unit, y, w: unit, h: rh, fontSize: 15, bold: true, color: "FFFFFF", align: "center", valign: "middle", isTextBox: true, margin: 0 });
  });
  r.s.addText("... 30 rounds in total", { x: x0 + 5 * unit + 0.2, y: b.y + 0.1 + 2 * (rh + 0.14), w: 2.1, h: rh, fontSize: 16, color: HEX.muted, valign: "middle", isTextBox: true, margin: 0, objectName: "rounds note" });
  const y = b.y + 2.1, h = 2.05, gap = 0.3, w = (b.w - 2 * gap) / 3;
  [["Training years", "2012 to 2020", "The model learns"], ["Validation years", "2021 to 2023", "We compare and choose"], ["Final test", "2024 to 2026", "Sealed, then run once"]].forEach(([t, d, u], i) => {
    const x = b.x + i * (w + gap), dark = i === 2;
    r.s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: dark ? HEX.accent : HEX.wash }, line: { color: dark ? HEX.accent : HEX.wash }, objectName: `${t} box` });
    r.s.addText([{ text: t, options: { bold: true, fontSize: 20, color: dark ? "FFFFFF" : HEX.accent, breakLine: true } }, { text: d, options: { fontSize: 18, color: dark ? "FFFFFF" : HEX.ink, breakLine: true } },
      { text: u, options: { fontSize: 16, color: dark ? "FFFFFF" : HEX.muted } }], { x: x + 0.2, y, w: w - 0.4, h, align: "center", valign: "middle", isTextBox: true, margin: 0, objectName: t });
  });
}

r = step(2, "How we kept the test fair", { label: "KEY IDEA", point: "The strategy never sees the future", caption: "Seven automatic checks look for these mistakes, and all seven pass" });
rowsTable(r.s, r.box, ["What could go wrong", "What we did"], [
  ["Picking pairs with future prices", "Pick on the past year, trade only after it"],
  ["Trading at a price that's already gone", "Decide at the close, trade at the next day's open"],
  ["Adjusting to the final test", "Keep it sealed, then run it once"],
  ["ETFs that shut down are missing", "Not fixed. Results look better than they should"]], { lw: 5.3, red: [3], name: "safeguards table" });

// ================================================================== 3. grouping
pres.addSection({ title: "3. Grouping similar ETFs" });
r = step(3, "Daily moves, not prices", { point: "Daily moves show which ETFs really move together. Prices can mislead" });
img(r.s, "01_prices_vs_returns", r.box);

r = step(3, "What moves these ETFs", { point: "Five hidden forces explain about 77% of daily moves" });
{
  const [a, b] = split(r.box, 0.66, 0.5);
  r.s.addChart(pres.charts.BAR, [{ name: "Share of daily moves explained", labels: ["Force 1 (the market)", "Force 2", "Force 3", "Force 4", "Force 5"], values: Q.pca }], {
    ...a, barDir: "col", chartColors: [HEX.accent, HEX.tint, HEX.tint, HEX.tint, HEX.tint], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0\"%\"", valAxisHidden: true, valAxisMinVal: 0,
    showLegend: false, showTitle: true, title: "Share of daily moves explained (average of 30 rounds)", ...chartText, catAxisLabelFontSize: 14, valGridLine: { style: "none" }, barGapWidthPct: 45, objectName: "pca chart" });
  bigNumber(r.s, { x: b.x, y: b.y + 0.5, w: b.w, h: 2.9 }, "5 numbers", "describe each ETF, one for each force. We call this its fingerprint.", { size: 36 });
}

r = step(3, "Groups of similar ETFs", { point: "The groups make sense: bonds with bonds, energy with energy, gold with silver" });
{
  const [a, b] = split(r.box, 0.54, 0.45);
  img(r.s, "deck_groups", a);
  table(r.s, [["Group", "Some of its ETFs"], ["Bonds", "AGG, BND, IEF, TLT"], ["Energy stocks", "XLE, XOP, OIH"], ["Gold and silver", "GLD, IAU, SLV"], ["Bank and finance stocks", "XLF, VFH, KBE"], ["No group", "32 ETFs, never paired"]],
    { x: b.x, y: b.y + 0.15, w: b.w, colW: [2.6, b.w - 2.6], size: 16, rowH: 0.62, align: L(2), name: "groups table" });
}

r = step(3, "Why we chose OPTICS", { point: "OPTICS gave the tightest groups and the fewest pairs to test" });
img(r.s, "02_clusterer_comparison", r.box);

// ================================================================== 4. pair selection
pres.addSection({ title: "4. Pair selection" });
r = step(4, "Why we group first", { point: "Grouping first cuts lucky passes from about 240 to about 8", caption: "Our test lets about 1 in 20 unrelated pairs through by luck" });
r.s.addChart(pres.charts.BAR, [{ name: "Lucky passes per round", labels: [`Test every pair (${Q.luck.coint[0].toLocaleString("en-US")} tests)`, `Test inside groups (${Q.luck.ml[0]} tests)`], values: [Math.round(Q.luck.coint[1] / 10) * 10, Math.round(Q.luck.ml[1])] }], {
  ...r.box, barDir: "bar", catAxisOrientation: "maxMin", chartColors: [HEX.grey, HEX.accent], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "\"about \"0", valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: 280,
  showLegend: false, showTitle: true, title: "Pairs that pass by luck in each round", ...chartText, catAxisLabelFontSize: 16, dataLabelFontSize: 20, valGridLine: { style: "none" }, barGapWidthPct: 50, objectName: "lucky passes chart" });

r = step(4, "Four rules to pick a pair", { point: "About 15 pairs pass all four rules in each round" });
{
  const F = Object.fromEntries(DATA.funnel), b = r.box;
  const [a, c] = split(b, 0.36, 0.6);
  const boxes = [[Math.round(F["Every possible pair"]).toLocaleString("en-US"), "possible pairs"], [String(Math.round(F["Same OPTICS cluster"])), "in the same group"], ["about " + Math.round(F["Beta positive = kept"]), "pass all four rules"]];
  const gap = 0.4, h = (a.h - gap * 2) / 3;
  boxes.forEach(([n, t], i) => {
    const y = a.y + i * (h + gap);
    bigNumber(r.s, { x: a.x, y, w: a.w, h }, n, t, { dark: i === 2, size: 32 });
    if (i < 2) r.s.addShape(pres.shapes.DOWN_ARROW, { x: a.x + a.w / 2 - 0.15, y: y + h + 0.06, w: 0.3, h: gap - 0.12, fill: { color: HEX.grey }, line: { color: HEX.grey }, objectName: "arrow" });
  });
  rowsTable(r.s, { x: c.x, y: c.y, w: c.w, h: c.h }, ["Rule", "What it means"], [
    ["1  Cointegration", "The gap keeps coming back to normal"], ["2  Half-life", "It closes at least halfway within 60 days"],
    ["3  Crossings", "It crosses its average 12 times or more"], ["4  Same direction", "Both ETFs move the same way"]], { lw: 2.5, size: 17, rowH: 0.85, name: "screen table" });
}

r = step(4, "Pairs that move in opposite directions", { point: "Without grouping, 1 in 5 pairs moved in opposite directions, so we reject them" });
img(r.s, "02_beta_distribution", r.box);

// ================================================================== 5. trading rules and backtester
pres.addSection({ title: "5. Trading rules and backtester" });
r = step(5, "Trading rules and costs", { label: "KEY IDEA", point: "We fixed every trading rule before we saw any results" });
{
  const [a, b] = split(r.box, 0.5, 0.6);
  rowsTable(r.s, a, ["Rule", "z-score or limit"], [["Enter", "Past 2"], ["Exit", "Back to 0.5"], ["Stop", "Past 3.5"], ["Time limit", "20 trading days"], ["Size", "$1,000 on each side"]], { lw: 2.0, rowH: 0.68, name: "rules table" });
  rowsTable(r.s, b, ["Cost", "What we pay"], [["Fee", "0.05% each time we buy or sell"], ["Borrowing", "1% a year on the short side"], ["Per trade", "About $2.50"], ["Stress test", "Repeat at 2x and 4x costs"]], { lw: 1.9, rowH: 0.68, name: "cost table" });
}

r = step(5, "Two example trades", { point: "If the gap closes, we usually make money. If it keeps growing, we take the loss" });
{
  const { win, loss } = Q.trades;
  imgPair(r.s, r.box, [`The gap closed: IJR / MDY, ${win.when}`, "deck_win", `We made $${Math.round(win.net)} after costs`], [`The gap kept growing: XLE / XOP, ${loss.when}`, "deck_loss", `We lost $${Math.round(-loss.net)} after costs`]);
}

// ================================================================== 6. baseline backtest
pres.addSection({ title: "6. Baseline backtest" });
r = step(6, "Results before machine learning", { point: "Our pairs beat both simpler methods, but nothing beat cash on validation", caption: "Cash is the 0% line. Distance pairs look-alike prices. Cointegration only skips the grouping." });
{
  const cats = ["Our pairs", "Distance", "Cointegration only"], k = ["ml_nofilter", "distance", "coint"];
  r.s.addChart(pres.charts.BAR, YEARS.map((name, i) => ({ name, labels: cats, values: k.map(x => Q.baseline[x][i]) })), {
    ...r.box, barDir: "col", barGrouping: "clustered", chartColors: [HEX.grey, HEX.accent], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: PCT1,
    valAxisHidden: true, valAxisMinVal: -27, valAxisMaxVal: 7, catAxisLabelPos: "low", showLegend: true, legendPos: "t", ...chartText, catAxisLabelFontSize: 16, valGridLine: { style: "none" }, barGapWidthPct: 60, objectName: "baseline chart" });
}

const XK = ["converge", "stop", "timeout", "window_end"], XT = XK.reduce((n, k) => n + X[k][0], 0), xp = k => Math.round(100 * X[k][0] / XT);
r = step(6, "How the trades end", { point: "The gap closes only about 1 in 4 times, and 1 in 3 trades hit the stop", caption: `${XT.toLocaleString("en-US")} signals, 2012 to 2023` });
{
  const rows = [["Gap closed", "converge"], ["Hit the stop", "stop"], ["Ran out of time", "timeout"], ["Six months over", "window_end"]];
  r.s.addChart(pres.charts.BAR, [{ name: "Share of trades", labels: rows.map(x => x[0]), values: rows.map(x => xp(x[1])) }], {
    ...r.box, barDir: "bar", catAxisOrientation: "maxMin", chartColors: [HEX.green, HEX.red, HEX.grey, HEX.light], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0\"%\"", valAxisHidden: true, valAxisMinVal: 0,
    showLegend: false, ...chartText, catAxisLabelFontSize: 17, dataLabelFontSize: 18, valGridLine: { style: "none" }, barGapWidthPct: 45, objectName: "exits chart" });
}

r = step(6, "What happens when costs double", { point: "At double the cost, every strategy loses money" });
img(r.s, "03_cost_stress_train_val", r.box);

// ================================================================== 7. ML trade filter
pres.addSection({ title: "7. ML trade filter" });
r = step(7, "The job for machine learning", { label: "KEY IDEA", point: "Most signals fail, so we ask a model which ones to take" });
{
  const rows = [["The problem", `Only ${xp("converge")}% of signals end with the gap closing. ${xp("stop")}% hit the stop.`], ["The question", "When a signal appears, will the gap close in time?"], ["The plan", "If the model says likely enough, we trade. If not, we skip it."]];
  const gap = 0.25, rh = (r.box.h - 0.2 - gap * 2) / 3, lw = 3.0;
  rows.forEach(([t, d], i) => {
    const y = r.box.y + i * (rh + gap), mid = i === 1;
    r.s.addShape(pres.shapes.RECTANGLE, { x: r.box.x, y, w: lw, h: rh, fill: { color: mid ? HEX.accent : HEX.wash }, line: { color: mid ? HEX.accent : HEX.wash }, objectName: "reason label box" });
    r.s.addText(t, { x: r.box.x + 0.3, y, w: lw - 0.6, h: rh, fontSize: 20, bold: true, color: mid ? "FFFFFF" : HEX.accent, valign: "middle", isTextBox: true, margin: 0, objectName: "reason label" });
    r.s.addShape(pres.shapes.RECTANGLE, { x: r.box.x + lw, y, w: r.box.w - lw, h: rh, fill: { color: "FFFFFF" }, line: { color: mid ? HEX.accent : HEX.rule, width: mid ? 1.25 : 0.75 }, objectName: "reason body box" });
    r.s.addText(d, { x: r.box.x + lw + 0.35, y, w: r.box.w - lw - 0.7, h: rh, fontSize: 20, color: HEX.ink, bold: mid, valign: "middle", isTextBox: true, margin: 0, objectName: "reason text" });
  });
}

r = step(7, "The models we tried", { point: "Only the two XGBoost models made money on the validation years" });
{
  const order = ["logistic_C0.1", "logistic_C1.0", "logistic_C10.0", "xgboost_depth2", "xgboost_depth3"];
  const names = ["Logistic regression 1", "Logistic regression 2", "Logistic regression 3", "XGBoost, smaller trees", "XGBoost, bigger trees"];
  const [a, b] = split(r.box, 0.62, 0.5);
  r.s.addChart(pres.charts.BAR, [{ name: "Return on the validation years", labels: names, values: order.map(k => MO[k][1]) }], {
    ...a, barDir: "bar", catAxisOrientation: "maxMin", chartColors: [HEX.grey, HEX.grey, HEX.grey, HEX.tint, HEX.accent], showValue: true, dataLabelPosition: "outEnd",
    dataLabelFormatCode: PCT2, valAxisHidden: true, valAxisMinVal: -2.4, valAxisMaxVal: 1.5, showLegend: false, showTitle: true, title: "Return on the validation years, 2021 to 2023",
    ...chartText, valGridLine: { style: "none" }, catAxisLabelPos: "low", barGapWidthPct: 50, objectName: "models chart" });
  const cards = [["What each model sees", "10 facts known at that day's close"], ["What it predicts", "Will the gap close in time?"], ["How we chose", "Learn on 2012 to 2020, compare on 2021 to 2023"]];
  const gap = 0.2, h = (b.h - gap * 2) / 3;
  cards.forEach(([t, d], i) => {
    const y = b.y + i * (h + gap);
    r.s.addShape(pres.shapes.RECTANGLE, { x: b.x, y, w: b.w, h, fill: { color: HEX.wash }, line: { color: HEX.wash }, objectName: `model card ${i + 1}` });
    r.s.addText([{ text: t, options: { bold: true, fontSize: 17, color: HEX.accent, breakLine: true } }, { text: d, options: { fontSize: 17, color: HEX.ink } }], { x: b.x + 0.25, y, w: b.w - 0.5, h, valign: "middle", isTextBox: true, margin: 0, objectName: `model card ${i + 1} text` });
  });
}

r = step(7, "Avoiding a lucky pick", { label: "KEY IDEA", point: "We required at least 20 trades, so a lucky few couldn't win", caption: "Sharpe ratio: return compared with risk. Higher is better." });
{
  const [a, b] = split(r.box, 0.5, 0.5);
  [[a, "The best score", "4 trades", "Sharpe ratio 0.62", "Rejected: too few trades", false], [b, "Our choice", "27 trades", "Sharpe ratio 0.21", "Chosen: passes the 20-trade rule", true]].forEach(([bx, t, n, sc, v, ok]) => {
    r.s.addShape(pres.shapes.RECTANGLE, { ...bx, fill: { color: ok ? HEX.wash : "F5F5F5" }, line: { color: ok ? HEX.accent : HEX.rule, width: 1.25 }, objectName: `${t} card` });
    r.s.addText([{ text: t, options: { fontSize: 18, bold: true, color: HEX.muted, breakLine: true } }, { text: n, options: { fontSize: 54, bold: true, color: ok ? HEX.accent : HEX.darkGrey, breakLine: true } },
      { text: sc, options: { fontSize: 20, color: HEX.ink, breakLine: true } }, { text: v, options: { fontSize: 20, bold: true, color: ok ? HEX.accent : HEX.red } }],
      { x: bx.x + 0.3, y: bx.y, w: bx.w - 0.6, h: bx.h, align: "center", valign: "middle", paraSpaceAfter: 6, isTextBox: true, margin: 0, objectName: `${t} text` });
  });
}

r = step(7, "Did the filter help?", { point: "The filter helped by trading less. It didn't pick better trades", caption: `Final test: ${E.test.nofilter[1]} trades without the filter, ${E.test.ml[1]} with it` });
{
  const cats = ["Validation years 2021-23", "Final test 2024-26"];
  r.s.addChart(pres.charts.BAR, [
    { name: "No filter", labels: cats, values: [E.val.nofilter[0], E.test.nofilter[0]] },
    { name: "Random picks, same number of trades", labels: cats, values: [E.val.random[0], E.test.random[0]] },
    { name: "Our ML filter", labels: cats, values: [E.val.ml[0], E.test.ml[0]] },
  ], { ...r.box, barDir: "col", barGrouping: "clustered", chartColors: [HEX.light, HEX.darkGrey, HEX.accent], barGapWidthPct: 70,
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: PCT1, valAxisHidden: true, valAxisMinVal: -9, valAxisMaxVal: 2, valGridLine: { style: "none" },
    catAxisLabelPos: "low", showLegend: true, legendPos: "t", ...chartText, valGridLine: { style: "none" }, catAxisLabelFontSize: 16, objectName: "filter chart" });
}

r = step(7, "Skill or luck?", { point: "On new data, the model was no better than a coin flip" });
{
  const [a, b] = split(r.box, 0.66, 0.5);
  r.s.addChart(pres.charts.BAR, [{ name: "AUC", labels: ["Training years", "Validation years", "Final test", "Coin flip"], values: [Q.auc.train, Q.auc.val, Q.auc.test, 0.5] }], {
    ...a, barDir: "col", chartColors: [HEX.tint, HEX.tint, HEX.accent, HEX.light], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: 1,
    showLegend: false, showTitle: true, title: "How well it tells good trades from bad ones (AUC, 1 = perfect)", ...chartText, catAxisLabelFontSize: 16, dataLabelFontSize: 18, valGridLine: { style: "none" }, barGapWidthPct: 50, objectName: "auc chart" });
  bigNumber(r.s, { x: b.x, y: b.y + 0.5, w: b.w, h: 2.9 }, `${Q.random_beat_test}%`, "of 200 random filters beat our model on the final test");
}

r = step(7, "What the model looked at", { point: "The model relied most on how many days had passed in the six months", caption: "This shows what the model used. It doesn't show that it was right." });
{
  const F = [["days_since_window_start", "Days since the six months started"], ["spread_std", "Usual size of the gap"], ["corr_60d", "How closely the two funds move"], ["half_life", "How fast the gap closes"], ["spy_return_20d", "The market's recent return"]];
  r.s.addChart(pres.charts.BAR, [{ name: "Influence on the prediction", labels: F.map(f => f[1]), values: F.map(f => Q.shap[f[0]]) }], {
    ...r.box, barDir: "bar", catAxisOrientation: "maxMin", chartColors: [HEX.accent, HEX.tint, HEX.tint, HEX.tint, HEX.tint], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", valAxisHidden: true, valAxisMinVal: 0,
    showLegend: false, showTitle: true, title: "Influence on the prediction, top 5 of 10 (SHAP, final test)", ...chartText, catAxisLabelFontSize: 16, valGridLine: { style: "none" }, barGapWidthPct: 45, objectName: "shap chart" });
}

// ================================================================== 8. final test
pres.addSection({ title: "8. Final test" });
r = step(8, "The final test", { point: "Our filter lost 1.68%. The only winner lost 14% once costs doubled", caption: "2024 to 4 December 2026, sealed until the end and run once. Cash is the 0% line." });
{
  const k = ["coint", "ml_filtered", "distance", "ml_nofilter"], cats = ["Cointegration only", "Our ML filter", "Distance", "Our pairs, no filter"];
  r.s.addChart(pres.charts.BAR, [{ name: "Normal costs", labels: cats, values: k.map(x => T[x][0]) }, { name: "Double costs", labels: cats, values: k.map(x => T[x][1]) }], {
    ...r.box, barDir: "col", barGrouping: "clustered", chartColors: [HEX.accent, HEX.tint], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: PCT2, valAxisHidden: true, valAxisMinVal: -17, valAxisMaxVal: 4,
    catAxisLabelPos: "low", showLegend: true, legendPos: "t", ...chartText, catAxisLabelFontSize: 16, valGridLine: { style: "none" }, barGapWidthPct: 60, objectName: "final test chart" });
}

r = step(8, "The final test over time", { point: "Our filter lost slowly, and no strategy made money in all three years" });
imgPair(r.s, r.box, ["Return over time, and falls from the peak", "05_test_equity_drawdown", "Our filter's worst fall was about 3%"], ["Return in each year", "05_test_by_year", "Cointegration only: up in 2024 and 2025, down in 2026"]);

r = step(8, "Could it be luck?", { point: "No strategy made a profit we can tell apart from luck" });
{
  const rows = [["Needed to believe it", 2], ["Our pairs, no filter", Q.best_t.ml_nofilter], ["Our ML filter", Q.best_t.ml_filtered], ["Cointegration only", Q.best_t.coint], ["Distance", Q.best_t.distance]];
  r.s.addChart(pres.charts.BAR, [{ name: "Best t-stat", labels: rows.map(x => x[0]), values: rows.map(x => x[1]) }], {
    ...r.box, barDir: "bar", catAxisOrientation: "maxMin", chartColors: [HEX.light, HEX.tint, HEX.accent, HEX.darkGrey, HEX.darkGrey], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", valAxisHidden: true, valAxisMinVal: -4, valAxisMaxVal: 2.6,
    catAxisLabelPos: "low", showLegend: false, showTitle: true, title: "Best score in any period (t-stat)", ...chartText, catAxisLabelFontSize: 16, valGridLine: { style: "none" }, barGapWidthPct: 45, objectName: "t-stat chart" });
}

// ================================================================== 9. diagnose and optimise
pres.addSection({ title: "9. Diagnose and optimise" });
r = step(9, "Where the money goes", { point: "We earn $2 to $5 a trade before costs, and costs take about $2.50" });
{
  const [a, b] = split(r.box, 0.5, 0.45);
  const ia = panel(r.s, a, "Our average trade");
  r.s.addChart(pres.charts.BAR, [{ name: "Earned before costs", labels: YEARS, values: [D.ml_train[0], D.ml_val[0]] }, { name: "Paid in costs", labels: YEARS, values: [-D.ml_train[1], -D.ml_val[1]] }], {
    ...ia, barDir: "col", barGrouping: "clustered", chartColors: [HEX.accent, HEX.red], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "\"$\"0.00", valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: 6,
    showLegend: true, legendPos: "t", ...chartText, catAxisLabelFontSize: 14, valGridLine: { style: "none" }, barGapWidthPct: 60, objectName: "average trade chart" });
  const ib = panel(r.s, b, "Total result by how the trade ended");
  r.s.addChart(pres.charts.BAR, [{ name: "Total after costs", labels: ["Gap closed", "Hit the stop", "All other trades"], values: [X.converge[1], X.stop[1], X.timeout[1] + X.window_end[1]] }], {
    ...ib, barDir: "col", chartColors: [HEX.green, HEX.red, HEX.grey], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "\"+$\"#,##0;\"-$\"#,##0", valAxisHidden: true, valAxisMinVal: -8000, valAxisMaxVal: 8000,
    showLegend: false, ...chartText, catAxisLabelPos: "low", valGridLine: { style: "none" }, barGapWidthPct: 55, objectName: "exits total chart" });
}

r = step(9, "Only big gaps pay", { point: "Small gaps lose money. Gaps over 10 times the fee make money", caption: "Gap: what we'd make if it closed fully, compared with the $2 trading fee" });
{
  const B = Q.gap_bands, cats = ["Small: under 5 times the fee", "Middle: 5 to 10 times", "Big: over 10 times"];
  r.s.addChart(pres.charts.BAR, YEARS.map((name, i) => ({ name, labels: cats, values: ["small", "middle", "big"].map(k => B[k][i]) })), {
    ...r.box, barDir: "col", barGrouping: "clustered", chartColors: [HEX.grey, HEX.accent], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "\"+$\"0.00;\"-$\"0.00", valAxisHidden: true, valAxisMinVal: -4.5, valAxisMaxVal: 7,
    showTitle: true, title: "Average result per trade, after costs", catAxisLabelPos: "low", showLegend: true, legendPos: "t", ...chartText, catAxisLabelFontSize: 16, valGridLine: { style: "none" }, barGapWidthPct: 60, objectName: "gap size chart" });
}

r = step(9, "Changing the trading rules", { point: "No setting did well on both the training years and the validation years" });
imgPair(r.s, r.box, ["When to enter and when to stop", "06_grid_entry_stop", "Green on the training years turns yellow or red on validation"], ["When to exit and how long to wait", "A1_grid_exit_timeout", "The training winners don't last on validation"]);

r = step(9, "We tried 87 ideas", { point: "Ideas that look great on the training years mostly fade on new years", caption: `${Q.ideas_shown} of the 87 ideas, one dot each` });
img(r.s, "deck_ideas", r.box);

r = step(9, "What helped and what hurt", { point: "Trading only big gaps cut the loss. Two textbook upgrades made it worse", caption: "We picked big gaps on the training years only. A few ideas scored higher here, but on few trades or only at normal costs." });
{
  const keys = ["frozen", "gap10", "beta", "kalman"], names = ["Our original rules", "Only big gaps", "Beta weighting", "Kalman filter"];
  r.s.addChart(pres.charts.BAR, [{ name: "Normal costs", labels: names, values: keys.map(k => V[k][2]) }, { name: "Double costs", labels: names, values: keys.map(k => V[k][3]) }], {
    ...r.box, barDir: "col", barGrouping: "clustered", chartColors: [HEX.accent, HEX.tint], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: PCT1, valAxisHidden: true, valAxisMinVal: -19, valAxisMaxVal: 1,
    showTitle: true, title: "Return on the validation years", catAxisLabelPos: "low", showLegend: true, legendPos: "t", ...chartText, catAxisLabelFontSize: 16, valGridLine: { style: "none" }, barGapWidthPct: 60, objectName: "variants chart" });
}

r = step(9, "Big gaps only, in every period", { point: "Trading only big gaps did better every time, but still lost money after 2020", caption: "We had already seen 2024 to 2026 once, so the last result isn't a clean test" });
{
  const cats = [...YEARS, "2024-26, second look"];
  r.s.addChart(pres.charts.BAR, [{ name: "Our original rules", labels: cats, values: [V.frozen[0], V.frozen[2], Math.round(T.ml_nofilter[0] * 10) / 10] }, { name: "Only big gaps", labels: cats, values: [V.gap10[0], V.gap10[2], DATA.second[0]] }], {
    ...r.box, barDir: "col", barGrouping: "clustered", chartColors: [HEX.grey, HEX.accent], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: PCT1, valAxisHidden: true, valAxisMinVal: -10, valAxisMaxVal: 13,
    catAxisLabelPos: "low", showLegend: true, legendPos: "t", ...chartText, catAxisLabelFontSize: 16, valGridLine: { style: "none" }, barGapWidthPct: 60, objectName: "research summary chart" });
}

// ================================================================== 10. demo
pres.addSection({ title: "10. Live demo" });
r = step(10, "Live demo");
r.s.addText("pairs-trading-proj.vercel.app", { x: M, y: 1.45, w: W - 2 * M, h: 0.7, fontSize: 28, bold: true, color: HEX.accent, isTextBox: true, margin: 0, objectName: "app link" });
rowsTable(r.s, { x: M, y: 2.45, w: W - 2 * M, h: 4.3 }, ["Page", "What you'll see"], [
  ["1  Overview", "Our main results"], ["2  Universe", "The groups of ETFs"], ["3  Pair explorer", "One pair and its trades"],
  ["4  Backtest", "Every strategy, at normal and double costs"], ["5  Pair lab", "Live: test any two ETFs, through our own API"]], { lw: 3.4, size: 20, rowH: 0.74, name: "demo table" });

// ================================================================== 11. learnings and next steps
pres.addSection({ title: "11. Learnings and next steps" });
const textBox = { x: M, y: 1.65, w: W - 2 * M, h: 5.1 };
r = step(11, "What we learned");
rowsTable(r.s, textBox, ["Lesson", "What showed us"], [
  ["Costs decide small profits", "We earn $2 to $5 a trade and pay about $2.50"],
  ["A good result can be luck", "The model's score fell from 0.88 to 0.51 on new data"],
  ["Compare with random picks", `${Q.random_beat_test}% of random filters beat our model`],
  ["Set the rules first", "Our 20-trade rule rejected a winner with 4 trades"],
  ["Fancier isn't always better", "The Kalman filter lost 8.5%. Our simple rules lost 1%"]], { lw: 4.6, name: "learnings table" });

r = step(11, "Problems we ran into");
rowsTable(r.s, textBox, ["Problem", "What we did"], [
  ["Some pairs moved in opposite directions", "Added a rule to reject them"],
  ["Distance paired near-identical funds", "Kept the textbook version, to be fair"],
  ["Three people, different AI tools", "Shared one dataset and one settings file"],
  ["Tempting to adjust after seeing results", "Rules first, one final test"],
  ["Our free server falls asleep", "Wake it early, keep a backup video"]], { lw: 6.0, name: "obstacles table" });

r = step(11, "Limitations");
rowsTable(r.s, textBox, ["Limit", "What it means"], [
  ["ETFs that shut down are missing", "Results look better than they should"],
  ["Equal dollars on each side", "Some market risk is left"],
  ["Only 31 trades in the final test", "The result is uncertain"],
  ["Simple costs", "Real costs would be higher"],
  ["Prices stop on 4 December 2026", "The site shows history, not today's signals"]], { lw: 5.4, name: "limitations table" });

r = step(11, "Business use and next steps");
{
  const [a, b] = split(textBox, 0.46, 0.5);
  const ia = panel(r.s, a, "Business use"), ib = panel(r.s, b, "Next steps for the strategy");
  const list = (bx, rows, lw, name) => {
    const h = bx.h / 4;
    const border = [{ type: "none" }, { type: "none" }, { type: "solid", pt: 0.5, color: HEX.rule }, { type: "none" }];
    r.s.addTable(rows.map(([k, v]) => [{ text: k, options: { bold: true, color: HEX.accent, fontSize: 17, valign: "middle", border } }, { text: v, options: { color: HEX.ink, fontSize: 17, valign: "middle", border } }]),
      { x: bx.x, y: bx.y, w: bx.w, colW: [lw, bx.w - lw], rowH: rows.map(() => Math.min(h, 1.0)), objectName: name });
  };
  list(ia, [["Who", "Student funds, research teams, finance courses"], ["What", "A tool that finds pairs and tests them honestly"], ["Price", "Free basic version, paid live data and alerts"]], 1.1, "business table");
  list(ib, [["1", "Trade only big gaps, and teach the model to predict profit after costs"], ["2", "Test that on new data, from 2027"], ["3", "Add more varied ETFs"], ["4", "Add live prices, and trade with pretend money first"]], 0.5, "next steps table");
}

// Closing slide, as Lincoln laid it out (13 Dec): "Thank You", then the links in two columns.
s = pres.addSlide({ masterName: "PLAIN", sectionTitle: "11. Learnings and next steps" });
SLIDE_NO++;
s.addText("Thank You", { x: M, y: 1.04, w: 10.8, h: 2.3, fontSize: 44, bold: true, fontFace: "Cambria", color: HEX.ink, valign: "bottom", isTextBox: true, margin: 0, objectName: "closing title" });
const LINKS = [["Live app:", "pairs-trading-proj.vercel.app"], ["Engine and API docs:", "pairslab-engine.onrender.com/docs"], ["Repo:", "github.com/ETF-Pair-Arbitrage-ML/PairsTradingProj"]];
s.addText(LINKS.map(([k], i) => ({ text: k, options: { bold: true, breakLine: i < LINKS.length - 1 } })),
  { x: M, y: 3.69, w: 3.0, h: 1.0, fontSize: 18, color: HEX.ink, valign: "top", isTextBox: true, margin: 0, objectName: "link labels" });
s.addText(LINKS.map(([, v], i) => ({ text: v, options: { breakLine: i < LINKS.length - 1 } })),
  { x: M + 3.0, y: 3.69, w: 7.8, h: 1.0, fontSize: 18, color: HEX.ink, valign: "top", isTextBox: true, margin: 0, objectName: "links" });
s.addText("Every chart rebuilds with python -m scripts.presentation_figures", { x: M, y: 4.98, w: 10.8, h: 0.35, fontSize: 18, color: HEX.muted, valign: "top", isTextBox: true, margin: 0, objectName: "rebuild note" });
notes(s);
if (SCRIPT.slides.length !== SLIDE_NO) throw new Error("speaker_script.json has a different number of slides than the deck");

pres.writeFile({ fileName: OUT }).then(async () => {
  const theme = process.env.APPLY_THEME_JS;
  if (theme) {
    const { applyTheme } = require(theme);
    await applyTheme(OUT, THEME);
  }
  // Drop the empty folder entries pptxgenjs writes into the zip: some cloud viewers (OneDrive, SharePoint) refuse files that have them.
  const JSZip = require("jszip");
  const zip = await JSZip.loadAsync(fs.readFileSync(OUT));
  Object.keys(zip.files).filter(k => zip.files[k].dir).forEach(k => zip.remove(k));
  fs.writeFileSync(OUT, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log(`Wrote ${OUT} (${SLIDE_NO} slides)`);
});
