"""Every chart for the Phase VIII learning guide and slide deck.

Run from the repo root:  python -m scripts.presentation_figures
Writes the learning guide's charts to docs/figures/guide/, the simplified slide-only charts to docs/figures/deck/,
and the numbers for the native PowerPoint charts to docs/slides/deck_data.json. It only READS saved files (data/processed, results/, research/out, models/).
It never downloads data, never fits a trading model, and never reruns a backtest or the final test.
The one calculation it repeats is Phase II's PCA + OPTICS on a single formation window (W01) to draw the map,
using the same analyst1 functions and settings, so the map matches results/pairs/clusters.csv.
"""
from __future__ import annotations

import json
import logging

import matplotlib

matplotlib.use("Agg")
logging.getLogger("matplotlib.font_manager").setLevel(logging.ERROR)  # Calibri is only a fallback name
import matplotlib.dates as mdates
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from matplotlib.patches import FancyBboxPatch, Patch
from sklearn.metrics import roc_auc_score, roc_curve

from analyst1 import clustering
from common.config import REPO_ROOT, load_config
from common.data import load_close, load_universe, load_windows
from common.spread import SpreadFit, pair_zscore

OUT = REPO_ROOT / "docs" / "figures" / "guide"
DECK = REPO_ROOT / "docs" / "figures" / "deck"
RES = REPO_ROOT / "results"
RESEARCH = REPO_ROOT / "research" / "out"

# One colour per strategy, used in every chart: our strategy in the accent blue, our unfiltered pairs
# in a light tint of it, every baseline in grey.
COL = {
    "ml_filtered": "#1d4e89",  # our final strategy: the accent
    "ml_nofilter": "#9db4cf",  # same pairs, no filter: light blue
    "coint": "#7a7a7a",  # cointegration-only: dark grey
    "distance": "#c4c4c4",  # distance: light grey
    "cash": "#333333",  # cash: near black
    "random": "#a8a8a8",  # random filters: mid grey
}
NAME = {
    "ml_filtered": "ML filter (PCA+OPTICS pairs)",
    "ml_nofilter": "PCA+OPTICS pairs, no filter",
    "coint": "Cointegration only",
    "distance": "Distance (textbook)",
    "cash": "Cash",
}
SPLIT_COL = {"train": "#c4c4c4", "val": "#7f7f7f", "test": "#1d4e89"}
SPLIT_NAME = {"train": "Train 2012-20", "val": "Validation 2021-23", "test": "Test 2024-26"}
GOOD, BAD = "#2e7d5b", "#b03a2e"

# Deck charts are drawn at the exact size they occupy on the slide (13.33 x 7.5 in), so 10 pt here is 10 pt on
# screen and every chart reads at the same scale as the native PowerPoint charts. Carlito is metric-compatible
# with Calibri, the deck's body font.
plt.rcParams.update(
    {
        "figure.dpi": 100,
        "savefig.dpi": 220,
        "font.family": ["Carlito", "Calibri", "DejaVu Sans"],
        "font.size": 10.5,
        "axes.labelsize": 10.5,
        "xtick.labelsize": 10,
        "ytick.labelsize": 10,
        "legend.fontsize": 9.5,
        "axes.titlesize": 12,
        "axes.titlepad": 8,
        "axes.titleweight": "bold",
        "axes.titlelocation": "left",
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "grid.alpha": 0.25,
        "legend.frameon": False,
    }
)


def save(fig, name: str, source: str) -> None:
    fig.text(0.01, 0.005, f"Source: {source}", fontsize=7.5, color="#888888", ha="left", va="bottom")
    # a figure-level legend sits along the bottom, above the source line
    fig.tight_layout(rect=(0, 0.13 if fig.legends else 0.03, 1, 1))
    fig.savefig(OUT / f"{name}.png", bbox_inches="tight")
    plt.close(fig)
    print(f"  {name}.png")


def headroom(ax, top=1.15, bottom=None):
    """Leave room above (and below) the tallest bar so value labels never touch titles or legends."""
    lo, hi = ax.get_ylim()
    ax.set_ylim(lo * (bottom or 1), hi * top)


LABEL_BOX = dict(boxstyle="square,pad=0.15", fc="white", ec="none", alpha=0.85)  # keeps text legible where it crosses a line


def money(v: float) -> str:
    return f"{'-' if v < 0 else '+'}${abs(v):,.2f}"


def place_labels(ax, xs, ys, texts, colours, fontsize=7.5, bold=None):
    """Put each label next to its point, trying 8 directions and keeping the first spot that overlaps no earlier label
    (and no other point), so dense scatter plots stay readable without an extra package."""
    fig = ax.figure
    fig.canvas.draw()
    r = fig.canvas.get_renderer()
    pts = ax.transData.transform(np.column_stack([xs, ys]))
    placed = []
    base = [(4, 3, "left", "bottom"), (4, -3, "left", "top"), (-4, 3, "right", "bottom"), (-4, -3, "right", "top"),
            (0, 6, "center", "bottom"), (0, -6, "center", "top"), (7, 0, "left", "center"), (-7, 0, "right", "center")]
    offsets = base + [(dx * 2.5, dy * 2.5, ha, va) for dx, dy, ha, va in base]
    frame = ax.get_window_extent(r)
    for i, (x, y, t, c) in enumerate(zip(xs, ys, texts, colours)):
        best = None
        for dx, dy, ha, va in offsets:
            a = ax.annotate(t, (x, y), xytext=(dx, dy), textcoords="offset points", ha=ha, va=va, fontsize=fontsize, color=c,
                            fontweight="bold" if bold is None or bold[i] else "normal")
            bb = a.get_window_extent(r).expanded(1.04, 1.1)
            hits = (sum(bb.overlaps(p) for p in placed) * 10 + sum(bb.contains(px, py) for j, (px, py) in enumerate(pts) if j != i)
                    + 50 * (bb.x0 < frame.x0 or bb.x1 > frame.x1 or bb.y0 < frame.y0 or bb.y1 > frame.y1) + 0.5 * (abs(dx) > 7))
            if best is None or hits < best[0]:
                if best is not None:
                    best[1].remove()
                best = (hits, a, bb)
            else:
                a.remove()
            if hits == 0:
                break
        placed.append(best[2])


def pct(ax, axis="y"):
    fmt = matplotlib.ticker.PercentFormatter(1.0, decimals=0)
    (ax.yaxis if axis == "y" else ax.xaxis).set_major_formatter(fmt)


# ---------------------------------------------------------------- overview


def pipeline() -> None:
    steps = [
        ("I. Data", "100 US ETFs, 2011-2026\nfrozen once, 30 windows"),
        ("II. Pairs", "PCA fingerprints\nOPTICS clusters\n4-rule cointegration screen"),
        ("III. Backtester", "z-score rules, $1,000 legs\nfees + borrow\nnext-day-open fills"),
        ("IV. ML filter", "label: converges?\nlogistic / XGBoost\nthreshold on validation"),
        ("V. Final test", "frozen, run once\n2024 to Dec 2026\nvs baselines + random"),
        ("Research", "diagnose the loss\n87 variants on train/val\ndeflated Sharpe"),
    ]
    fig, ax = plt.subplots(figsize=(13, 2.9))
    ax.set_axis_off()
    w, gap = 1.0, 0.28
    for i, (title, body) in enumerate(steps):
        x = i * (w + gap)
        colour = "#b03a2e" if title.startswith("V.") else ("#7f7f7f" if title == "Research" else "#1d4e89")
        ax.add_patch(FancyBboxPatch((x, 0), w, 1, boxstyle="round,pad=0.02,rounding_size=0.06", fc="white", ec=colour, lw=2))
        ax.text(x + w / 2, 0.8, title, ha="center", va="center", fontsize=11, fontweight="bold", color=colour)
        ax.text(x + w / 2, 0.38, body, ha="center", va="center", fontsize=8.5, color="#333333")
        if i < len(steps) - 1:
            ax.annotate("", xy=(x + w + gap - 0.03, 0.5), xytext=(x + w + 0.03, 0.5), arrowprops=dict(arrowstyle="->", lw=1.5, color="#555555"))
    ax.text(0, -0.22, "Phases VI-VII: the Streamlit app, leakage review (7 automatic checks) and t-stats sit on top of these saved results.",
            fontsize=9, color="#555555")
    ax.set_xlim(-0.05, len(steps) * (w + gap) - gap + 0.05)
    ax.set_ylim(-0.3, 1.05)
    ax.set_title("The pipeline: every phase reads the saved output of the one before it", loc="left")
    save(fig, "00_pipeline", "project design (START_HERE.md)")


def headline() -> None:
    s = pd.read_csv(RES / "phase5" / "strategy_summary.csv")
    s = s[s.cost_mult == 1.0].set_index("strategy")
    rnd = json.loads((RES / "phase5" / "random_filter_summary.json").read_text())
    rows = [
        ("coint", s.loc["coint", "total_return"]),
        ("cash", 0.0),
        ("random", rnd["mean_return"]),
        ("ml_filtered", s.loc["ml_filtered", "total_return"]),
        ("distance", s.loc["distance", "total_return"]),
        ("ml_nofilter", s.loc["ml_nofilter", "total_return"]),
    ]
    labels = {**NAME, "random": "200 random filters (average)"}
    fig, ax = plt.subplots(figsize=(9, 4))
    y = np.arange(len(rows))[::-1]
    for yi, (k, v) in zip(y, rows):
        ax.barh(yi, v, color=COL[k], height=0.6)
        ax.text(v + (0.002 if v >= 0 else -0.002), yi, f"{v:+.2%}", va="center", ha="left" if v >= 0 else "right", fontsize=9)
    ax.set_yticks(y, [labels[k] for k, _ in rows])
    ax.axvline(0, color="#333333", lw=1)
    pct(ax, "x")
    ax.set_xlim(-0.095, 0.035)
    ax.grid(axis="y", visible=False)
    ax.set_title("Final test, 2024 to 4 Dec 2026, 1x costs: nothing beats cash robustly")
    ax.set_xlabel("Total return on the $10,000 account")
    save(fig, "00_headline_final_test", "results/phase5/strategy_summary.csv, random_filter_summary.json")


# ---------------------------------------------------------------- phase I


def universe_and_windows() -> None:
    uni = load_universe()
    cov = pd.read_csv(RES / "data_quality" / "window_coverage.csv")
    fig, (a, b) = plt.subplots(1, 2, figsize=(11.8, 3.6), gridspec_kw={"width_ratios": [1, 1.7]})
    counts = uni.group.value_counts()
    bars = a.bar(counts.index, counts.values, color="#1d4e89")
    a.bar_label(bars, padding=3)
    headroom(a)
    a.set_title("100 ETFs in five groups")
    a.set_ylabel("Number of ETFs")
    a.grid(axis="x", visible=False)
    colours = [SPLIT_COL[s] for s in cov.split]
    b.bar(cov.window_id, cov.n_etfs_in, color=colours)
    b.set_ylim(90, 100.5)
    b.set_title("ETFs used per window")
    b.set_ylabel("ETFs with a full formation year")
    b.tick_params(axis="x", rotation=90, labelsize=8.5)
    b.grid(axis="x", visible=False)
    b.legend(handles=[Patch(color=SPLIT_COL[s], label=SPLIT_NAME[s]) for s in ["train", "val", "test"]], loc="lower right",
             bbox_to_anchor=(1, 1.0), ncol=3, borderaxespad=0.2, handlelength=1.2, columnspacing=1.0)
    save(fig, "01_universe", "data/processed/universe.csv, results/data_quality/window_coverage.csv")


