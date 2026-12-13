// Judge-prep quiz. Every number here is taken from the final deck (docs/slides), the learning guide
// (docs/LEARNING_GUIDE.md) or the saved results files they cite. The correct answer is always `c`;
// the page shuffles the options each time, so authoring order gives nothing away.

export type Kind = "concept" | "ours" | "judge";

export type Question = {
  id: string;
  step: number; // 1-11, the deck's steps
  slide: number; // the slide to flip back to
  kind: Kind;
  q: string;
  c: string; // correct answer
  w: [string, string, string]; // wrong answers
  why: string; // one or two lines shown after answering
};

export const STEPS: { n: number; name: string }[] = [
  { n: 1, name: "Problem and goal" },
  { n: 2, name: "Data and safeguards" },
  { n: 3, name: "Grouping similar ETFs" },
  { n: 4, name: "Pair selection" },
  { n: 5, name: "Trading rules and backtester" },
  { n: 6, name: "Baseline backtest" },
  { n: 7, name: "ML trade filter" },
  { n: 8, name: "Final test" },
  { n: 9, name: "Diagnose and optimise" },
  { n: 10, name: "Live demo" },
  { n: 11, name: "Learnings and next steps" },
];

export const SLIDES: Record<number, string> = {
  2: "Problem statement",
  4: "The trade we automate",
  5: "Why these pairs move together",
  6: "ETF universe",
  7: "Rolling windows",
  8: "Safeguards against fooling ourselves",
  9: "Returns, not prices",
  10: "PCA fingerprints",
  11: "OPTICS clusters",
  12: "Choosing the clustering method",
  13: "Why cluster first",
  14: "The four-rule screen",
  15: "Rejecting opposite-moving pairs",
  16: "Trading rules and costs",
  17: "Two real trades",
  18: "Before any ML",
  19: "How trades end",
  20: "Sensitivity to costs",
  21: "Why machine learning",
  22: "Models we tried",
  23: "Picking the threshold",
  24: "With and without the filter",
  25: "Is it skill or luck?",
  26: "What the model used",
  27: "Final test results",
  28: "The test over time",
  29: "Is any of it more than luck?",
  30: "Where the edge dies",
  31: "Gap size against fees",
  32: "Tuning the trading rules",
  33: "87 configurations, picked on train",
  34: "What helped and what hurt",
  35: "Cost-aware entry across all periods",
  36: "Live demo",
  37: "What we learned",
  38: "Obstacles we hit",
  39: "Limitations",
  40: "Business use and next steps",
};

export const KIND_LABEL: Record<Kind, string> = {
  concept: "Concept",
  ours: "Our numbers",
  judge: "Judge question",
};