def windows_timeline() -> None:
    w = load_windows()
    fig, ax = plt.subplots(figsize=(7.5, 4.4))
    for i, r in w.iterrows():
        y = len(w) - i
        ax.barh(y, (r.formation_end - r.formation_start).days, left=r.formation_start, color="#d9d9d9", height=0.7)
        ax.barh(y, (r.trading_end - r.trading_start).days, left=r.trading_start, color=SPLIT_COL[r.split], height=0.7)
    ax.set_yticks([len(w) - i for i in range(len(w))][::2], w.window_id[::2], fontsize=8.5)
    ax.tick_params(axis="y", length=0)
    ax.xaxis.set_major_locator(mdates.YearLocator())
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%Y"))
    handles = [Patch(color="#d9d9d9", label="12-month formation (fit the pair)")]
    handles += [Patch(color=SPLIT_COL[s], label=f"6-month trading: {SPLIT_NAME[s]}") for s in ["train", "val", "test"]]
    ax.legend(handles=handles, loc="lower left", fontsize=9)
    ax.grid(axis="y", visible=False)
    ax.tick_params(axis="x", labelsize=9)
    ax.set_title("30 windows: fit on 12 months, trade the next 6, roll forward 6")
    save(fig, "01_windows", "data/processed/windows.csv")


def price_vs_returns() -> None:
    close = load_close()
    p = close[["XLE", "XOP"]].loc["2011-01-03":"2012-06-29"]
    fig, (a, b) = plt.subplots(1, 2, figsize=(11.8, 3.6))
    (p / p.iloc[0] * 100).plot(ax=a, color=["#1d4e89", "#8c8c8c"])
    a.set_title("Prices wander (XLE vs XOP, rebased to 100)")
    a.set_xlabel("")
    r = p.pct_change().dropna()
    b.scatter(r.XLE, r.XOP, s=8, alpha=0.6, color="#1d4e89")
    b.set_title(f"Daily returns move together (correlation {r.corr().iloc[0, 1]:.2f})")
    b.set_xlabel("XLE daily return")
    b.set_ylabel("XOP daily return")
    pct(b)
    pct(b, "x")
    save(fig, "01_prices_vs_returns", "data/processed/close.parquet (W01 formation + trading)")


# ---------------------------------------------------------------- phase II


def pca_variance() -> None:
    cc = pd.read_csv(RES / "pairs" / "cluster_comparison.csv")
    cc = cc[cc.clusterer == "optics"]
    w = load_windows().set_index("window_id")
    close = load_close()
    r0 = w.loc["W01"]
    ret = clustering.formation_returns(close.loc[r0.formation_start:r0.formation_end])
    from sklearn.decomposition import PCA
    from sklearn.preprocessing import StandardScaler

    ev = PCA(n_components=10).fit(StandardScaler().fit_transform(ret.to_numpy())).explained_variance_ratio_
    fig, (a, b) = plt.subplots(1, 2, figsize=(11.8, 4.2))
    a.bar(range(1, 11), ev, color=["#1d4e89"] * 5 + ["#c9d6e6"] * 5)
    a.plot(range(1, 11), np.cumsum(ev), color="#333333", marker="o", ms=3, label="cumulative")
    a.set_xticks(range(1, 11))
    a.set_xlabel("Principal component")
    a.set_title("W01: the first 5 'themes' explain most daily movement")
    a.legend()
    pct(a)
    b.bar(cc.window_id, cc.pca_variance_explained, color=[SPLIT_COL[s] for s in cc.split])
    b.axhline(cc.pca_variance_explained.mean(), color="#333333", ls="--", lw=1)
    b.text(len(cc) - 0.5, 0.885, f"dashed line: average {cc.pca_variance_explained.mean():.0%}", fontsize=9.5, ha="right", va="top", color="#333333")
    b.set_ylim(0.5, 0.9)
    b.tick_params(axis="x", rotation=90, labelsize=8.5)
    b.set_title("Variance explained by 5 components, every window")
    pct(b)
    b.grid(axis="x", visible=False)
    save(fig, "02_pca_variance", "results/pairs/cluster_comparison.csv; W01 recomputed from close.parquet")


def cluster_map() -> None:
    w = load_windows().set_index("window_id").loc["W01"]
    close = load_close()
    uni = load_universe().set_index("ticker")
    ret = clustering.formation_returns(close.loc[w.formation_start:w.formation_end])
    fp, _ = clustering.pca_fingerprints(ret)
    saved = pd.read_csv(RES / "pairs" / "clusters.csv").query("window_id == 'W01' and clusterer == 'optics'").set_index("ticker").cluster_id
    lab = saved.reindex(fp.index)
    fig, (ax, zx) = plt.subplots(1, 2, figsize=(11.8, 4.6), gridspec_kw={"width_ratios": [1, 1.25]})
    noise = lab == -1
    cmap = plt.get_cmap("tab10")
    clusters = sorted(lab[~noise].unique())
    colour = {c: cmap(i % 10) for i, c in enumerate(clusters)}
    zoom = fp.PC1 > 0.15
    for a, sel in [(ax, fp.index == fp.index), (zx, zoom.values)]:
        a.scatter(fp.PC1[noise & sel], fp.PC2[noise & sel], s=25, color="#d0d0d0", label="no group (not paired)")
        for c in clusters:
            m = (lab == c) & sel
            a.scatter(fp.PC1[m], fp.PC2[m], s=50, color=colour[c], edgecolor="white", lw=0.5)
    for c in clusters:
        m = lab == c
        if (m & ~zoom).any():
            mm = m & ~zoom
            ax.annotate(", ".join(fp.index[mm]), (fp.PC1[mm].mean(), fp.PC2[mm].max()), fontsize=8.5, color=colour[c],
                        xytext=(0, 8), textcoords="offset points", ha="center", fontweight="bold")
    zt = list(fp.index[zoom])
    zt.sort(key=lambda t: lab[t] == -1)  # grouped ETFs get the first pick of label spots
    # ETFs that sit on top of each other (e.g. three S&P 500 trackers) share one label
    groups: list[list[str]] = []
    for t in zt:
        for g in groups:
            if lab[g[0]] == lab[t] and abs(fp.PC1[g[0]] - fp.PC1[t]) < 0.012 and abs(fp.PC2[g[0]] - fp.PC2[t]) < 0.025:
                g.append(t)
                break
        else:
            groups.append([t])
    zx.set_xlim(fp.PC1[zoom].min() - 0.02, fp.PC1[zoom].max() + 0.05)
    place_labels(zx, [fp.PC1[g].mean() for g in groups], [fp.PC2[g].mean() for g in groups], ["/".join(g) for g in groups],
                 ["#9a9a9a" if lab[g[0]] == -1 else colour[lab[g[0]]] for g in groups], fontsize=7.5, bold=[lab[g[0]] != -1 for g in groups])
    x0, x1 = fp.PC1[zoom].min() - 0.03, fp.PC1[zoom].max() + 0.06
    y0, y1 = fp.PC2[zoom].min() - 0.05, fp.PC2[zoom].max() + 0.05
    ax.add_patch(plt.Rectangle((x0, y0), x1 - x0, y1 - y0, fill=False, ls="--", ec="#777777"))
    ax.text(x0, y1 + 0.05, "zoomed on the right", fontsize=8.5, color="#777777")
    ax.set_xlim(left=min(ax.get_xlim()[0], fp.PC1.min() - 0.45))
    ax.set_xlabel("PC1 loading (standardised)")
    ax.set_ylabel("PC2 loading (standardised)")
    ax.set_title(f"W01 (2011): OPTICS finds {len(clusters)} groups; grey ETFs fit none")
    ax.legend(loc="lower left", fontsize=9)
    zx.set_title("Zoom: the stock ETFs, where groups sit close together")
    zx.set_xlabel("PC1 loading (standardised)")
    zx.text(0.01, 0.01, "Clusters use all 5 components; this 2-D view squashes 3 of them, so neighbours here can be in different groups.",
            transform=zx.transAxes, fontsize=8, color="#555555")
    save(fig, "02_cluster_map_W01", "close.parquet W01 formation; labels from results/pairs/clusters.csv")


def clusterer_comparison() -> None:
    cc = pd.read_csv(RES / "pairs" / "cluster_comparison.csv")
    m = cc.groupby("clusterer")[["n_candidate_pairs", "silhouette", "n_pairs_passing_screen", "pass_rate"]].mean()
    m = m.loc[["optics", "dbscan", "kmeans"]]
    names = ["OPTICS (main)", "DBSCAN", "k-means (k=10)"]
    cols = ["#1d4e89", "#9e9e9e", "#c6c6c6"]
    fig, axes = plt.subplots(1, 3, figsize=(11.8, 4.0))
    for ax, col, title, fmt in zip(
        axes,
        ["n_candidate_pairs", "silhouette", "pass_rate"],
        ["Candidate pairs per window\n(fewer tests = fewer flukes)", "Silhouette\n(higher = tighter groups)", "Share of candidates\npassing the screen"],
        ["{:.0f}", "{:.2f}", "{:.1%}"],
    ):
        bars = ax.bar(names, m[col], color=cols, width=0.6)
        ax.bar_label(bars, labels=[fmt.format(v) for v in m[col]], padding=3, fontsize=10.5)
        ax.set_title(title, fontsize=11.5)
        ax.grid(axis="x", visible=False)
        ax.tick_params(axis="x", labelsize=10)
        headroom(ax, 1.18)
    pct(axes[2])
    save(fig, "02_clusterer_comparison", "results/pairs/cluster_comparison.csv (average of 30 windows)")


def funnel_stages() -> list[tuple[str, float]]:
    """Average pairs per window left after each step of pair selection."""
    c = pd.read_csv(RES / "pairs" / "candidates_all.csv.gz")
    ts = pd.read_csv(RES / "pairs" / "tests_summary.csv")
    nwin = ts.window_id.nunique()
    all_pairs = ts[ts.method == "coint"].n_candidates.sum() / nwin
    ml = c[c.method == "ml"].copy()
    reason = ml.reject_reason.fillna("")
    p_ok = ~reason.str.contains("coint p")
    hl_ok = p_ok & ~reason.str.contains("half-life")
    cr_ok = hl_ok & ~reason.str.contains("crossings")
    beta_ok = cr_ok & ~reason.str.contains("beta")
    stages = [
        ("Every possible pair", all_pairs),
        ("Same OPTICS cluster", len(ml) / nwin),
        ("Cointegrated (p < 0.05)", p_ok.sum() / nwin),
        ("Half-life 1 to 60 days", hl_ok.sum() / nwin),
        ("At least 12 mean crossings", cr_ok.sum() / nwin),
        ("Beta positive = kept", beta_ok.sum() / nwin),
    ]
    return stages


def selection_funnel() -> None:
    stages = funnel_stages()
    all_pairs = stages[0][1]
    fig, ax = plt.subplots(figsize=(10, 4))
    y = np.arange(len(stages))[::-1]
    vals = [v for _, v in stages]
    ax.barh(y, vals, color=["#c6c6c6"] + ["#1d4e89"] * 5, height=0.65)
    ax.set_xscale("log")
    for yi, v in zip(y, vals):
        ax.text(v * 1.08, yi, f"{v:,.0f}", va="center", fontsize=9)
    ax.set_yticks(y, [s for s, _ in stages])
    ax.set_xlabel("Pairs per window (average of 30 windows, log scale)")
    ax.grid(axis="y", visible=False)
    ax.set_title(f"Pair selection funnel: about {all_pairs:,.0f} possible pairs become {vals[-1]:.0f} per window")
    save(fig, "02_selection_funnel", "results/pairs/candidates_all.csv.gz, tests_summary.csv")