export const QUESTIONS: Question[] = [
  // ───────────── Step 1: Problem and goal ─────────────
  {
    id: "1a", step: 1, slide: 2, kind: "concept",
    q: "What question is our problem statement asking?",
    c: "Can ML tell which ETF pairs trades are worth taking?",
    w: [
      "Can ML predict ETF prices?",
      "Can ML find the single best ETF to hold for the long term?",
      "Can ML replace the cointegration test when picking pairs?",
    ],
    why: "The ML is a trade filter: the pairs rules produce signals, and the model decides which ones to take. It never forecasts prices.",
  },
  {
    id: "1b", step: 1, slide: 4, kind: "concept",
    q: "The XLE / XOP spread stretches unusually wide. What does the strategy do?",
    c: "Buy the laggard, short the leader, $1,000 each side",
    w: [
      "Buy both ETFs, since a wide gap means oil itself is cheap right now",
      "Short both ETFs and wait until the gap returns to its normal size",
      "Buy both ETFs",
    ],
    why: "We bet the gap closes: long the cheap leg, short the rich leg. If it closes we profit whichever way the market moves.",
  },
  {
    id: "1c", step: 1, slide: 4, kind: "concept",
    q: "Why is a long-short pair close to market neutral?",
    c: "A market move lifts one leg and hurts the other, so most of it cancels",
    w: [
      "ETFs don't move with the overall market, so a pair carries no market risk at all",
      "The stop-loss closes every trade as soon as the market starts to fall",
      "Short positions carry no risk because the shares are borrowed, not owned",
    ],
    why: "Long one, short the other cancels most of the shared move. In the final test the ML filter's correlation with SPY was -0.03.",
  },
  {
    id: "1d", step: 1, slide: 5, kind: "ours",
    q: "XLE and XOP share oil as their driver. What can split them apart?",
    c: "XOP holds only drillers, so it swings harder",
    w: [
      "Nothing can split them",
      "XOP is mostly a bond fund that only partly tracks the oil price",
      "Nothing can: two oil ETFs are guaranteed never to diverge",
    ],
    why: "Each pair shares one economic driver and moves together until something specific to one leg splits it.",
  },
  {
    id: "1e", step: 1, slide: 5, kind: "ours",
    q: "EEM / IEMG had a correlation of 1.00. Why is it a poor pair to trade?",
    c: "Same index, two issuers: the gap never covers the fees",
    w: [
      "It failed cointegration",
      "They always land in different OPTICS clusters, so they are never paired",
      "Their share prices are too high to buy only $1,000 of each leg",
    ],
    why: "Near-twins move so closely that the gap never opens wide enough to cover costs. Moving together is not enough.",
  },
  {
    id: "1f", step: 1, slide: 5, kind: "ours",
    q: "Which pair's 6-month correlation fell lowest, to 0.48 in 2021?",
    c: "EWH / MCHI, after China policy shocks",
    w: [
      "GLD / SLV, after silver's industrial demand collapsed",
      "TLT / IEF, after long and mid yields moved apart",
      "IJR / MDY, after a rotation between company sizes",
    ],
    why: "Hong Kong and China equities usually move together, but 2021's policy shocks split them. It is the same pair that broke in the stop-loss example on slide 17.",
  },

  // ───────────── Step 2: Data and safeguards ─────────────
  {
    id: "2a", step: 2, slide: 6, kind: "ours",
    q: "What data does the whole project run on?",
    c: "100 US ETFs plus VIX, 2011 to Dec 2026, frozen once",
    w: [
      "All 500 S&P stocks, downloaded fresh every time a script runs",
      "30 ETFs with minute-by-minute prices from 2020 onward only",
      "30 ETFs, minute data, 2020 on",
    ],
    why: "One frozen download means every phase and every teammate works from identical numbers.",
  },
  {
    id: "2b", step: 2, slide: 6, kind: "judge",
    q: "Judge: \"Why ETFs and not single stocks?\"",
    c: "Smoother baskets with clear economic links; the cost is near-twins",
    w: [
      "ETFs have no trading or borrowing costs, unlike individual stocks",
      "Single stocks can't be shorted by retail traders, but ETFs always can",
      "ETFs are guaranteed to be cointegrated with others in their sector",
    ],
    why: "Sector, country and asset-class links give real reasons to pair. We name the near-twin problem as a limitation.",
  },
  {
    id: "2c", step: 2, slide: 6, kind: "concept",
    q: "Why do we use adjusted prices?",
    c: "So dividends and splits don't look like fake price drops",
    w: [
      "To remove the market trend",
      "Adjusted prices come already converted into z-scores for each ETF",
      "Yahoo Finance only offers adjusted prices for ETFs, not raw prices",
    ],
    why: "A dividend day would otherwise look like a price gap opening, which the strategy would wrongly trade.",
  },
  {
    id: "2d", step: 2, slide: 7, kind: "ours",
    q: "How do our rolling windows work?",
    c: "Fit on 12 months, trade 6, roll forward 6: 30 windows",
    w: [
      "Fit once on 2011-20, trade the rest",
      "Fit once on 2011-2020 and then trade everything after 2020",
      "Fit and trade on the same 12 months, rolling forward monthly",
    ],
    why: "Pairs that worked in 2012 may not work in 2020, so we re-pick every half-year using only past data.",
  },
  {
    id: "2e", step: 2, slide: 7, kind: "ours",
    q: "How are the 30 windows split?",
    c: "18 train, 6 validation, 6 test",
    w: [
      "10 train, 10 validation, 10 test, all mixed at random",
      "24 train windows (2012-23) and 6 test, with no validation",
      "6 train, 18 validation, 6 test, with test in the middle",
    ],
    why: "Train teaches the model, validation chooses settings, and the sealed test is the one honest exam.",
  },
  {
    id: "2f", step: 2, slide: 8, kind: "concept",
    q: "What is look-ahead bias?",
    c: "Using information that wasn't available at decision time",
    w: [
      "Trading only the pairs analysts expect to do well next year",
      "Looking at too many rolling windows at once in one chart",
      "Ignoring ETFs that closed down at some point during the sample",
    ],
    why: "It's the most common way backtests lie. Our rules and seven leakage tests exist to prevent it.",
  },
  {
    id: "2g", step: 2, slide: 8, kind: "judge",
    q: "Judge: \"Why do you see the signal at the close but trade at the next day's open?\"",
    c: "You can't know today's close and also trade at it",
    w: [
      "Opening prices are always cheaper than closing prices for ETFs",
      "Opens are always cheaper",
      "Trading at the open halves the transaction cost of each leg",
    ],
    why: "Leakage test 3 confirms all 5,244 saved trades enter at the next day's open.",
  },
  {
    id: "2h", step: 2, slide: 8, kind: "concept",
    q: "Training signals whose outcome runs past the training cut-off are dropped. What is this called?",
    c: "Purging",
    w: [
      "Winsorising, which caps extreme values at a percentile",
      "Bootstrapping",
      "Regularisation, which shrinks the model's weights",
    ],
    why: "A signal near the cut-off could need prices from the next period to get its label. Dropping it removes that leak (leakage test 6).",
  },
  {
    id: "2i", step: 2, slide: 8, kind: "judge",
    q: "Judge: \"Did you deal with survivorship bias?\"",
    c: "No: closed ETFs are missing, so we disclose it",
    w: [
      "Yes: we added back every ETF that closed down since 2011",
      "It doesn't apply here, because ETFs can never close or delist",
      "Yes, we added them back",
    ],
    why: "Funds such as RSX (Russia) closed and aren't in the data. It's the one safeguard row marked \"Limitation\", and we say so before a judge does.",
  },
  {
    id: "2j", step: 2, slide: 8, kind: "judge",
    q: "Judge: \"How do you know there's no look-ahead bias?\"",
    c: "Seven automatic leakage tests, all passing",
    w: [
      "We checked a handful of trades by eye and they looked reasonable",
      "The test results were negative, which by itself proves nothing leaked",
      "We checked trades by eye",
    ],
    why: "They cover fit dates, next-open fills, feature timing, purging and a model-file hash, and run with pytest so no later change can quietly break them.",
  },

  // ───────────── Step 3: Grouping similar ETFs ─────────────
  {
    id: "3a", step: 3, slide: 9, kind: "concept",
    q: "Why do we group ETFs using daily returns instead of prices?",
    c: "Trending prices look related even when they aren't",
    w: [
      "Daily returns are easier and cheaper to download than daily prices",
      "Prices can't be standardised, but returns can be standardised",
      "Returns are easier to get",
    ],
    why: "Any two assets that both drift upward look correlated in price. Daily returns show which ETFs really move together.",
  },
  {
    id: "3b", step: 3, slide: 10, kind: "concept",
    q: "In our project, what does PCA produce for each ETF?",
    c: "A 5-number fingerprint of its exposure to hidden factors",
    w: [
      "A forecast of the ETF's total return over the next 6 months",
      "A list of the 5 other ETFs it is most correlated with",
      "A probability that the ETF belongs to each OPTICS cluster",
    ],
    why: "PCA finds the few themes (market, rates, oil...) that drive most moves. The loadings are the fingerprint.",
  },
  {
    id: "3c", step: 3, slide: 10, kind: "ours",
    q: "About how much of daily ETF movement do our five PCA factors explain?",
    c: "About 77%",
    w: [
      "About 25%",
      "About 50%",
      "About 99%",
    ],
    why: "Five factors explain about 77% on average, so five numbers summarise each ETF well.",
  },
  {
    id: "3d", step: 3, slide: 10, kind: "judge",
    q: "Judge: \"How did you choose five PCA components?\"",
    c: "On train windows: 5, 6, 8 and 10 gave similar pairs, so the simplest",
    w: [
      "We picked whichever number gave the best final-test return",
      "Five is the fixed number of inputs the OPTICS algorithm requires",
      "We tuned it on validation years until the Sharpe ratio peaked",
    ],
    why: "All four settings kept 14 to 17 pairs a window. Nothing was tuned on validation or test years.",
  },
  {
    id: "3e", step: 3, slide: 11, kind: "concept",
    q: "What makes OPTICS different from k-means?",
    c: "It leaves loners out as noise and picks the number of groups itself",
    w: [
      "It forces every ETF into exactly one group, including the loners",
      "It needs the number of clusters to be set in advance by us",
      "It groups ETFs by share price level rather than by behaviour",
    ],
    why: "k-means forces even loners into a group. About a third of ETFs fit no OPTICS group and are never paired.",
  },
  {
    id: "3f", step: 3, slide: 12, kind: "judge",
    q: "Judge: \"Why OPTICS and not k-means or DBSCAN?\"",
    c: "Tightest groups and fewest tests",
    w: [
      "OPTICS made the most money of the three in the final test",
      "k-means and DBSCAN can't handle more than about 50 ETFs at once",
      "It made the most money",
    ],
    why: "Silhouette 0.58, against 0.56 for DBSCAN and 0.45 for k-means. Fewest tests means fewest lucky passes: 158 a window, against 542 and 641.",
  },
  {
    id: "3g", step: 3, slide: 12, kind: "concept",
    q: "What does a silhouette score measure?",
    c: "How tight and well separated the groups are",
    w: [
      "How many ETFs the clustering method left out as noise",
      "How profitable the pairs from each cluster turned out to be",
      "How many ETFs were noise",
    ],
    why: "It compares how close each point is to its own group against the nearest other group.",
  },
  {
    id: "3h", step: 3, slide: 11, kind: "ours",
    q: "What did the OPTICS clusters look like?",
    c: "Groups a human would draw: bonds, energy, metals, banks",
    w: [
      "Random mixes of sectors with no visible economic pattern at all",
      "One giant cluster containing almost every ETF in the universe",
      "Groups sorted purely by each ETF's share price, high to low",
    ],
    why: "The groups make economic sense, which is a good sanity check that the fingerprints capture real behaviour.",
  },

  // ───────────── Step 4: Pair selection ─────────────
  {
    id: "4a", step: 4, slide: 13, kind: "concept",
    q: "What is the difference between correlation and cointegration?",
    c: "Cointegration means the gap itself keeps coming back",
    w: [
      "They are the same thing, only measured over different time periods",
      "They're the same thing",
      "Cointegration only applies to bonds, and correlation only to stocks",
    ],
    why: "Two correlated prices can still drift apart forever. Cointegration is the dog on a leash: it wanders but comes back, which is what a pairs trade bets on.",
  },
  {
    id: "4b", step: 4, slide: 13, kind: "judge",
    q: "Judge: \"Why cluster first instead of testing every pair?\"",
    c: "Multiple testing: about 240 fluke pairs a window drop to about 8",
    w: [
      "Testing all 4,836 pairs every window would take too long to compute",
      "The cointegration test is mathematically valid only inside a cluster",
      "It saves computing time",
    ],
    why: "1 in 20 unrelated pairs passes a 5% test by luck. Clustering cuts the tests about 30-fold, to around 158 a window.",
  },
  {
    id: "4c", step: 4, slide: 13, kind: "concept",
    q: "The Engle-Granger p-value is below 0.05. What does that mean?",
    c: "The gap's reversion is unlikely to be pure chance",
    w: [
      "95% chance of profit",
      "The two ETFs have a daily return correlation above 0.95",
      "The gap will close within the first 5% of the trading window",
    ],
    why: "A p-value is the chance of a result this strong if nothing real were going on. It says nothing directly about profit.",
  },
  {
    id: "4d", step: 4, slide: 14, kind: "ours",
    q: "Which of these is NOT one of our four pair-screen rules?",
    c: "Return correlation above 0.9",
    w: [
      "Half-life between 1 and 60 days",
      "At least 12 crossings of the mean",
      "Hedge ratio (beta) above 0",
    ],
    why: "The four rules are: Engle-Granger p < 0.05, half-life 1-60 days, 12+ mean crossings and beta > 0. About 15 pairs a window pass all four.",
  },
  {
    id: "4e", step: 4, slide: 14, kind: "concept",
    q: "Why must the half-life be between 1 and 60 days?",
    c: "Too fast can't pay fees; too slow ties up capital",
    w: [
      "The Engle-Granger test is only statistically valid in that range",
      "Brokers only allow an ETF to be held short for up to 60 days",
      "That range guarantees every trade converges before the timeout",
    ],
    why: "Half-life is the average number of days for half of a gap to close.",
  },
  {
    id: "4f", step: 4, slide: 14, kind: "concept",
    q: "How is the spread we trade defined?",
    c: "ln(P1) − beta × ln(P2) − alpha",
    w: [
      "Price 1 minus price 2, measured in dollars each day",
      "The difference between the two ETFs' daily percentage returns",
      "The ratio of the two ETFs' daily trading volumes",
    ],
    why: "Alpha and beta come from a line fitted between the log prices. The leftover gap is the spread, and its z-score drives every rule.",
  },
  {
    id: "4g", step: 4, slide: 15, kind: "judge",
    q: "Judge: \"Why reject pairs with a negative beta?\"",
    c: "It would double the market bet instead of hedging it",
    w: [
      "Negative betas always make the cointegration test fail anyway",
      "It improved returns",
      "It improved validation returns, so we kept it for performance",
    ],
    why: "1 in 5 cointegration-only pairs had a negative beta. The rule actually made validation slightly worse (-0.5% to -1.0%), and we kept it anyway.",
  },
  {
    id: "4h", step: 4, slide: 13, kind: "ours",
    q: "What surprised us about the pass rate inside clusters?",
    c: "Only a little higher: 9.4% vs 8.2%",
    w: [
      "It was about three times higher than across all pairs",
      "It was three times higher",
      "Every pair inside a cluster passed all four rules",
    ],
    why: "Clustering doesn't make the test easier to pass. It removes candidates like long bonds against oil drillers.",
  },

  // ───────────── Step 5: Trading rules and backtester ─────────────
  {
    id: "5a", step: 5, slide: 16, kind: "ours",
    q: "Which set matches our trading rules?",
    c: "Enter 2, exit 0.5, stop 3.5, 20 days",
    w: [
      "Enter 1, exit 0, stop 2, 60 days",
      "Enter 3, exit 1, stop 5, no time limit",
      "Enter 2, exit 0, stop 3, 10 days",
    ],
    why: "Standard values, fixed before any results. Size is $1,000 long and $1,000 short.",
  },
  {
    id: "5b", step: 5, slide: 16, kind: "concept",
    q: "What does z = 2 mean for our spread?",
    c: "The gap is two normal-sized swings from its average",
    w: [
      "The gap doubled today",
      "There's only a 2% chance that the pair is truly cointegrated",
      "The two ETFs have moved 2% apart from each other today",
    ],
    why: "z = (spread - mean) / std, with mean and std frozen from the formation year.",
  },
  {
    id: "5c", step: 5, slide: 16, kind: "judge",
    q: "Judge: \"If z > 2 says the divergence is statistically unusual, doesn't that mean the pair has broken?\"",
    c: "No: z says it's stretched, not broken, but a break looks the same",
    w: [
      "Yes, which is why we only enter trades when z is back below 2",
      "No: once a pair passes cointegration, it can never break apart",
      "Yes: z above 2 proves the gap is permanent, so we bet on it widening",
    ],
    why: "Cointegration, tested up front, says whether the pair reverts; z only says how stretched it is now. The 95% isn't saying the divergence is permanent. It's saying the price is cheap relative to its usual range, if the relationship still holds. Only about 1 in 4 signals converge, so telling a stretch from a break is the main risk.",
  },
  {
    id: "5d", step: 5, slide: 16, kind: "ours",
    q: "What costs does the backtester charge?",
    c: "0.05% per leg per trade, plus 1% a year to borrow",
    w: [
      "A flat $10 commission per trade and no borrow fee at all",
      "A flat $10 per trade",
      "No costs during trading, then a 10% haircut on the final value",
    ],
    why: "We also stress-tested at 2x and 4x costs. Real costs could be higher (no bid-ask spread is modelled).",
  },
  {
    id: "5e", step: 5, slide: 16, kind: "judge",
    q: "Judge: \"Why run every strategy through one shared backtester?\"",
    c: "So differences come from the strategy, not the code",
    w: [
      "Because one backtester runs faster than several separate ones",
      "Because the competition brief banned writing custom backtest code",
      "It runs faster",
    ],
    why: "ML and baselines use the same rules, costs and fills. Hand-checked trades verify it to the cent.",
  },
  {
    id: "5f", step: 5, slide: 16, kind: "ours",
    q: "What happens to a pair after it hits the stop?",
    c: "It's blocked for the rest of that window",
    w: [
      "It re-enters the next day at double the size to win back the loss",
      "It's removed from the dataset for every later window as well",
      "Its stop level is widened from 3.5 to 5 for the next trade",
    ],
    why: "A stop suggests the relationship may have broken, so we don't keep betting on it. We also allow at most 2 positions per ETF and 10 slots in total.",
  },
  {
    id: "5g", step: 5, slide: 17, kind: "ours",
    q: "Our IJR / MDY trade converged. What did it earn?",
    c: "$19.43 gross, $2.29 costs, $17.13 net",
    w: [
      "$170 gross and $150 net",
      "$2.29 gross, wiped out by fees",
      "$19.43 net, as converged trades pay no costs",
    ],
    why: "A converged trade nets about $17, but one stop (EWH / MCHI, window 14) erased three small wins.",
  },
  {
    id: "5h", step: 5, slide: 16, kind: "judge",
    q: "Judge: \"Why entry at 2, exit at 0.5, stop at 3.5 and 20 days?\"",
    c: "Standard values, fixed before seeing any results",
    w: [
      "XGBoost chose them",
      "The XGBoost model chose them as part of its training",
      "They maximised the Sharpe ratio on the validation years",
    ],
    why: "Entry 2.0 was already the best row in the grid. The train-best stop (3.0) made +6.1% on train and -3.1% on validation: a textbook overfit.",
  },

  // ───────────── Step 6: Baseline backtest ─────────────
  {
    id: "6a", step: 6, slide: 18, kind: "ours",
    q: "Before any ML, how did our PCA + OPTICS pairs do?",
    c: "+3.4% train, -1.0% validation",
    w: [
      "+10.4% train, +5.9% validation",
      "-10.7% train, -22.8% validation",
      "-19.6% train, -3.9% validation",
    ],
    why: "We beat both textbook baselines (cointegration only -10.7% / -22.8%, distance -19.6% / -3.9%), but nothing beat cash on validation.",
  },
  {
    id: "6b", step: 6, slide: 18, kind: "judge",
    q: "Judge: \"Why did the distance baseline lose so badly?\"",
    c: "It picks near-twins whose gaps are smaller than fees",
    w: [
      "It has a bug that charges its trading costs twice",
      "It trades only the negative-beta pairs that others reject",
      "It uses future prices from the trading window to pick pairs",
    ],
    why: "Closest prices isn't the same as a gap worth trading. Its t-stat is significantly negative (test -7.6), because of fees.",
  },
  {
    id: "6c", step: 6, slide: 18, kind: "judge",
    q: "Judge: \"Why not fix the distance baseline by dropping the near-twins?\"",
    c: "A yardstick you quietly improve is no longer fair",
    w: [
      "Removing near-twins would have made it beat our own pairs",
      "The brief forbids it",
      "We did fix it, and after that it comfortably beat cash",
    ],
    why: "Keeping Gatev et al.'s method as published makes the comparison honest. Its weakness is itself a finding.",
  },
  {
    id: "6d", step: 6, slide: 19, kind: "ours",
    q: "How do our trades usually end (2012-23 signals)?",
    c: "About 1 in 4 converge; about a third stop out",
    w: [
      "About 9 in 10 converge",
      "About half converge and the other half time out",
      "Almost every trade ends by hitting the stop-loss",
    ],
    why: "23% converge and 33% stop out. A stop loses about $14, so stops wipe out the gains from convergences.",
  },
  {
    id: "6e", step: 6, slide: 20, kind: "ours",
    q: "What happens to the baselines at double costs?",
    c: "Every strategy loses, in both periods",
    w: [
      "Only the distance baseline loses; the rest stay positive",
      "Our pairs still make about +3% on the training years",
      "Only distance loses",
    ],
    why: "Costs decide the sign. At 4x costs the cointegration-only account would have been wiped out in training.",
  },
  {
    id: "6f", step: 6, slide: 18, kind: "concept",
    q: "What does the Sharpe ratio measure?",
    c: "Return per unit of volatility, per year",
    w: [
      "Return per trade",
      "The largest fall from a peak to a later low",
      "The share of trades that made money after costs",
    ],
    why: "Above 1 is good; around 0 is nothing. It's the main score for comparing strategies.",
  },
  {
    id: "6g", step: 6, slide: 18, kind: "concept",
    q: "What is maximum drawdown?",
    c: "Worst fall from a peak to a later low",
    w: [
      "The biggest single-day loss on any one trade in the backtest",
      "The total trading fees and borrow costs paid over the period",
      "Total fees paid",
    ],
    why: "It shows how much pain an investor would have sat through. Our filter's test drawdown was about 3%.",
  },

  // ───────────── Step 7: ML trade filter ─────────────
  {
    id: "7a", step: 7, slide: 21, kind: "judge",
    q: "Judge: \"Why do you need machine learning at all?\"",
    c: "Most signals fail, so the question is which to take",
    w: [
      "To pick the 100 ETFs",
      "Because the competition brief requires a neural network somewhere",
      "To choose which 100 ETFs should go into the trading universe",
    ],
    why: "Our pairs were better than the textbook ones, but not good. If a model can tell which signals converge, we take only those.",
  },
  {
    id: "7b", step: 7, slide: 22, kind: "ours",
    q: "What exactly does our model predict?",
    c: "Chance the spread converges before stop or timeout",
    w: [
      "Chance that the trade makes a profit after all costs",
      "Tomorrow's z-score for the pair, as a number",
      "Which of the two ETFs will go up over the next 20 days",
    ],
    why: "Always say \"converges before stop or timeout\", never \"probability of profit\". That gap turns out to matter (step 9).",
  },
  {
    id: "7c", step: 7, slide: 22, kind: "concept",
    q: "What's the key rule for our 10 model features?",
    c: "Each must be known at the signal's close",
    w: [
      "They must be uncorrelated",
      "Each must come from a different data provider to avoid bias",
      "Each must be measured over the 20 days after the signal",
    ],
    why: "Features include z, its 5-day change, half-life, spread std, 60-day correlation, days into the window, VIX and SPY's 20-day return. Leakage tests 4 and 5 check them.",
  },
  {
    id: "7d", step: 7, slide: 22, kind: "concept",
    q: "How does XGBoost work, in one line?",
    c: "Many small trees, each fixing the last one's errors",
    w: [
      "One straight-line formula",
      "A single very deep tree that memorises the training data",
      "Clusters signals into groups, then lets each group vote",
    ],
    why: "It captures non-linear patterns but can overfit small data. Logistic regression is the simpler straight-line model we also tried.",
  },
  {
    id: "7e", step: 7, slide: 22, kind: "ours",
    q: "Which models made money on validation, after costs?",
    c: "Only XGBoost; every logistic regression lost",
    w: [
      "Only logistic regression",
      "All five models made money on validation after costs",
      "None of them; every model lost money on validation",
    ],
    why: "Validation Sharpe: logistic -0.41, -0.37 and -0.25; XGBoost depth 2 at 0.17 and depth 3 at 0.21.",
  },
  {
    id: "7f", step: 7, slide: 22, kind: "ours",
    q: "How did we choose the model and threshold?",
    c: "Best validation Sharpe after costs, with at least 20 trades",
    w: [
      "Highest AUC on the sealed 2024-26 test years",
      "Highest classification accuracy on the training years",
      "Whichever setting made the most trades on validation",
    ],
    why: "Trained on 2012-20, chosen on 2021-23, test sealed. We chose XGBoost depth 3 at a 0.30 threshold.",
  },
  {
    id: "7g", step: 7, slide: 23, kind: "judge",
    q: "Judge: \"Why the 20-trade minimum?\"",
    c: "Set in advance, it stopped a 4-trade fluke winning",
    w: [
      "XGBoost needs at least 20 trades to train without crashing",
      "XGBoost needs 20 to train",
      "The brief requires every strategy to make 20 trades a window",
    ],
    why: "Judging a model on 4 trades is like judging a shooter on 4 shots. A 30-trade rule would have picked a losing model, which is why it had to be set in advance.",
  },
  {
    id: "7h", step: 7, slide: 24, kind: "judge",
    q: "Judge: \"Your filter made +0.70% on validation against -1.00% unfiltered. Isn't that a success?\"",
    c: "No: count-matched random filters did about as well",
    w: [
      "Yes: any improvement over no filter proves the model has skill",
      "Yes, because the filter also beat cash on the validation years",
      "Yes, it beat no filter",
    ],
    why: "Random filters with the same 27 trades averaged +0.66%, and 48% beat the model. The gain came from trading less, not from the model's ranking.",
  },
  {
    id: "7i", step: 7, slide: 24, kind: "concept",
    q: "Why compare the ML filter with a random filter instead of with no filter?",
    c: "It separates picking well from simply trading less",
    w: [
      "Random filters are much cheaper to compute than no filter",
      "Trading with no filter isn't allowed as a valid strategy",
      "It's cheaper to compute",
    ],
    why: "We ran 200 random filters picking the same number of signals. That's the fair test of whether the model picks well.",
  },
  {
    id: "7j", step: 7, slide: 25, kind: "concept",
    q: "What does ROC-AUC measure?",
    c: "Chance a random 'yes' is ranked above a random 'no'",
    w: [
      "The share of all predictions that were exactly correct",
      "The model's total return after trading costs",
      "How many of the features the model actually used",
    ],
    why: "1.0 is perfect ranking. It measures ranking skill, not profit.",
  },
  {
    id: "7k", step: 7, slide: 25, kind: "ours",
    q: "How did the model's AUC change from training to test?",
    c: "0.88 → 0.58 → 0.51: overfitting",
    w: [
      "0.51 → 0.70 → 0.88: it learned more over time",
      "Steady at about 0.75 in all three periods",
      "0.88 on train and still 0.85 on the test",
    ],
    why: "Brilliant on the data it learned from, a coin flip on new data. That's the signature of learning noise.",
  },
  {
    id: "7l", step: 7, slide: 26, kind: "judge",
    q: "Judge: \"What does SHAP tell you about the model?\"",
    c: "Which features drove predictions: influence, not proof of an edge",
    w: [
      "Which features cause pairs to converge in the real market",
      "That the model must be accurate, because its features make sense",
      "Which individual ETFs the model prefers to trade over others",
    ],
    why: "SHAP splits each prediction into each feature's push up or down. A feature can be influential while the model still has no skill.",
  },
  {
    id: "7m", step: 7, slide: 25, kind: "concept",
    q: "What is overfitting?",
    c: "Learning noise: great on training data, poor elsewhere",
    w: [
      "Using too few features to explain what drives the data",
      "Training the model for too short a time to converge",
      "Testing the model on too many separate years at once",
    ],
    why: "Our train-to-test AUC drop from 0.88 to 0.51 is the clearest example in the project.",
  },

  // ───────────── Step 8: Final test ─────────────
  {
    id: "8a", step: 8, slide: 27, kind: "ours",
    q: "On the sealed 2024-26 test, what did the ML filter return at normal costs?",
    c: "-1.68% over 31 trades",
    w: [
      "+0.70% over 27 trades",
      "+1.55% over 651 trades",
      "-7.43% over 167 trades",
    ],
    why: "+0.70% was validation, +1.55% was cointegration only and -7.43% was our pairs unfiltered. Sharpe -0.51.",
  },
  {
    id: "8b", step: 8, slide: 27, kind: "judge",
    q: "Judge: \"Cointegration only made +1.55% on the test. Why not just use that?\"",
    c: "It falls to -14.37% at double costs",
    w: [
      "It secretly used look-ahead bias when picking its pairs",
      "It made too few trades to measure, fewer than our filter",
      "We should: it's the strategy we recommend in the deck",
    ],
    why: "It's the only test winner, and it fails at 2x costs (-46% at 4x), with a -12.8% drawdown. It's noise from about 650 trades on fluke pairs.",
  },
  {
    id: "8c", step: 8, slide: 27, kind: "judge",
    q: "Judge: \"Why didn't you retune after seeing the test result?\"",
    c: "Then the test would stop being a test",
    w: [
      "We simply ran out of time before the presentation deadline",
      "We ran out of time",
      "The test result was already good enough not to need changes",
    ],
    why: "Config, model, threshold and features were frozen and hashed, and the script refuses a second run. Later research used train and validation only.",
  },
  {
    id: "8d", step: 8, slide: 27, kind: "concept",
    q: "Why does only the untouched test count, not validation?",
    c: "Validation chose the model, so it's optimistic",
    w: [
      "Validation was too volatile",
      "Validation years were too volatile to count as evidence",
      "The test period has many more trades than validation",
    ],
    why: "Once you choose settings on a period, results on that period are flattered. Only a period nobody touched checks the choice.",
  },
  {
    id: "8e", step: 8, slide: 27, kind: "ours",
    q: "On the test, how many of 200 count-matched random filters beat our model?",
    c: "143 of 200 (72%)",
    w: [
      "12 of 200 (6%)",
      "96 of 200 (48%)",
      "200 of 200 (100%)",
    ],
    why: "Random filters averaged -0.80% against the model's -1.68%. 48% was the validation figure.",
  },
  {
    id: "8f", step: 8, slide: 28, kind: "ours",
    q: "How did the ML filter behave over the test period?",
    c: "It lost slowly, with about a 3% worst drawdown",
    w: [
      "It crashed about 20% in a single week, then partly recovered",
      "It crashed 20% in a week",
      "It didn't place a single trade during the whole of 2025",
    ],
    why: "Small, slow losses for ours; large swings for cointegration only, whose 2024-25 gains reversed in 2026.",
  },
  {
    id: "8g", step: 8, slide: 29, kind: "concept",
    q: "What does a t-stat tell you that a Sharpe ratio doesn't?",
    c: "Whether the return is distinguishable from zero",
    w: [
      "The total return of the strategy after all costs",
      "How many of the trades converged before the stop",
      "The worst peak-to-trough fall in the account",
    ],
    why: "Sharpe says how good; the t-stat says whether you can trust it. Roughly, t ≈ Sharpe × √years, so 3 years is weak evidence.",
  },
  {
    id: "8h", step: 8, slide: 29, kind: "judge",
    q: "Judge: \"Why Newey-West t-stats?\"",
    c: "Trades overlap, so neighbouring days are linked",
    w: [
      "It gives larger t-stats",
      "It's the only kind of t-stat that works for ETF returns",
      "It strips transaction costs out of the daily returns first",
    ],
    why: "Overlapping holdings make consecutive days move together. Newey-West corrects the standard error for that.",
  },
  {
    id: "8i", step: 8, slide: 29, kind: "ours",
    q: "What did the t-stats show?",
    c: "None is significantly above zero in any period",
    w: [
      "Our ML filter is significantly positive on the test",
      "Every strategy is significantly negative in every period",
      "Ours is significantly positive",
    ],
    why: "The largest t anywhere is 0.62. Distance is significantly negative (-7.6), because of fees.",
  },

  // ───────────── Step 9: Diagnose and optimise ─────────────
  {
    id: "9a", step: 9, slide: 30, kind: "ours",
    q: "Where does the edge die?",
    c: "A $2-5 edge per trade meets about $2.50 of costs",
    w: [
      "The pairs lose about $50 a trade even before any costs",
      "Borrow fees on the short leg cost about $100 per trade",
      "Borrow fees of $100 a trade",
    ],
    why: "There is a small edge before costs, but it's about the size of the fees, so fees decide the sign. The baselines make about zero before costs.",
  },
  {
    id: "9b", step: 9, slide: 30, kind: "ours",
    q: "How do stops compare with convergences, 2012-23?",
    c: "467 stops lost more than 323 convergences made",
    w: [
      "Hardly any trades stopped",
      "There were almost no stops in the 2012-23 signals",
      "Stops and convergences both made money on average",
    ],
    why: "A stop costs about $14 and a convergence makes about $18. With more stops than convergences, the stops win.",
  },
  {
    id: "9c", step: 9, slide: 30, kind: "judge",
    q: "Judge: \"Why diagnose before trying fixes?\"",
    c: "Tweaking until something works is data snooping",
    w: [
      "A written diagnosis was a requirement in the brief",
      "The brief required it",
      "Diagnosing was simply faster than running variants",
    ],
    why: "The diagnosis showed the main problem isn't the ML filter: most gaps are too small to pay for the trade.",
  },
  {
    id: "9d", step: 9, slide: 31, kind: "ours",
    q: "What did splitting trades by gap size against fees show?",
    c: "Small gaps lose; gaps over 10x the fee make money",
    w: [
      "Gap size made no difference at all to net profit",
      "Small gaps made the most money in both periods",
      "Only gaps smaller than the fee were profitable",
    ],
    why: "This led to cost-aware entry: only trade when the expected gap is several times the fee.",
  },
  {
    id: "9e", step: 9, slide: 35, kind: "ours",
    q: "What did cost-aware entry (gap at least 10x the fee) do?",
    c: "Lost less everywhere, but still doesn't beat cash after 2020",
    w: [
      "It turned every period, including validation, strongly profitable",
      "It made results worse in every period it was tested on",
      "It only helped on the sealed test years, not before",
    ],
    why: "Frozen rules: +3.4% train, -1.0% validation. It's the single most consistent improvement, and still not a proven profit.",
  },
  {
    id: "9f", step: 9, slide: 32, kind: "concept",
    q: "The best entry/stop cell on train made +6.1% but -3.1% on validation. What does that show?",
    c: "Overfitting: the best grid cell is often luck",
    w: [
      "The validation years contained a data error",
      "The stop should have been widened even further",
      "The grid needed many more cells to be reliable",
    ],
    why: "No setting of entry, stop, exit or timeout is good on both train and validation. The training winners don't survive.",
  },
  {
    id: "9g", step: 9, slide: 33, kind: "judge",
    q: "Judge: \"You tried 87 variants. Isn't that data mining?\"",
    c: "Yes, so we picked on train and deflated the Sharpe",
    w: [
      "No: 87 variants is far too few to count as data mining",
      "No, 87 is too few",
      "It doesn't matter, since every variant used the same data",
    ],
    why: "The selection rule: best train Sharpe, at least 150 trades, still profitable at 2x costs. The research is labelled post-hoc: hypotheses for new data.",
  },
  {
    id: "9h", step: 9, slide: 33, kind: "concept",
    q: "Our best pick has a deflated Sharpe of 0.19. What does that mean?",
    c: "About a 1 in 5 chance it beats luck, after 87 tries",
    w: [
      "Its annual Sharpe ratio after costs is 0.19",
      "It returned about 19% a year on the training data",
      "It beats 19% of random strategies with the same trades",
    ],
    why: "About 0.95 or more would be convincing. The frozen rules score 0.02.",
  },
  {
    id: "9i", step: 9, slide: 34, kind: "judge",
    q: "Judge: \"Why equal-dollar legs instead of beta-weighted?\"",
    c: "Approved and easy to check; beta-weighting tested worse",
    w: [
      "Beta-weighting is impossible to implement with ETFs",
      "Equal dollars always gives a perfect market hedge",
      "We never considered or tested beta-weighted sizing",
    ],
    why: "Beta-weighted legs made -2.1% on validation against -1.0% for equal dollars. Sizing by a noisy beta adds a bet on the noise.",
  },
  {
    id: "9j", step: 9, slide: 34, kind: "ours",
    q: "What happened with the Kalman-filter hedge ratio?",
    c: "It chased noise and lost more (-8.5% validation)",
    w: [
      "It was the best variant in every period we tested",
      "It matched the frozen rules' results almost exactly",
      "It was the best variant",
    ],
    why: "A hedge that updates daily sounds smarter, but here it reacted to noise. Textbook upgrades made things worse.",
  },
  {
    id: "9k", step: 9, slide: 37, kind: "judge",
    q: "Judge: \"Why did the ML filter fail?\"",
    c: "It predicted convergence, not profit after costs",
    w: [
      "XGBoost is unable to handle financial time series data",
      "It was given far too many features to learn from",
      "The test years produced no signals for it to score",
    ],
    why: "Retraining on \"profitable after costs\" (meta-labelling) ranked validation trades better: AUC 0.63 against 0.52. Promising, but 34% of random filters still beat it.",
  },
  {
    id: "9l", step: 9, slide: 30, kind: "concept",
    q: "What is meta-labelling, as we used it?",
    c: "Predicting profit after costs, not just convergence",
    w: [
      "Labelling each ETF with its sector and country",
      "Using a second model to choose the first model's features",
      "Relabelling the test years with validation outcomes",
    ],
    why: "The original label rewarded closing even when the gap was too small to pay. It's our first future-work step.",
  },

  // ───────────── Step 10: Live demo ─────────────
  {
    id: "10a", step: 10, slide: 36, kind: "judge",
    q: "Judge: \"Is the website showing live data?\"",
    c: "No, on purpose: results pages read frozen files",
    w: [
      "Yes, prices update live",
      "Yes, and it sends live buy and sell signals to users",
      "No, because the website has no backend server at all",
    ],
    why: "We left out live \"trade this now\" signals on purpose: the model showed no edge, so that screen would overclaim.",
  },
  {
    id: "10b", step: 10, slide: 36, kind: "ours",
    q: "What does the Pair lab do?",
    c: "Runs our exact screen and backtest on any two ETFs",
    w: [
      "It places real trades",
      "Retrains the XGBoost model on whatever data you upload",
      "Places real trades for you through a connected broker",
    ],
    why: "It runs the real engine through the API. Nothing it shows is saved or part of the tested strategy.",
  },
  {
    id: "10c", step: 10, slide: 36, kind: "ours",
    q: "In the EEM / FXI demo, why did a trade where the gap closed still lose $3.75?",
    c: "Beta 0.37: equal-dollar legs left market exposure",
    w: [
      "The engine had a bug in how it calculated costs",
      "The stop-loss fired one day after the gap had closed",
      "FXI can't be shorted, so only one leg was traded",
    ],
    why: "When beta is far from 1, $1,000 against $1,000 doesn't fully cancel the market move.",
  },
  {
    id: "10d", step: 10, slide: 36, kind: "ours",
    q: "How does the engine API cover monitoring and error handling?",
    c: "Documented endpoints, clear errors, /health and /metrics",
    w: [
      "It emails the whole team every time a user runs a backtest",
      "It has no monitoring at all, since it's only a demo",
      "It logs each visitor's location to spot unusual traffic",
    ],
    why: "Docs live at pairslab-engine.onrender.com/docs. A scheduled /health check also keeps the free server awake.",
  },

  // ───────────── Step 11: Learnings and next steps ─────────────
  {
    id: "11a", step: 11, slide: 37, kind: "judge",
    q: "Judge: \"Your strategy loses money. Why should we rate this?\"",
    c: "Sound process, and we can show exactly why it loses",
    w: [
      "Validation was positive",
      "Because losing money is expected in any honest backtest",
      "Because cointegration-only made money on the final test",
    ],
    why: "A frozen setup, a test run once, random-filter controls, t-stats and leakage tests. A positive backtest built with less care would be worth less.",
  },
  {
    id: "11b", step: 11, slide: 37, kind: "ours",
    q: "Which of these is one of our main learning points?",
    c: "When the edge is small, costs decide the sign",
    w: [
      "More complex models always beat simpler ones",
      "Validation results reliably predict the future",
      "Beta-weighting always improves a pairs trade",
    ],
    why: "Also: validation results can be luck, compare a filter with a random filter, and fix the rules before seeing results.",
  },
  {
    id: "11c", step: 11, slide: 38, kind: "judge",
    q: "Judge: \"What was your hardest decision?\"",
    c: "Keeping two rules that made our numbers worse",
    w: [
      "Choosing between Python and R for the backtester",
      "Picking which calendar years to put in the test",
      "Python versus R",
    ],
    why: "Rules set before the results are what make the results believable.",
  },
  {
    id: "11d", step: 11, slide: 38, kind: "judge",
    q: "Judge: \"How did a team that doesn't all code build this?\"",
    c: "One dataset, one config, one engine, reviewed phases",
    w: [
      "One person did it all",
      "One person quietly did all of the coding work for the team",
      "We built it on a no-code trading platform with drag-and-drop",
    ],
    why: "Each person could build their phase without breaking anyone else's, even with different AI tools.",
  },
  {
    id: "11e", step: 11, slide: 39, kind: "ours",
    q: "Which of these is NOT one of our stated limitations?",
    c: "The model was trained on the test years",
    w: [
      "Closed ETFs are missing from the data",
      "Validation chose both model and threshold",
      "Costs ignore the bid-ask spread",
    ],
    why: "The test was sealed and run once; leakage test 7 checks the model never saw it. The other three are real limitations we disclose (no bid-ask spread or hard-to-borrow fees in the cost model).",
  },
  {
    id: "11f", step: 11, slide: 39, kind: "ours",
    q: "On average, how many of the 10 trading slots were in use?",
    c: "Only about 2 to 3",
    w: [
      "All 10, nearly all the time",
      "About 7 on average",
      "None during the test years",
    ],
    why: "That limits returns and widens uncertainty (only 31 test trades). A larger, less similar universe is next step 2.",
  },
  {
    id: "11g", step: 11, slide: 40, kind: "judge",
    q: "Judge: \"What would you do with three more months?\"",
    c: "Cost-aware entry plus a profit target, on 2027+ data",
    w: [
      "Retune the model on the 2024-26 test years until it profits",
      "Retune on 2024-26",
      "Replace XGBoost with a deep neural network on the same data",
    ],
    why: "Then a larger, less similar universe, cheaper execution, and live prices into the existing API.",
  },
  {
    id: "11h", step: 11, slide: 40, kind: "ours",
    q: "What is the business use case we propose?",
    c: "A pair screener and honest backtester for funds and courses",
    w: [
      "A hedge fund running our strategy with outside client money",
      "A robo-adviser managing retail investors' retirement savings",
      "A paid signal service selling the trained XGBoost model's picks",
    ],
    why: "Free screener, paid tier for more universes, live data and alerts. It first needs a live data feed, accounts and a paper-trading record.",
  },
  {
    id: "11i", step: 11, slide: 37, kind: "judge",
    q: "How should we describe the ML filter's result to judges?",
    c: "\"No evidence of model skill\"",
    w: [
      "\"The model is completely useless\"",
      "\"The model works, but the market changed\"",
      "\"It was profitable on validation, so it works\"",
    ],
    why: "One of the presenter script's lines to keep consistent. With 31 test trades we can't prove it's useless, only that we found no skill.",
  },
];