def beta_distribution() -> None:
    c = pd.read_csv(RES / "pairs" / "candidates_all.csv.gz")
    reason = c.reject_reason.fillna("")
    passed_other = ~reason.str.contains("coint p|half-life|crossings")
    fig, ax = plt.subplots(figsize=(11.8, 4.3))
    bins = np.linspace(-1.5, 2.5, 61)
    for m, label in [("coint", "Cointegration only"), ("ml", "PCA+OPTICS clusters")]:
        b = c[(c.method == m) & passed_other].beta
        neg = (b <= 0).mean()
        ax.hist(b, bins=bins, density=True, alpha=0.6, color=COL[m if m == "coint" else "ml_filtered"], label=f"{label}: {neg:.0%} negative")
    ax.axvline(0, color=BAD, lw=1.5)
    ax.text(-0.04, ax.get_ylim()[1] * 0.9, "beta <= 0 now rejected", color=BAD, fontsize=10.5, ha="right")
    ax.set_xlabel("Hedge ratio (beta) of pairs that passed the other three rules")
    ax.set_ylabel("Density")
    ax.set_title("Testing every pair lets through 'pairs' that move in opposite directions")
    ax.legend()
    save(fig, "02_beta_distribution", "results/pairs/candidates_all.csv.gz")


def example_pair() -> None:
    cfg = load_config()
    sig = cfg["signals"]
    close = load_close()
    w = load_windows().set_index("window_id").loc["W01"]
    row = pd.read_csv(RES / "pairs" / "selected_pairs.csv").query("window_id == 'W01' and method == 'ml' and etf1 == 'XLE' and etf2 == 'XOP'").iloc[0]
    fit = SpreadFit(alpha=row.alpha, beta=row.beta, spread_mean=row.spread_mean, spread_std=row.spread_std, n_obs=252)
    p = close[["XLE", "XOP"]].loc[w.formation_start:w.trading_end]
    z = pair_zscore(p.XLE, p.XOP, fit)
    tr = pd.read_parquet(RES / "baselines" / "ml_nofilter_train_1x" / "trades.parquet")
    tr = tr[(tr.window_id == "W01") & (tr.etf1 == "XLE") & (tr.etf2 == "XOP")]
    fig, (a, b) = plt.subplots(2, 1, figsize=(6.9, 3.85), sharex=True, gridspec_kw={"height_ratios": [1, 1.25]})
    (p / p.iloc[0] * 100).plot(ax=a, color=["#1d4e89", "#8c8c8c"], lw=1.2)
    a.set_title(f"W01: beta {row.beta:.2f}, half-life {row.half_life:.1f} days, p = {row.coint_pvalue:.3f}, {row.n_crossings} crossings", fontsize=10.5)
    a.set_ylabel("Rebased to 100", fontsize=9.5)
    a.legend(loc="lower left", fontsize=9, ncol=2)
    for ax in (a, b):
        ax.axvspan(w.formation_start, w.formation_end, color="#eeeeee", zorder=0)
    b.text(w.formation_start, -4.65, " formation year: fit the pair", va="center", fontsize=9, color="#555555")
    b.text(w.trading_start, -4.65, " trading half: rules fixed", va="center", fontsize=9, color="#555555")
    b.plot(z.index, z, color="#333333", lw=0.9)
    for lvl, col, lab in [(sig["entry_z"], "#1d4e89", "entry"), (sig["exit_z"], GOOD, "exit"), (sig["stop_z"], BAD, "stop")]:
        for s in (1, -1):
            b.axhline(s * lvl, color=col, ls="--", lw=1)
        b.text(1.005, lvl, f"{lab} {lvl:g}", color=col, va="center", fontsize=9, transform=b.get_yaxis_transform())
    for _, t in tr.iterrows():
        b.scatter(t.entry_date, z.get(t.signal_date, np.nan), marker="^", color="#1d4e89", s=50, zorder=3)
        b.scatter(t.exit_date, t.exit_z, marker="o", color={"converge": GOOD, "stop": BAD}.get(t.exit_reason, "#999999"), s=40, zorder=3)
    b.set_ylabel("Spread z-score", fontsize=9.5)
    b.set_ylim(-5.2, 5)
    b.set_xlabel("")
    b.set_title(f"Spread z-score: {len(tr)} trades (triangle = entry, dot = exit)", fontsize=10.5)
    save(fig, "02_example_pair_XLE_XOP", "close.parquet, results/pairs/selected_pairs.csv, results/baselines/ml_nofilter_train_1x")


# ---------------------------------------------------------------- phase III


def annotated_trade() -> None:
    cfg = load_config()
    sig = cfg["signals"]
    close = load_close()
    pairs = pd.read_csv(RES / "pairs" / "selected_pairs.csv")
    tr = pd.read_parquet(RES / "baselines" / "ml_nofilter_train_1x" / "trades.parquet")
    conv = tr[(tr.exit_reason == "converge") & (tr.holding_days.between(5, 12))].sort_values("net_pnl", ascending=False)
    t = conv.iloc[len(conv) // 3]  # a typical, not the best, converging trade
    row = pairs.query("window_id == @t.window_id and method == 'ml' and etf1 == @t.etf1 and etf2 == @t.etf2").iloc[0]
    fit = SpreadFit(alpha=row.alpha, beta=row.beta, spread_mean=row.spread_mean, spread_std=row.spread_std, n_obs=252)
    lo = t.signal_date - pd.Timedelta(days=25)
    hi = t.exit_date + pd.Timedelta(days=15)
    p = close[[t.etf1, t.etf2]].loc[lo:hi]
    z = pair_zscore(p[t.etf1], p[t.etf2], fit)
    fig, ax = plt.subplots(figsize=(5.7, 3.2))
    ax.plot(z.index, z, color="#333333", lw=1.4)
    for lvl, col, lab in [(sig["entry_z"], "#1d4e89", "entry 2"), (sig["exit_z"], GOOD, "exit 0.5"), (sig["stop_z"], BAD, "stop 3.5")]:
        for s in (1, -1):
            ax.axhline(s * lvl, color=col, ls="--", lw=1)
        ax.text(1.01, lvl, lab, color=col, fontsize=9, va="center", transform=ax.get_yaxis_transform())
    zs = z.loc[t.signal_date]
    ax.annotate(f"Signal at close, z = {zs:.2f}", (t.signal_date, zs), xytext=(-12, 30), textcoords="offset points", ha="right",
                arrowprops=dict(arrowstyle="->", color="#555555"), fontsize=9, bbox=LABEL_BOX)
    ax.annotate(f"Enter next open: {'short' if t.direction < 0 else 'buy'} {t.etf1},\n{'buy' if t.direction < 0 else 'short'} {t.etf2}, $1,000 each side",
                (t.entry_date, z.loc[t.entry_date]), xytext=(18, 22), textcoords="offset points", arrowprops=dict(arrowstyle="->", color="#555555"), fontsize=9, bbox=LABEL_BOX)
    ax.annotate(f"Gap closed after {t.holding_days} days:\nexit next open, net \\${t.net_pnl:.2f}",
                (t.exit_date, t.exit_z), xytext=(-10, -48), textcoords="offset points", ha="center", arrowprops=dict(arrowstyle="->", color="#555555"), fontsize=9, bbox=LABEL_BOX)
    ax.axvspan(t.entry_date, t.exit_date, color="#1d4e89", alpha=0.07)
    ax.set_ylim(-4.2, 4.2)
    ax.set_ylabel("Spread z-score")
    ax.xaxis.set_major_locator(mdates.WeekdayLocator(byweekday=0, interval=2))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%d %b"))
    ax.set_title(f"{t.etf1} / {t.etf2}, window {t.window_id}, {t.signal_date:%B %Y}", fontsize=11)
    save(fig, "03_annotated_trade", "results/baselines/ml_nofilter_train_1x/trades.parquet, selected_pairs.csv")


def broken_pair(etf1: str = "EWH", etf2: str = "MCHI", window: str = "W14") -> None:
    """A pair that broke: its z-score through the trading half, every trade marked by how it ended.
    Same pair and window as Syahid's Phase VI figure (analyst1/make_figures.py), redrawn at slide size."""
    cfg = load_config()
    sig = cfg["signals"]
    close = load_close()
    w = load_windows().set_index("window_id").loc[window]
    row = pd.read_csv(RES / "pairs" / "selected_pairs.csv").query("window_id == @window and method == 'ml' and etf1 == @etf1 and etf2 == @etf2").iloc[0]
    fit = SpreadFit(alpha=row.alpha, beta=row.beta, spread_mean=row.spread_mean, spread_std=row.spread_std, n_obs=252)
    p = close[[etf1, etf2]].loc[w.trading_start:w.trading_end].dropna()
    z = pair_zscore(p[etf1], p[etf2], fit)
    tr = pd.read_parquet(RES / "baselines" / "ml_nofilter_train_1x" / "trades.parquet")
    tr = tr[(tr.window_id == window) & (tr.etf1 == etf1) & (tr.etf2 == etf2)].sort_values("entry_date")
    fig, ax = plt.subplots(figsize=(5.7, 3.2))
    ax.plot(z.index, z, color="#333333", lw=1.2)
    for lvl, col, lab in [(sig["entry_z"], "#1d4e89", "entry 2"), (sig["exit_z"], GOOD, "exit 0.5"), (sig["stop_z"], BAD, "stop 3.5")]:
        for s_ in (1, -1):
            ax.axhline(s_ * lvl, color=col, ls="--", lw=1)
        ax.text(1.01, lvl, lab, color=col, fontsize=9, va="center", transform=ax.get_yaxis_transform())
    ecol = {"converge": GOOD, "stop": BAD, "timeout": "#7f7f7f", "window_end": "#7f7f7f"}
    for _, t in tr.iterrows():
        ax.scatter(t.signal_date, t.signal_z, marker="^", color="#1d4e89", s=40, zorder=3)
        ax.scatter(t.exit_signal_date, t.exit_z, marker="o", color=ecol.get(t.exit_reason, "#7f7f7f"), s=40, zorder=3)
    handles = [plt.Line2D([], [], marker="^", ls="", color="#1d4e89", label="entry")]
    for reason in ["converge", "stop", "timeout"]:
        k = tr[tr.exit_reason == reason]
        if len(k):
            handles.append(plt.Line2D([], [], marker="o", ls="", color=ecol[reason], label=f"{reason}: {len(k)}, net {money(k.net_pnl.sum())}".replace("$", "\\$")))
    ax.legend(handles=handles, loc="lower left", fontsize=8.5, frameon=True, framealpha=0.95, edgecolor="#dddddd")
    top = max(sig["stop_z"] + 0.7, float(z.abs().max()) + 0.4)
    ax.set_ylim(-top, top)
    ax.set_ylabel("Spread z-score")
    ax.xaxis.set_major_locator(mdates.MonthLocator(interval=2))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%b %Y"))
    ax.set_title(f"{etf1} / {etf2}, window {window}, trading half ({w.trading_start:%b %Y} to {w.trading_end:%b %Y})", fontsize=11)
    save(fig, "A9_phase6_example_pair", "close.parquet, results/pairs/selected_pairs.csv, results/baselines/ml_nofilter_train_1x")


def baseline_equity() -> None:
    # Before any ML: the three pair-picking methods and cash. The ML filter's validation curve belongs to step 7.
    fig, axes = plt.subplots(1, 2, figsize=(7.5, 3.7), sharey=True, gridspec_kw={"width_ratios": [3, 1.4]})
    col = dict(COL, ml_nofilter=COL["ml_filtered"])  # here our unfiltered pairs are "our strategy", so they take the accent
    for ax, split in zip(axes, ["train", "val"]):
        for s in ["cash", "distance", "coint", "ml_nofilter"]:
            e = pd.read_parquet(RES / "baselines" / f"{s}_{split}_1x" / "equity.parquet").equity
            ax.plot(e.index, e / 1e4 - 1, color=col[s], lw=2 if s == "ml_nofilter" else 1.1, label=NAME[s] if split == "train" else None)
        ax.set_title(SPLIT_NAME[split], fontsize=11)
        ax.xaxis.set_major_locator(mdates.YearLocator(2 if split == "train" else 1))
        ax.xaxis.set_major_formatter(mdates.DateFormatter("%Y"))
        pct(ax)
    axes[0].set_ylabel("Cumulative return, 1x costs")
    fig.legend(loc="lower center", ncol=4, bbox_to_anchor=(0.5, 0.04), handlelength=1.5, columnspacing=1.2)
    save(fig, "03_equity_train_val", "results/baselines/*_1x/equity.parquet, results/phase4/validation_equity.parquet")


def exit_mix() -> None:
    s = pd.read_csv(RES / "baselines" / "summary.csv")
    s = s[(s.cost_mult == 1) & (s.strategy != "cash")]
    fig, axes = plt.subplots(2, 1, figsize=(5.75, 4.3), sharex=True)
    cols = {"exits_converge": GOOD, "exits_timeout": "#bdbdbd", "exits_stop": BAD, "exits_window_end": "#7f7f7f"}
    short = {"ml_nofilter": "PCA+OPTICS pairs", "coint": "Cointegration only", "distance": "Distance"}
    for ax, split in zip(axes, ["train", "val"]):
        d = s[s.split == split].set_index("strategy").loc[["distance", "coint", "ml_nofilter"]]
        share = d[list(cols)].div(d[list(cols)].sum(axis=1), axis=0)
        left = np.zeros(len(share))
        for c, colr in cols.items():
            ax.barh([short[k] for k in share.index], share[c], left=left, color=colr, height=0.7,
                    label=c.replace("exits_", "").replace("_", " ") if split == "train" else None)
            for i, v in enumerate(share[c]):
                if v >= 0.08:
                    ax.text(left[i] + v / 2, i, f"{v:.0%}", ha="center", va="center", fontsize=9.5, color="#333333" if c == "exits_timeout" else "white")
            left += share[c].values
        ax.set_title(f"Baseline trades, {SPLIT_NAME[split]}", fontsize=11)
        ax.set_xlim(0, 1)
        pct(ax, "x")
        ax.grid(visible=False)
        ax.tick_params(axis="y", length=0)
    fig.legend(loc="lower center", ncol=4, bbox_to_anchor=(0.5, 0.04), handlelength=1.2, columnspacing=1.0)
    save(fig, "03_exit_reasons", "results/baselines/summary.csv")


def cost_stress_trainval() -> None:
    s = pd.read_csv(RES / "baselines" / "summary.csv")
    s = s[s.strategy != "cash"]
    fig, axes = plt.subplots(1, 2, figsize=(11.8, 4.3), sharey=True)
    for ax, split in zip(axes, ["train", "val"]):
        d = s[s.split == split].pivot(index="strategy", columns="cost_mult", values="total_return").loc[["ml_nofilter", "coint", "distance"]]
        x = np.arange(3)
        for j, cm in enumerate([1, 2, 4]):
            vals = d[cm].clip(lower=-1.0)
            bars = ax.bar(x + (j - 1) * 0.27, vals, width=0.25, color=[COL[k] for k in d.index], alpha=[1, 0.65, 0.35][j])
            ax.bar_label(bars, labels=["wiped out" if v <= -1 else f"{v:+.0%}" for v in d[cm]], fontsize=9.5, padding=3)
        ax.set_xticks(x, [NAME[k] for k in d.index], fontsize=10.5)
        ax.tick_params(axis="x", length=0, pad=6)
        ax.axhline(0, color="#333333", lw=1)
        ax.set_title(f"{SPLIT_NAME[split]}: return at 1x, 2x and 4x costs (bars left to right)", fontsize=11.5)
        ax.set_ylim(-1.15, 0.12)
        pct(ax)
        ax.grid(axis="x", visible=False)
    save(fig, "03_cost_stress_train_val", "results/baselines/summary.csv (bars left to right: 1x, 2x, 4x)")


# ---------------------------------------------------------------- phase IV


def label_balance() -> None:
    o = pd.read_parquet(RES / "opportunities.parquet")
    t = pd.read_parquet(RES / "phase5" / "opportunities.parquet")
    o = pd.concat([o, t])
    o = o[o.method == "ml"]
    d = o.groupby("split").exit_reason.value_counts(normalize=True).unstack().reindex(["train", "val", "test"])
    n = o.groupby("split").size().reindex(["train", "val", "test"])
    fig, ax = plt.subplots(figsize=(5.75, 4.3))
    cols = {"converge": GOOD, "timeout": "#bdbdbd", "stop": BAD, "window_end": "#7f7f7f"}
    left = np.zeros(3)
    d, n = d.iloc[::-1], n.iloc[::-1]
    labels = [f"{SPLIT_NAME[s].split(' ')[0]} {SPLIT_NAME[s].split(' ')[-1]}\n{n[s]:,} signals" for s in d.index]
    for c, colr in cols.items():
        if c not in d:
            continue
        ax.barh(labels, d[c], left=left, color=colr, height=0.6, label=("1 = " if c == "converge" else "0 = ") + c.replace("_", " "))
        for i, v in enumerate(d[c]):
            if v >= 0.08:
                ax.text(left[i] + v / 2, i, f"{v:.0%}", ha="center", va="center", color="#333333" if c == "timeout" else "white", fontsize=9.5)
        left += d[c].fillna(0).values
    ax.set_xlim(0, 1)
    pct(ax, "x")
    ax.grid(visible=False)
    ax.tick_params(axis="y", length=0)
    fig.legend(loc="lower center", ncol=4, bbox_to_anchor=(0.5, 0.04), handlelength=1.2, columnspacing=1.0)
    ax.set_title("The label the model learns, PCA+OPTICS signals", fontsize=11)
    save(fig, "04_label_balance", "results/opportunities.parquet, results/phase5/opportunities.parquet (ML pairs, before slot limits)")


def threshold_sweep() -> None:
    t = pd.read_csv(RES / "phase4" / "threshold_sweep.csv")
    fig, (a, b) = plt.subplots(1, 2, figsize=(11.8, 4.3))
    cmap = {"logistic_C0.1": "#d9d9d9", "logistic_C1.0": "#bdbdbd", "logistic_C10.0": "#9e9e9e", "xgboost_depth2": "#9db4cf", "xgboost_depth3": "#1d4e89"}
    for m, g in t.groupby("model"):
        lab = m.replace("logistic_C", "Logistic, C = ").replace("xgboost_depth", "XGBoost, depth ")
        a.plot(g.threshold, g.sharpe, marker="o", ms=4, color=cmap.get(m, "#999999"), lw=2 if m == "xgboost_depth3" else 1.2)
        b.plot(g.threshold, g.trade_count, marker="o", ms=4, color=cmap.get(m, "#999999"), lw=2 if m == "xgboost_depth3" else 1.2, label=lab)
    chosen = t[(t.model == "xgboost_depth3") & (t.threshold.round(2) == 0.30)].iloc[0]
    a.scatter([0.30], [chosen.sharpe], s=200, facecolor="none", edgecolor="#1d4e89", lw=2, zorder=5)
    a.annotate(f"Chosen: XGBoost depth 3 at 0.30\nSharpe {chosen.sharpe:.2f}, {int(chosen.trade_count)} trades", (0.30, chosen.sharpe),
               xytext=(0.47, 0.42), textcoords="data", va="center", arrowprops=dict(arrowstyle="->", color="#1d4e89"), fontsize=10, color="#1d4e89")
    four = t[(t.model == "xgboost_depth2") & (t.threshold.round(2) == 0.40)]
    if not four.empty:
        a.annotate(f"Highest Sharpe, but only {int(four.trade_count.iloc[0])} trades: rejected", (0.40, four.sharpe.iloc[0]),
                   xytext=(0.47, 0.66), textcoords="data", va="center", fontsize=10, color=BAD, arrowprops=dict(arrowstyle="->", color=BAD))
    a.set_ylim(-0.75, 0.8)
    a.set_title("Validation Sharpe after costs")
    a.set_xlabel("Probability threshold")
    a.axhline(0, color="#333333", lw=1)
    b.axhline(20, color=BAD, ls="--")
    b.text(0.8, 21.5, "20-trade minimum, set before results", color=BAD, fontsize=10, ha="right", va="bottom")
    b.set_title("Validation trades taken")
    b.set_xlabel("Probability threshold")
    b.legend(fontsize=9.5, loc="upper right", bbox_to_anchor=(1, 0.9))
    save(fig, "04_threshold_sweep", "results/phase4/threshold_sweep.csv")


def roc_curves() -> None:
    o = pd.read_parquet(RES / "opportunities.parquet")
    pv = pd.read_parquet(RES / "predictions.parquet").merge(o[["opp_id", "split", "label"]], on="opp_id")
    ot = pd.read_parquet(RES / "phase5" / "opportunities.parquet")
    pt = pd.read_parquet(RES / "phase5" / "predictions.parquet").merge(ot[["opp_id", "split", "label"]], on="opp_id")
    fig, ax = plt.subplots(figsize=(4.2, 4.3))
    for d, split in [(pv[pv.split == "train"], "train"), (pv[pv.split == "val"], "val"), (pt, "test")]:
        fpr, tpr, _ = roc_curve(d.label, d.prob)
        ax.plot(fpr, tpr, color=SPLIT_COL[split], lw=2, label=f"{SPLIT_NAME[split]}: AUC {roc_auc_score(d.label, d.prob):.2f}")
    ax.plot([0, 1], [0, 1], color="#999999", ls="--", label="coin flip: AUC 0.50")
    ax.set_xlabel("False positive rate")
    ax.set_ylabel("True positive rate")
    ax.set_title("ROC curves by period")
    ax.set_aspect("equal")
    ax.legend(loc="lower right", fontsize=9)
    save(fig, "04_roc_curves", "results/predictions.parquet, results/phase5/predictions.parquet + labels")


def shap_bars() -> None:
    v = pd.read_csv(RES / "phase4" / "shap_importance.csv").set_index("feature").mean_absolute_shap
    t = pd.read_csv(RES / "phase5" / "shap_importance.csv").set_index("feature").mean_absolute_shap
    order = t.sort_values().index
    fig, ax = plt.subplots(figsize=(5.75, 4.3))
    y = np.arange(len(order))
    ax.barh(y + 0.2, v.reindex(order), 0.38, color="#bdbdbd", label="Validation 2021-23")
    ax.barh(y - 0.2, t.reindex(order), 0.38, color="#1d4e89", label="Test 2024-26")
    ax.set_yticks(y, order)
    ax.tick_params(axis="y", length=0)
    ax.set_title("Average influence on the prediction")
    ax.set_xlabel("Mean |SHAP value| (log-odds)")
    ax.grid(axis="y", visible=False)
    ax.legend(loc="lower right")
    save(fig, "04_shap_importance", "results/phase4/shap_importance.csv, results/phase5/shap_importance.csv")


def shap_distribution() -> None:
    """Every test signal's SHAP values (beeswarm). Recomputed read-only from the frozen model on the same sample
    analyst2/phase5.py used (seed 42), and checked against the saved importance so it is the same picture."""
    import joblib
    import shap

    model = joblib.load(REPO_ROOT / "models" / "trade_filter.joblib")
    features = json.loads((REPO_ROOT / "models" / "features.json").read_text())["features"]
    sample_max = int(json.loads((REPO_ROOT / "analyst2" / "model_config.json").read_text())["shap_sample_max"])
    o = pd.read_parquet(RES / "phase5" / "opportunities.parquet")
    o = o[o.method == "ml"]
    sample = o.sample(n=min(sample_max, len(o)), random_state=42)
    x = model[:-1].transform(sample[features].astype(float))
    values = shap.TreeExplainer(model[-1])(x).values
    saved = pd.read_csv(RES / "phase5" / "shap_importance.csv").set_index("feature").mean_absolute_shap.reindex(features)
    assert np.allclose(np.abs(values).mean(axis=0), saved.values, atol=1e-6), "SHAP sample does not match the saved Phase V importance"
    order = np.argsort(np.abs(values).mean(axis=0))[::-1]
    fig, ax = plt.subplots(figsize=(5.75, 4.3))
    for rank, j in enumerate(order):
        jitter = np.random.default_rng(42 + int(j)).normal(0, 0.1, len(values))
        col = x[:, j]
        lo, hi = np.nanpercentile(col, [5, 95])
        sc = ax.scatter(values[:, j], rank + jitter, s=9, alpha=0.7, c=np.clip((col - lo) / (hi - lo + 1e-12), 0, 1), cmap="coolwarm", lw=0)
    ax.set_yticks(range(len(features)), [features[j] for j in order])
    ax.tick_params(axis="y", length=0)
    ax.invert_yaxis()
    ax.axvline(0, color="#333333", lw=0.8)
    ax.grid(axis="y", visible=False)
    ax.set_xlabel("SHAP value (log-odds): right pushes towards 'trade'")
    ax.set_title(f"Every test signal ({len(values)})")
    cb = fig.colorbar(sc, ax=ax, fraction=0.04, pad=0.02, ticks=[0, 1])
    cb.ax.set_yticklabels(["low", "high"])
    cb.set_label("Feature value", fontsize=9.5)
    cb.outline.set_visible(False)
    save(fig, "A3_shap_distribution_test", "models/trade_filter.joblib on results/phase5/opportunities.parquet (same sample as analyst2/phase5.py)")


def random_filters() -> None:
    fig, axes = plt.subplots(1, 2, figsize=(7.2, 4.3), sharey=False)
    for ax, ph, split, model_ret in [
        (axes[0], "phase4", "val", json.loads((RES / "phase4" / "random_filter_summary.json").read_text())["model_validation_return"]),
        (axes[1], "phase5", "test", pd.read_csv(RES / "phase5" / "strategy_summary.csv").query("strategy == 'ml_filtered' and cost_mult == 1").total_return.iloc[0]),
    ]:
        r = pd.read_csv(RES / ph / "random_filter_runs.csv").total_return
        ax.hist(r, bins=20, color=COL["random"], alpha=0.8)
        ax.axvline(model_ret, color=COL["ml_filtered"], lw=2.5)
        ax.axvline(r.mean(), color="#333333", ls="--", lw=1)
        beat = (r > model_ret).mean()
        ax.set_ylim(0, ax.get_ylim()[1] * 1.3)
        top = ax.get_ylim()[1]
        # the two labels sit on separate lines at the top, each beside its own line, so they never collide
        ax.text(model_ret, top * 0.97, f" model {model_ret:+.2%}" if model_ret >= r.mean() else f"model {model_ret:+.2%} ", color=COL["ml_filtered"],
                fontsize=10, fontweight="bold", ha="left" if model_ret >= r.mean() else "right", va="top")
        ax.text(r.mean(), top * 0.87, f"random avg {r.mean():+.2%} " if model_ret >= r.mean() else f" random avg {r.mean():+.2%}", color="#333333",
                fontsize=9.5, ha="right" if model_ret >= r.mean() else "left", va="top")
        ax.set_title(f"{SPLIT_NAME[split]}\n{beat:.0%} of 200 random filters beat it", fontsize=11)
        ax.set_xlabel("Total return, same trade count")
        ax.xaxis.set_major_locator(matplotlib.ticker.MultipleLocator(0.02))
        pct(ax, "x")
        ax.grid(axis="x", visible=False)
    axes[0].set_ylabel("Random runs")
    save(fig, "04_random_filters", "results/phase4/random_filter_runs.csv, results/phase5/random_filter_runs.csv")


# ---------------------------------------------------------------- phase V


def _test_equity(strategy: str, cm: int = 1) -> pd.Series:
    return pd.read_parquet(RES / "phase5" / f"{strategy}_{cm}x" / "equity.parquet").equity


def test_equity_and_drawdown() -> None:
    fig, (a, b) = plt.subplots(2, 1, figsize=(5.7, 3.3), sharex=True, gridspec_kw={"height_ratios": [1.5, 1]})
    for s in ["cash", "distance", "ml_nofilter", "coint", "ml_filtered"]:
        e = _test_equity(s)
        r = e / 1e4 - 1
        lw = 2.2 if s == "ml_filtered" else 1.1
        short = {"ml_filtered": "ML filter", "ml_nofilter": "Our pairs, no filter", "coint": "Coint only", "distance": "Distance", "cash": "Cash"}[s]
        a.plot(r.index, r, color=COL[s], lw=lw, label=f"{short} {r.iloc[-1]:+.1%}")
        dd = e / e.cummax() - 1
        b.plot(dd.index, dd, color=COL[s], lw=lw)
    a.set_title("Cumulative return, 1x costs", fontsize=10.5, pad=4)
    h, l = a.get_legend_handles_labels()
    a.legend(h[::-1], l[::-1], fontsize=8.5, loc="upper left", bbox_to_anchor=(1.01, 1.02), handlelength=1.2, borderaxespad=0)
    pct(a)
    b.set_title("Drawdown from previous peak", fontsize=10.5, pad=4)
    b.xaxis.set_major_locator(mdates.YearLocator())
    b.xaxis.set_major_formatter(mdates.DateFormatter("%Y"))
    pct(b)
    save(fig, "05_test_equity_drawdown", "results/phase5/*_1x/equity.parquet")


def test_cost_stress() -> None:
    s = pd.read_csv(RES / "phase5" / "strategy_summary.csv")
    s = s[s.strategy != "cash"].pivot(index="strategy", columns="cost_mult", values="total_return")
    order = ["ml_filtered", "coint", "ml_nofilter", "distance"]
    s = s.loc[order]
    fig, ax = plt.subplots(figsize=(11, 4))
    x = np.arange(len(order))
    for j, cm in enumerate([1.0, 2.0, 4.0]):
        bars = ax.bar(x + (j - 1) * 0.26, s[cm], width=0.26, color=[COL[k] for k in order], alpha=[1, 0.65, 0.35][j])
        ax.bar_label(bars, labels=[f"{v:+.1%}" for v in s[cm]], fontsize=7.5, padding=2)
    ax.set_xticks(x, [NAME[k] for k in order])
    ax.axhline(0, color="#333333", lw=1)
    pct(ax)
    ax.grid(axis="x", visible=False)
    ax.set_title("Final test at 1x, 2x and 4x costs: cointegration's +1.5% becomes -14% at 2x")
    save(fig, "05_test_cost_stress", "results/phase5/strategy_summary.csv (bars left to right: 1x, 2x, 4x)")


def t_stats() -> None:
    t = pd.read_csv(RES / "stats" / "t_stats.csv")
    t = t[(t.cost_mult == 1) & (t.strategy != "cash")].dropna(subset=["t_newey_west"])
    order = ["ml_filtered", "ml_nofilter", "coint", "distance"]
    fig, ax = plt.subplots(figsize=(8.2, 4.3))
    for i, s in enumerate(order):
        for j, split in enumerate(["train", "val", "test"]):
            r = t[(t.strategy == s) & (t.split == split)]
            if r.empty:
                continue
            v = r.t_newey_west.iloc[0]
            yy = i + (j - 1) * 0.22
            ax.scatter(v, yy, color=SPLIT_COL[split], s=45, zorder=3, label=SPLIT_NAME[split] if i == 1 else None)
            ax.text(v + 0.3, yy, f"{v:.2f}", va="center", ha="left", fontsize=9.5, bbox=LABEL_BOX, zorder=4)
    ax.axvspan(-1.96, 1.96, color="#eeeeee", zorder=0)
    ax.axvline(0, color="#333333", lw=1)
    ax.text(0, 3.5, "grey band: |t| < 1.96, not different from zero at 5%", fontsize=9.5, color="#555555", ha="center", va="center")
    ax.set_yticks(range(len(order)), [NAME[s] for s in order])
    ax.tick_params(axis="y", length=0)
    ax.set_xlim(-14, 4.5)
    ax.set_xlabel("Newey-West t-stat of the mean daily return, 1x costs")
    ax.legend(loc="upper left", fontsize=9.5)
    ax.set_ylim(3.8, -0.6)
    save(fig, "05_t_stats", "results/stats/t_stats.csv (1x costs)")


def test_by_year() -> None:
    rows = []
    for s in ["ml_filtered", "ml_nofilter", "coint", "distance"]:
        d = pd.read_csv(RES / "phase5" / f"{s}_by_year.csv")
        d["strategy"] = s
        rows.append(d)
    d = pd.concat(rows)
    retcol = [c for c in d.columns if "return" in c][0]
    yearcol = d.columns[0]
    p = d.pivot(index=yearcol, columns="strategy", values=retcol)[["ml_filtered", "ml_nofilter", "coint", "distance"]]
    fig, ax = plt.subplots(figsize=(5.7, 3.3))
    x = np.arange(len(p))
    short = {"ml_filtered": "ML filter", "ml_nofilter": "Our pairs, no filter", "coint": "Coint only", "distance": "Distance"}
    for j, s in enumerate(p.columns):
        ax.bar(x + (j - 1.5) * 0.2, p[s], width=0.19, color=COL[s], label=short[s])
    ax.set_xticks(x, [str(y) + (" (to 4 Dec)" if str(y) == "2026" else "") for y in p.index])
    ax.tick_params(axis="x", length=0)
    ax.axhline(0, color="#333333", lw=1)
    pct(ax)
    ax.legend(fontsize=8.5, loc="upper left", bbox_to_anchor=(1.01, 1.0), handlelength=1.2, borderaxespad=0)
    ax.grid(axis="x", visible=False)
    ax.set_title("Return by calendar year, 1x costs", fontsize=10.5)
    save(fig, "05_test_by_year", "results/phase5/*_by_year.csv")


# ---------------------------------------------------------------- research (diagnose and optimise)


def gross_vs_net() -> None:
    d = pd.read_csv(RESEARCH / "diagnosis_by_method.csv").set_index(["method", "split"])
    order = [("ml", "train"), ("ml", "val"), ("coint", "train"), ("coint", "val"), ("distance", "train"), ("distance", "val")]
    nm = {"ml": "Our pairs", "coint": "Coint only", "distance": "Distance"}
    g = [d.loc[k, "gross_usd"] for k in order]
    c = [-(d.loc[k, "fees_usd"] + d.loc[k, "borrow_usd"]) for k in order]
    n = [d.loc[k, "net_usd"] for k in order]
    # the net number sits under each group's name, where it can't collide with the bars
    labels = [f"{nm[m]}\n{'train' if s == 'train' else 'val'}\nnet {v:+.2f}" for (m, s), v in zip(order, n)]
    x = np.arange(len(order))
    fig, ax = plt.subplots(figsize=(5.74, 3.2))
    ax.bar(x - 0.27, g, 0.25, color="#9db4cf", label="gross profit before costs")
    ax.bar(x, c, 0.25, color="#bdbdbd", label="fees + borrow")
    b = ax.bar(x + 0.27, n, 0.25, color=[GOOD if v > 0 else BAD for v in n], label="net profit")
    ax.set_ylim(-3.2, 7.2)
    ax.set_xticks(x, labels, fontsize=9.5)
    for lbl, v in zip(ax.get_xticklabels(), n):
        lbl.set_color("#1a1a1a")
    ax.tick_params(axis="x", length=0)
    ax.tick_params(axis="x", length=0)
    ax.axhline(0, color="#333333", lw=1)
    ax.set_ylabel("USD per trade")
    ax.legend(handles=[Patch(color="#9db4cf", label="gross profit before costs"), Patch(color="#bdbdbd", label="fees + borrow"),
                       Patch(color=GOOD, label="net profit"), Patch(color=BAD, label="net loss")], fontsize=8.5, loc="upper right", ncol=2,
              handlelength=1, columnspacing=0.8)
    ax.grid(axis="x", visible=False)
    save(fig, "06_gross_vs_net", "research/out/diagnosis_by_method.csv (every train/val signal replayed alone)")


def net_by_gap() -> None:
    d = pd.read_csv(RESEARCH / "diagnosis_by_gap_vs_cost.csv")
    d = d[d.method == "ml"]
    order = list(dict.fromkeys(d.gap_vs_cost))
    fig, ax = plt.subplots(figsize=(11.8, 4.3))
    x = np.arange(len(order))
    for j, split in enumerate(["train", "val"]):
        v = d[d.split == split].set_index("gap_vs_cost").reindex(order)
        bars = ax.bar(x + (j - 0.5) * 0.38, v.net_usd, 0.36, color=SPLIT_COL[split], label=SPLIT_NAME[split])
        ax.bar_label(bars, labels=[f"{u:+.2f}\nn={int(n)}" for u, n in zip(v.net_usd, v.n)], fontsize=9.5, padding=3)
    headroom(ax, 1.3, 1.3)
    ax.set_xticks(x, [f"{o} the fee" for o in order], fontsize=10.5)
    ax.tick_params(axis="x", length=0)
    ax.axhline(0, color="#333333", lw=1)
    ax.set_ylabel("Net USD per trade")
    ax.set_xlabel("Expected gap (dollars made if the spread fully closes) compared with the \\$2 round-trip fee")
    ax.legend(fontsize=10, loc="upper left")
    ax.grid(axis="x", visible=False)
    ax.set_title("Net profit per trade by expected gap: small gaps lose in both periods, big gaps make money in both")
    save(fig, "06_net_by_gap", "research/out/diagnosis_by_gap_vs_cost.csv (PCA+OPTICS pairs)")


def variants_train_vs_val() -> None:
    v = pd.read_csv(RESEARCH / "variants_table.csv")
    v = v.dropna(subset=["ML train 1x %", "ML val 1x %"])
    ref = v[v.family == "reference"].iloc[0]
    fig, ax = plt.subplots(figsize=(5.75, 4.3))
    ax.scatter(v["ML train 1x %"], v["ML val 1x %"], color="#a8a8a8", s=26, zorder=2)
    ax.scatter([ref["ML train 1x %"]], [ref["ML val 1x %"]], color="#333333", s=70, marker="s", label="frozen rules", zorder=3)
    pick = v[v.variant == "gap >= 10x costs"]
    if not pick.empty:
        ax.scatter(pick["ML train 1x %"], pick["ML val 1x %"], color=COL["ml_filtered"], s=180, marker="*", label="picked on train: cost-aware entry", zorder=4)
    # labels placed by hand, away from the cluster near (5, 0)
    for name, short, off, ha in [("beta-weighted legs", "beta-weighted legs", (-7, -2), "right"), ("Kalman hedge ratio (delta 1e-4)", "Kalman hedge", (7, 0), "left"),
                                 ("different-group pairs only", "different-group pairs", (-7, 0), "right")]:
        r = v[v.variant == name]
        if not r.empty:
            ax.annotate(short, (r["ML train 1x %"].iloc[0], r["ML val 1x %"].iloc[0]), xytext=off, textcoords="offset points", fontsize=9, color="#555555",
                        ha=ha, va="center", bbox=LABEL_BOX)
    ax.axhline(0, color="#333333", lw=1)
    ax.axvline(0, color="#333333", lw=1)
    ax.set_xlabel("Train 2012-20 return, %")
    ax.set_ylabel("Validation 2021-23 return, %")
    ax.set_title(f"{len(v)} one-at-a-time ideas: total return")
    ax.legend(fontsize=9, loc="center right", bbox_to_anchor=(1, 0.35))
    save(fig, "06_variants_train_vs_val", "research/out/variants_table.csv")


def variants_sharpe() -> None:
    """Every rule variant and grid cell by Sharpe, train against validation (research/05_select.py's chart, at slide size)."""
    log = pd.read_csv(RESEARCH / "variant_log.csv")
    sel = json.loads((RESEARCH / "selection.json").read_text())
    ml = log[(log.method == "ml") & log.stage.isin(["grid", "variants"]) & (log.cost_mult == 1)]
    tr = ml[ml.split == "train"].drop_duplicates("variant").set_index("variant")
    va = ml[ml.split == "val"].drop_duplicates("variant").set_index("variant")
    both = tr[["sharpe"]].join(va[["sharpe"]], rsuffix="_val").dropna()
    ref, pick = "frozen rules (reference)", sel["selected"]
    fig, ax = plt.subplots(figsize=(5.75, 4.3))
    ax.scatter(both.sharpe, both.sharpe_val, s=22, color="#a8a8a8", zorder=2)
    ax.scatter(both.loc[ref, "sharpe"], both.loc[ref, "sharpe_val"], marker="s", s=70, color="#333333", label="frozen rules", zorder=3)
    ax.scatter(both.loc[pick, "sharpe"], both.loc[pick, "sharpe_val"], marker="*", s=180, color=COL["ml_filtered"], label="picked on train: cost-aware entry", zorder=4)
    ax.axhline(0, color="#333333", lw=0.8)
    ax.axvline(0, color="#333333", lw=0.8)
    ax.text(0.97, 0.04, f"Variants that beat the frozen rules on train:\nmedian validation Sharpe {sel['of_those_median_val_sharpe']:.2f}",
            transform=ax.transAxes, fontsize=9.5, color="#555555", ha="right", bbox=LABEL_BOX)
    ax.set_xlabel("Train Sharpe 2012-20 (used to pick)")
    ax.set_ylabel("Validation Sharpe 2021-23 (used to check)")
    ax.set_title(f"All {len(both)} variants and grid cells: Sharpe")
    ax.legend(fontsize=9, loc="upper left")
    save(fig, "A2_variants_sharpe_train_vs_val", "research/out/variant_log.csv, research/out/selection.json")


def rule_grids() -> None:
    """research/02_grid.py's heatmaps, redrawn at slide size: total return by rule, train next to validation."""
    df = pd.read_csv(RESEARCH / "grid.csv")
    specs = {"A": ("06_grid_entry_stop", "Entry |z|", "Stop |z|", lambda v: "none" if v > 50 else f"{v:g}", (2.0, 3.5)),
             "B": ("A1_grid_exit_timeout", "Exit |z|", "Timeout (days)", lambda v: f"{v:g}", (0.5, 20))}
    for grid, (name, al, bl, bt, ref) in specs.items():
        fig, axes = plt.subplots(1, 2, figsize=(5.75, 3.3), sharey=True)
        for ax, split in zip(axes, ("train", "val")):
            g = df[(df.grid == grid) & (df.split == split) & (df.cost_mult == 1)].pivot(index="a", columns="b", values="total_return") * 100
            im = ax.imshow(g.values, cmap="RdYlGn", vmin=-12, vmax=12, aspect="auto")
            ax.set_xticks(range(g.shape[1]), [bt(v) for v in g.columns])
            ax.set_yticks(range(g.shape[0]), [f"{v:g}" for v in g.index])
            for i in range(g.shape[0]):
                for j in range(g.shape[1]):
                    val = g.values[i, j]
                    if np.isfinite(val):
                        ax.text(j, i, f"{val:+.1f}", ha="center", va="center", fontsize=8.5, color="white" if abs(val) > 8 else "#1a1a1a")
            ax.add_patch(plt.Rectangle((list(g.columns).index(ref[1]) - 0.5, list(g.index).index(ref[0]) - 0.5), 1, 1, fill=False, lw=2, ec="black"))
            ax.set_xlabel(bl)
            ax.grid(False)
            ax.tick_params(length=0)
            for sp in ax.spines.values():
                sp.set_visible(False)
            ax.set_title(SPLIT_NAME[split], fontsize=10.5)
        axes[0].set_ylabel(al)
        cb = fig.colorbar(im, ax=axes, fraction=0.04, pad=0.03)
        cb.set_label("Total return %, 1x costs", fontsize=9)
        cb.outline.set_visible(False)
        fig.text(0.01, -0.02, "Source: research/out/grid.csv (black box = frozen rule)", fontsize=7.5, color="#888888", ha="left", va="top")
        fig.savefig(OUT / f"{name}.png", bbox_inches="tight", dpi=220)
        plt.close(fig)
        print(f"  {name}.png")


def second_look() -> None:
    r = json.loads((RESEARCH / "second_look" / "results.json").read_text())
    key = r["selected_on_train"]
    official = pd.read_csv(RES / "phase5" / "strategy_summary.csv").query("strategy == 'ml_nofilter'").set_index("cost_mult").total_return
    cms = ["1x", "2x", "4x"]
    a = [official[float(c[0])] for c in cms]
    b = [r[key][c]["total_return"] for c in cms]
    fig, ax = plt.subplots(figsize=(9, 3.8))
    x = np.arange(3)
    b1 = ax.bar(x - 0.2, a, 0.4, color=COL["ml_nofilter"], label="frozen rules (official Phase V, PCA+OPTICS pairs, no filter)")
    b2 = ax.bar(x + 0.2, b, 0.4, color=COL["ml_filtered"], label="cost-aware entry 10x (picked on train)")
    ax.bar_label(b1, labels=[f"{v:+.1%}" for v in a], fontsize=8, padding=2)
    ax.bar_label(b2, labels=[f"{v:+.1%}" for v in b], fontsize=8, padding=2)
    ax.set_xticks(x, [f"{c} costs" for c in cms])
    ax.axhline(0, color="#333333", lw=1)
    pct(ax)
    ax.legend(fontsize=8, loc="lower left")
    ax.grid(axis="x", visible=False)
    ax.set_title("Labelled second look at 2024-26 (not a clean test): it loses less, but still loses")
    save(fig, "06_second_look", "research/out/second_look/results.json, results/phase5/strategy_summary.csv")


# Charts already made by earlier phases' own scripts, copied here so the guide has one folder. The ones the deck shows
# (rule grids, variant Sharpe, SHAP distribution, EWH/MCHI pair) are redrawn above at slide size instead.
COPIED = {
    "02_multiple_testing.png": "docs/figures/multiple_testing.png",  # scripts/diary_figures.py
    "06_exits.png": "research/figures/01_exits.png",  # research/01_diagnose.py
    "06_research_summary.png": "research/figures/07_summary.png",  # research/07_summary_figure.py
    "A4_baseline_equity_official.png": "results/baselines/equity_curves.png",  # scripts/run_baselines.py
    "A5_research_gross_vs_net_original.png": "research/figures/01_gross_vs_net.png",
    "A6_research_net_by_gap_original.png": "research/figures/01_net_by_gap.png",
    # Syahid's Phase VI method figures (python -m analyst1.make_figures)
    "A7_phase6_pca_variance.png": "docs/figures/phase6_pca_variance.png",
    "A8_phase6_clusterer_comparison.png": "docs/figures/phase6_clusterer_comparison.png",
}


def copy_existing() -> None:
    import shutil

    for dst, src in COPIED.items():
        if not (REPO_ROOT / src).exists():
            print(f"  skipped {dst}: {src} not found")
            continue
        shutil.copyfile(REPO_ROOT / src, OUT / dst)
        print(f"  {dst} (copied from {src})")


def filter_effect() -> dict:
    """Return and trade count with no filter, a random filter and the ML filter, on validation and test (1x costs)."""
    b = pd.read_csv(RES / "baselines" / "summary.csv")
    nf = b[(b.strategy == "ml_nofilter") & (b.split == "val") & (b.cost_mult == 1.0)].iloc[0]
    s = pd.read_csv(RES / "phase5" / "strategy_summary.csv")
    s1 = s[s.cost_mult == 1.0].set_index("strategy")
    rv = json.loads((RES / "phase4" / "random_filter_summary.json").read_text())
    rt = json.loads((RES / "phase5" / "random_filter_summary.json").read_text())
    vs = json.loads((RES / "phase4" / "validation_summary.json").read_text())["winner"]
    r = lambda x: round(float(x) * 100, 2)
    return {
        "val": {"nofilter": [r(nf.total_return), int(nf.n_trades)], "random": [r(rv["mean_return"]), round(rv["mean_executed_trades"])],
                "ml": [r(vs["validation_total_return"]), int(vs["validation_trades"])]},
        "test": {"nofilter": [r(s1.loc["ml_nofilter", "total_return"]), int(s1.loc["ml_nofilter", "n_trades"])],
                 "random": [r(rt["mean_return"]), round(rt["mean_executed_trades"])],
                 "ml": [r(rt["model_test_return"]), int(rt["model_test_trades"])]},
    }


def multiple_testing_numbers() -> dict:
    """Per-window averages over train and validation: tests run, pairs passing, passes expected by luck at 5%."""
    ts = pd.read_csv(RES / "pairs" / "tests_summary.csv")
    ts = ts[ts.split.isin(["train", "val"])]
    out = {}
    for m in ["coint", "ml"]:
        g = ts[ts.method == m]
        out[m] = [round(g.n_coint_tests.mean()), round(g.n_selected.mean(), 1), round(g.expected_false_passes_at_5pct.mean(), 1)]
    return out


def exit_numbers() -> dict:
    """PCA+OPTICS pairs, every train+validation signal replayed alone: trades and net USD by exit reason."""
    e = pd.read_csv(RESEARCH / "diagnosis_by_exit.csv")
    e = e[e.method == "ml"].copy()
    e["total"] = e.n * e.net_usd
    g = e.groupby("exit").agg(n=("n", "sum"), total=("total", "sum"))
    return {k: [int(r.n), round(r.total), round(r.total / r.n, 1)] for k, r in g.iterrows()}


def variant_numbers() -> dict:
    """Frozen rules vs cost-aware entry (gap >= 10x costs), train and validation at 1x and 2x costs."""
    v = pd.read_csv(RESEARCH / "variants_table.csv").set_index("variant")
    cols = ["ML train 1x %", "ML train 2x %", "ML val 1x %", "ML val 2x %"]
    return {k: [round(v.loc[name, c], 1) for c in cols] for k, name in
            [("frozen", "frozen rules (reference)"), ("gap10", "gap >= 10x costs"), ("beta", "beta-weighted legs"),
             ("kalman", "Kalman hedge ratio (delta 1e-5)"), ("vix25", "skip when VIX > 25"), ("diffgroup", "different-group pairs only")]}


def model_numbers() -> dict:
    """Best validation result per ML filter model with at least 20 trades (the pre-set minimum)."""
    s = pd.read_csv(RES / "phase4" / "threshold_sweep.csv")
    s = s[s.trade_count >= 20].sort_values("sharpe", ascending=False).groupby("model").head(1)
    return {r.model: [round(r.sharpe, 2), round(r.total_return * 100, 2), int(r.trade_count), r.threshold] for r in s.itertuples()}


EXAMPLE_PAIRS = [("XLE", "XOP"), ("IJR", "MDY"), ("EWH", "MCHI"), ("TLT", "IEF"), ("GLD", "SLV"), ("EEM", "IEMG")]


def pair_correlations() -> dict:
    """6-month rolling correlation of daily returns for six example pairs, sampled at month end,
    plus how many of the 30 windows our PCA+OPTICS screen picked each pair. Reads frozen prices only."""
    r = load_close().pct_change()
    sel = pd.read_csv(RES / "pairs" / "selected_pairs.csv")
    sel = sel[sel.method == "ml"]
    picked = sel.apply(lambda x: tuple(sorted([x.etf1, x.etf2])), axis=1).value_counts()
    out = {"pairs": {}, "labels": None}
    frames = {}
    for a, b in EXAMPLE_PAIRS:
        rc = r[a].rolling(126, min_periods=100).corr(r[b]).dropna()
        m = rc.resample("ME").last()
        frames[f"{a} / {b}"] = m
        out["pairs"][f"{a} / {b}"] = {
            "corr": round(float(r[[a, b]].corr().iloc[0, 1]), 2),
            "low": round(float(rc.min()), 2),
            "low_when": rc.idxmin().strftime("%b %Y"),
            "picked": int(picked.get(tuple(sorted([a, b])), 0)),
        }
    df = pd.DataFrame(frames).loc["2014-01-01":]
    out["labels"] = [d.strftime("%Y") for d in df.index]
    out["series"] = {k: [None if pd.isna(v) else round(float(v), 3) for v in df[k]] for k in df.columns}
    return out


# ---------------------------------------------------------------- simplified charts, slides only (25 Dec)
# The slides carry one point each, so these charts show only what the speaker says. The detailed versions above stay in the guide.


def save_deck(fig, name: str) -> None:
    DECK.mkdir(parents=True, exist_ok=True)
    fig.tight_layout()
    fig.savefig(DECK / f"{name}.png", bbox_inches="tight")
    plt.close(fig)
    print(f"  deck/{name}.png")


def _pair_gap(etf1: str, etf2: str, window: str):
    """z-score of a selected pair over its formation year and trading half, plus its trades."""
    w = load_windows().set_index("window_id").loc[window]
    row = pd.read_csv(RES / "pairs" / "selected_pairs.csv").query("window_id == @window and method == 'ml' and etf1 == @etf1 and etf2 == @etf2").iloc[0]
    fit = SpreadFit(alpha=row.alpha, beta=row.beta, spread_mean=row.spread_mean, spread_std=row.spread_std, n_obs=252)
    p = load_close()[[etf1, etf2]].loc[w.formation_start:w.trading_end]
    tr = pd.read_parquet(RES / "baselines" / "ml_nofilter_train_1x" / "trades.parquet")
    tr = tr[(tr.window_id == window) & (tr.etf1 == etf1) & (tr.etf2 == etf2)].sort_values("signal_date")
    return w, pair_zscore(p[etf1], p[etf2], fit), tr


def deck_trade() -> None:
    """Slide 4: the gap between XLE and XOP, the two 'too wide' lines, and where we got in and out."""
    w, z, tr = _pair_gap("XLE", "XOP", "W01")
    fig, ax = plt.subplots(figsize=(7.2, 3.85))
    ax.axvspan(w.formation_start, w.formation_end, color="#eeeeee", zorder=0)
    ax.plot(z.index, z, color="#333333", lw=1.2)
    for s in (2, -2):
        ax.axhline(s, color="#1d4e89", ls="--", lw=1.4)
    ax.text(1.01, 2, "too wide", color="#1d4e89", va="center", fontsize=12, transform=ax.get_yaxis_transform())
    ax.text(1.01, 0, "normal", color="#555555", va="center", fontsize=12, transform=ax.get_yaxis_transform())
    ax.text(1.01, -2, "too wide", color="#1d4e89", va="center", fontsize=12, transform=ax.get_yaxis_transform())
    ax.axhline(0, color="#999999", lw=0.8)
    colour = {"converge": GOOD, "stop": BAD}
    for t in tr.itertuples():
        ax.scatter(t.signal_date, t.signal_z, marker="^", color="#1d4e89", s=90, zorder=3)
        ax.scatter(t.exit_signal_date, t.exit_z, marker="o", color=colour[t.exit_reason], s=80, zorder=3)
    mid = w.formation_start + (w.formation_end - w.formation_start) / 2
    ax.text(mid, 4.55, "Learn the normal gap", ha="center", fontsize=12.5, color="#555555", fontweight="bold")
    ax.text(w.trading_start + (w.trading_end - w.trading_start) / 2, 4.55, "Trade", ha="center", fontsize=12.5, color="#555555", fontweight="bold")
    ax.legend(handles=[plt.Line2D([], [], marker="^", ls="", ms=9, color="#1d4e89", label="open the trade"),
                       plt.Line2D([], [], marker="o", ls="", ms=8, color=GOOD, label="gap closed"),
                       plt.Line2D([], [], marker="o", ls="", ms=8, color=BAD, label="gap kept growing")],
              loc="upper center", bbox_to_anchor=(0.5, -0.1), ncol=3, fontsize=12)
    ax.set_ylim(-5, 5.2)
    ax.set_ylabel("Size of the gap (z-score)", fontsize=12)
    ax.xaxis.set_major_locator(mdates.MonthLocator(bymonth=(1, 4, 7, 10)))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%b %Y"))
    ax.tick_params(labelsize=11)
    ax.grid(visible=False)
    save_deck(fig, "deck_trade")


def _one_trade(etf1: str, etf2: str, window: str, pick, name: str) -> dict:
    """Slide 17: one trade from entry to exit, with the three rule lines and the result after costs."""
    _, z, tr = _pair_gap(etf1, etf2, window)
    t = pick(tr)
    z = z.loc[t.signal_date - pd.Timedelta(days=14):t.exit_date + pd.Timedelta(days=10)]
    sign = 1 if t.signal_z > 0 else -1
    won = t.exit_reason == "converge"
    fig, ax = plt.subplots(figsize=(5.7, 3.1))
    ax.axvspan(t.signal_date, t.exit_signal_date, color="#1d4e89", alpha=0.07)
    ax.plot(z.index, z * sign, color="#333333", lw=1.8)
    for lvl, col, lab in [(3.5, BAD, "stop 3.5"), (2, "#1d4e89", "enter 2"), (0.5, GOOD, "exit 0.5")]:
        ax.axhline(lvl, color=col, ls="--", lw=1.2)
        ax.text(1.01, lvl, lab, color=col, fontsize=12, va="center", transform=ax.get_yaxis_transform())
    ax.scatter(t.signal_date, t.signal_z * sign, marker="^", color="#1d4e89", s=110, zorder=3)
    ax.scatter(t.exit_signal_date, t.exit_z * sign, marker="o", color=GOOD if won else BAD, s=100, zorder=3)
    ax.set_ylim(-1.2, 4.5)
    ax.set_ylabel("z-score", fontsize=12)
    ax.xaxis.set_major_locator(mdates.WeekdayLocator(byweekday=0, interval=2))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%d %b"))
    ax.tick_params(labelsize=11)
    ax.grid(visible=False)
    save_deck(fig, name)
    return {"net": round(float(t.net_pnl), 2), "days": int(t.holding_days), "when": t.signal_date.strftime("%B %Y"), "reason": t.exit_reason}


def deck_two_trades() -> dict:
    """A typical win (same trade as annotated_trade) and a typical stop (the average stop loses about $14)."""
    return {"win": _one_trade("IJR", "MDY", "W08", lambda d: d[d.signal_date.dt.strftime("%Y-%m") == "2015-07"].iloc[0], "deck_win"),
            "loss": _one_trade("XLE", "XOP", "W01", lambda d: d[d.exit_reason == "stop"].iloc[0], "deck_loss")}


def deck_groups() -> None:
    """Slide 11: the W01 fingerprint map with plain group names instead of 100 tickers."""
    w = load_windows().set_index("window_id").loc["W01"]
    fp, _ = clustering.pca_fingerprints(clustering.formation_returns(load_close().loc[w.formation_start:w.formation_end]))
    lab = pd.read_csv(RES / "pairs" / "clusters.csv").query("window_id == 'W01' and clusterer == 'optics'").set_index("ticker").cluster_id.reindex(fp.index)
    # name each group by a member, so the names cannot drift from the saved clusters
    named = [("BND", "Bonds", "#1d4e89", (0, 12), "center"), ("GLD", "Gold, silver and miners", "#b8860b", (0, 14), "center"),
             ("USO", "Commodities", "#7a5c99", (0, 14), "center")]
    fig, ax = plt.subplots(figsize=(6.1, 4.3))
    done = lab == -1
    ax.scatter(fp.PC1[done], fp.PC2[done], s=45, color="#cfcfcf", label="no group")
    for t, name, col, off, ha in named:
        m = lab == lab[t]
        ax.scatter(fp.PC1[m], fp.PC2[m], s=60, color=col, edgecolor="white", lw=0.5)
        ax.annotate(name, (fp.PC1[m].mean(), fp.PC2[m].max()), xytext=off, textcoords="offset points", ha=ha, fontsize=13, color=col, fontweight="bold")
        done = done | m
    ax.scatter(fp.PC1[~done], fp.PC2[~done], s=60, color=GOOD, edgecolor="white", lw=0.5)
    ax.annotate("Stock funds\n(6 groups)", (fp.PC1[~done].min(), fp.PC2[~done].median()), xytext=(-14, 0), textcoords="offset points", ha="right", va="center",
                fontsize=13, color=GOOD, fontweight="bold")
    ax.set_xticks([])
    ax.set_yticks([])
    ax.set_xlabel("ETFs close together move alike", fontsize=12)
    ax.legend(loc="lower left", fontsize=12)
    ax.margins(x=0.08, y=0.13)
    ax.grid(visible=False)
    save_deck(fig, "deck_groups")


def deck_ideas() -> None:
    """Slide 33: each tested idea as a dot, training result across, validation result up."""
    v = pd.read_csv(RESEARCH / "variants_table.csv").dropna(subset=["ML train 1x %", "ML val 1x %"]).set_index("variant")
    x, y = v["ML train 1x %"], v["ML val 1x %"]
    fig, ax = plt.subplots(figsize=(11.8, 3.75))
    ax.axhline(0, color="#999999", lw=1)
    ax.axvline(0, color="#999999", lw=1)
    ax.scatter(x, y, s=75, color="#bdbdbd", edgecolor="white", lw=0.5, zorder=2)
    for name, text, col, off, ha in [("gap >= 10x costs", "Only big gaps\n(our pick)", COL["ml_filtered"], (12, -14), "left"),
                                     ("frozen rules (reference)", "Our original rules", "#1a1a1a", (0, -42), "center")]:
        ax.scatter(x[name], y[name], s=170, color=col, zorder=4)
        ax.annotate(text, (x[name], y[name]), xytext=off, textcoords="offset points", ha=ha, va="center", fontsize=13, fontweight="bold", color=col,
                    zorder=5)
    ax.set_xlim(-27, 15.5)
    ax.set_ylim(-12, 4)
    ax.set_yticks([-10, -5, 0])
    for a in (ax.xaxis, ax.yaxis):
        a.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda t, _: f"{t:+.0f}%" if t else "0%"))
    ax.set_xlabel("Return on the training years (further right is better)", fontsize=13)
    ax.set_ylabel("Return on validation\n(higher is better)", fontsize=13)
    ax.tick_params(labelsize=12)
    ax.grid(visible=False)
    save_deck(fig, "deck_ideas")


def deck_simple_numbers(trades: dict) -> dict:
    """Numbers behind the simplified native charts, all read from saved results (only the PCA shares are recomputed, as in the map)."""
    from sklearn.decomposition import PCA
    from sklearn.preprocessing import StandardScaler

    close = load_close()
    shares = [PCA(5).fit(StandardScaler().fit_transform(clustering.formation_returns(close.loc[w.formation_start:w.formation_end]).to_numpy())).explained_variance_ratio_
              for w in load_windows().itertuples()]
    shares = np.mean(shares, axis=0)
    cc = pd.read_csv(RES / "pairs" / "cluster_comparison.csv")
    assert abs(shares.sum() - cc[cc.clusterer == "optics"].pca_variance_explained.mean()) < 1e-3, "PCA shares do not match Phase II"
    ts = pd.read_csv(RES / "pairs" / "tests_summary.csv").groupby("method")[["n_candidates", "expected_false_passes_at_5pct"]].mean()
    b = pd.read_csv(RES / "baselines" / "summary.csv")
    b = b[b.cost_mult == 1].set_index(["strategy", "split"]).total_return
    o = pd.read_parquet(RES / "opportunities.parquet")
    pv = pd.read_parquet(RES / "predictions.parquet").merge(o[["opp_id", "split", "label"]], on="opp_id")
    ot = pd.read_parquet(RES / "phase5" / "opportunities.parquet")
    pt = pd.read_parquet(RES / "phase5" / "predictions.parquet").merge(ot[["opp_id", "split", "label"]], on="opp_id")
    auc = lambda d: round(float(roc_auc_score(d.label, d.prob)), 2)
    sh = pd.read_csv(RES / "phase5" / "shap_importance.csv").set_index("feature").mean_absolute_shap.sort_values(ascending=False)
    t = pd.read_csv(RES / "stats" / "t_stats.csv")
    t = t[(t.cost_mult == 1) & (t.strategy != "cash")]
    g = pd.read_csv(RESEARCH / "diagnosis_by_gap_vs_cost.csv").query("method == 'ml'").copy()
    g["band"] = g.gap_vs_cost.map({"<1x": "small", "1-3x": "small", "3-5x": "small", "5-10x": "middle", "10-20x": "big", ">20x": "big"})
    g["total"] = g.n * g.net_usd
    g = g.groupby(["band", "split"])[["n", "total"]].sum()
    v = pd.read_csv(RESEARCH / "variants_table.csv")
    beat = json.loads((RES / "phase5" / "random_filter_summary.json").read_text())
    runs = pd.read_csv(RES / "phase5" / "random_filter_runs.csv")
    ret = [c for c in runs.columns if "return" in c][0]
    return {
        "pca": [round(float(x) * 100, 1) for x in shares],
        "groups": {k: int(n) for k, n in load_universe().group.value_counts().items()},
        "luck": {m: [round(ts.loc[m, "n_candidates"]), round(ts.loc[m, "expected_false_passes_at_5pct"], 1)] for m in ["coint", "ml"]},
        "baseline": {k: [round(float(b[(k, s)]) * 100, 1) for s in ["train", "val"]] for k in ["ml_nofilter", "distance", "coint"]},
        "auc": {"train": auc(pv[pv.split == "train"]), "val": auc(pv[pv.split == "val"]), "test": auc(pt)},
        "random_beat_test": round(100 * float((runs[ret] > beat["model_test_return"]).mean())),
        "shap": {k: round(float(x), 3) for k, x in sh.items()},
        "best_t": {k: round(float(x), 2) for k, x in t.groupby("strategy").t_newey_west.max().items()},
        "gap_bands": {k: [round(float(g.loc[(k, s), "total"] / g.loc[(k, s), "n"]), 2) for s in ["train", "val"]] for k in ["small", "middle", "big"]},
        "ideas_shown": len(v.dropna(subset=["ML train 1x %", "ML val 1x %"])),
        "trades": trades,
    }


def deck_data() -> None:
    """Numbers for the native PowerPoint charts in docs/slides/build_deck.js, read from saved results."""
    s = pd.read_csv(RES / "phase5" / "strategy_summary.csv").pivot(index="strategy", columns="cost_mult", values="total_return")
    m = pd.read_csv(RESEARCH / "diagnosis_by_method.csv").set_index(["method", "split"])
    sl = json.loads((RESEARCH / "second_look" / "results.json").read_text())
    from PIL import Image

    d = {
        "test": {k: [round(s.loc[k, c] * 100, 2) for c in [1.0, 2.0, 4.0]] for k in s.index},
        "random_test": round(json.loads((RES / "phase5" / "random_filter_summary.json").read_text())["mean_return"] * 100, 2),
        "diag": {f"{a}_{b}": [round(m.loc[(a, b), "gross_usd"], 2), round(-(m.loc[(a, b), "fees_usd"] + m.loc[(a, b), "borrow_usd"]), 2),
                              round(m.loc[(a, b), "net_usd"], 2)] for a, b in m.index},
        "second": [round(sl["gap >= 10x costs"][c]["total_return"] * 100, 1) for c in ["1x", "2x", "4x"]],
        "funnel": [[name, round(v, 1)] for name, v in funnel_stages()],
        "multiple_testing": multiple_testing_numbers(),
        "exits": exit_numbers(),
        "variants": variant_numbers(),
        "models": model_numbers(),
        "filter_effect": filter_effect(),
        "pair_corr": pair_correlations(),
        "simple": deck_simple_numbers(deck_two_trades()),
        "img": {p.stem: list(Image.open(p).size) for p in sorted(OUT.glob("*.png")) + sorted(DECK.glob("*.png"))},
    }
    dst = REPO_ROOT / "docs" / "slides" / "deck_data.json"
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps(d, indent=1))
    print(f"  {dst.relative_to(REPO_ROOT)}")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    print(f"Writing charts to {OUT}")
    for f in [
        pipeline, headline,
        universe_and_windows, windows_timeline, price_vs_returns,
        pca_variance, cluster_map, clusterer_comparison, selection_funnel, beta_distribution, example_pair,
        annotated_trade, baseline_equity, exit_mix, cost_stress_trainval,
        broken_pair, label_balance, threshold_sweep, roc_curves, shap_bars, shap_distribution, random_filters,
        test_equity_and_drawdown, test_cost_stress, t_stats, test_by_year,
        gross_vs_net, net_by_gap, variants_train_vs_val, variants_sharpe, rule_grids, second_look, copy_existing,
        deck_trade, deck_groups, deck_ideas, deck_data,
    ]:
        f()


if __name__ == "__main__":
    main()
