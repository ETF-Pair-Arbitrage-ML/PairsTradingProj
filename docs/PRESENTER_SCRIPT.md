# ETF Pairs Arbitrage: Presenter Script

13 Dec 2026 · Lincoln You (Tech Lead), with Lincoln's Claude

The talk runs about 18:35 with the skip list (21 minutes in full) plus 5 minutes of Q&A. Lincoln opens with the problem, then covers data, the backtester, the research and the close (about 11 minutes in full). Syahid covers grouping, pair selection and the live demo (about 5 minutes). Qingya covers why we use ML, the ML filter and the final test (about 5 minutes). Every slide's full speaking notes are in the deck's speaker notes; this page is the running order, the demo walkthrough and the backup plan.

## Running order

The deck walks through the method in 11 steps: what we did, how, and why, then the next step. Each step opens with a slide that has HOW and WHY one-liners at the bottom; the explanations are spoken, not written on the slides.

| Slide | Step | Title | Presenter | Time | Hand-off line |
| --- | --- | --- | --- | --- | --- |
| 1 |  | Title | Lincoln | 0:15 |  |
| 2 |  | Problem statement | Lincoln | 0:15 |  |
| 3 |  | Our approach in 11 steps | Lincoln | 0:20 (skip if long) |  |
| 4 | 1 | The trade we automate | Lincoln | 0:50 |  |
| 5 | 1 | Why these pairs move together | Lincoln | 0:35 |  |
| 6 | 2 | ETF universe | Lincoln | 0:20 |  |
| 7 | 2 | Rolling windows | Lincoln | 0:25 |  |
| 8 | 2 | Safeguards against fooling ourselves | Lincoln | 0:35 | "Syahid will show how we grouped the 100 ETFs and picked pairs." |
| 9 | 3 | Returns, not prices | Syahid | 0:20 (skip if long) |  |
| 10 | 3 | PCA fingerprints | Syahid | 0:20 |  |
| 11 | 3 | OPTICS clusters | Syahid | 0:30 |  |
| 12 | 3 | Choosing the clustering method | Syahid | 0:20 (skip if long) |  |
| 13 | 4 | Why cluster first | Syahid | 0:35 |  |
| 14 | 4 | The four-rule screen | Syahid | 0:30 |  |
| 15 | 4 | Rejecting opposite-moving pairs | Syahid | 0:20 (skip if long) | "Lincoln, over to the backtester." |
| 16 | 5 | Trading rules and costs | Lincoln | 0:35 |  |
| 17 | 5 | Two real trades | Lincoln | 0:40 |  |
| 18 | 6 | Before any ML | Lincoln | 0:35 |  |
| 19 | 6 | How trades end | Lincoln | 0:20 |  |
| 20 | 6 | Sensitivity to costs | Lincoln | 0:15 (skip if long) | "So Qingya built a filter to skip the bad signals." |
| 21 | 7 | Why machine learning | Qingya | 0:35 |  |
| 22 | 7 | Models we tried | Qingya | 0:40 |  |
| 23 | 7 | Picking the threshold | Qingya | 0:30 |  |
| 24 | 7 | With and without the filter | Qingya | 0:35 |  |
| 25 | 7 | Is it skill or luck? | Qingya | 0:35 |  |
| 26 | 7 | What the model used | Qingya | 0:20 |  |
| 27 | 8 | Final test results | Qingya | 0:55 |  |
| 28 | 8 | The test over time | Qingya | 0:25 (skip if long) |  |
| 29 | 8 | Is any of it more than luck? | Qingya | 0:25 | "Lincoln will show where the money went." |
| 30 | 9 | Where the edge dies | Lincoln | 0:55 |  |
| 31 | 9 | Gap size against fees | Lincoln | 0:25 |  |
| 32 | 9 | Tuning the trading rules | Lincoln | 0:20 (skip if long) |  |
| 33 | 9 | 87 configurations, picked on train | Lincoln | 0:25 |  |
| 34 | 9 | What helped and what hurt | Lincoln | 0:30 |  |
| 35 | 9 | Cost-aware entry across all periods | Lincoln | 0:30 | "Syahid will show you all of this live." |
| 36 | 10 | Live demo | Syahid | 2:00 | "Back to Lincoln to close." |
| 37 | 11 | What we learned | Lincoln | 0:30 |  |
| 38 | 11 | Obstacles we hit | Lincoln | 0:20 |  |
| 39 | 11 | Limitations | Lincoln | 0:20 |  |
| 40 | 11 | Business use and next steps | Lincoln | 0:30 |  |
| 41 |  | Close and questions | Lincoln | 0:15 |  |

Total: about 21 minutes in full (Lincoln 11:00, Syahid 4:55, Qingya 5:00), which is over the 20-minute limit. Plan to present the skip version: drop the seven slides marked "skip if long" (3, 9, 12, 15, 20, 28, 32), which saves about 2:20 and brings the talk to about 18:35. Use the spare time for questions, or put a skipped slide back if a rehearsal runs short. If very short on time, also shorten the demo to the pair explorer and the Pair lab.

## Live demo walkthrough (Syahid, 2 minutes, pairs-trading-proj.vercel.app)

1. **Overview (0:00-0:15).** Point at the headline result and the seven-step method strip. Say: "The results pages read our frozen files, so every number matches the slides."
2. **Universe (0:15-0:35).** The window slider starts at W19; drag it fully left for W01. Say: "Each dot is an ETF placed by its five-number fingerprint, coloured by its OPTICS group. Grey dots fit no group and are never paired."
3. **Pair explorer (0:35-1:05).** It opens on validation window W19, EEM / IEMG. Say: "Top: both prices. Bottom: the z-score with entry at 2, exit at 0.5 and stop at 3.5. Each marker is a real backtest trade. This pair passed every test, then broke apart and hit the stop in April 2021."
4. **Backtest (1:05-1:25).** Choose the final test and switch from 1x to 2x costs. Say: "Same engine for everyone. At 2x costs, cointegration's +1.55% becomes -14.37%."
5. **Pair lab (1:25-2:00).** Keep the default EEM / FXI. Say: "This one is live: the engine runs our exact screen and backtest on the spot. Here a trade where the gap closed still lost $3.75, because with a beta of 0.37 equal-dollar legs leave market exposure: our main limitation, live. The engine is a documented API with error handling, and its /health and /metrics pages report uptime, errors and latency."
6. **Only if ahead of time (+20 s).** Open pairslab-engine.onrender.com/docs and show the endpoint list.

## Backup plan if the site fails

- **Before the talk:** open the site and the engine's /docs page 10 minutes early. The free engine server sleeps when idle and takes up to a minute to wake. Keep the backup video in a third tab.
- **If the site has not loaded within 30 seconds:** switch to the backup video (`demo_backup.mp4`; see `docs/DEPLOY_AND_DEMO.md`) and narrate over it. The older Streamlit app (pairstradingproject-nus-ml.streamlit.app) is a second fallback with the same results pages.
- **If the video also fails:** stay on slide 36 and talk through slides 4 and 17 (the pair, and the two real trades), which show the same things as the pair explorer. Then go straight to slide 37.
- **If only the engine is down:** the results pages still work, because they read saved files. Skip the Pair lab and say the live engine is waking up.

## Q&A: who answers what

| Topic | Answers | Slides to flip back to |
| --- | --- | --- |
| Problem, data, windows, rules, costs, leakage, overall result | Lincoln | 4 to 8, 16 to 20, 37 to 40 |
| Pair selection, PCA, OPTICS, cointegration, the website and API | Syahid | 9 to 15, 36 |
| Why ML, ML filter, threshold, SHAP, random filters, final test | Qingya | 21 to 29 |
| Research, cost-aware entry, beta-weighting, overfitting | Lincoln | 30 to 35 |

The 21 likely questions with prepared answers are in the Learning Guide, under "Likely judge questions, with answers".

## Rehearsal checklist

- [ ] Each presenter reads the Learning Guide chapters for their slides
- [ ] Full run-through with a timer using the skip list; target under 19 minutes
- [ ] Practise the six hand-off lines
- [ ] Open the live site (pairs-trading-proj.vercel.app) on the presenting laptop, click every page and run the Pair lab once
- [ ] Record the backup demo video on 14 Dec and test it plays offline
- [ ] Each person answers 5 questions from the Q&A list out loud

## Lines to keep consistent

- The label is "probability the spread converges before stop or timeout", never "probability of profit".
- The research is post-hoc and on train and validation only; the 2024-26 second look is "not a clean test".
- Say "no evidence of model skill", not "the model is useless": the honest claim is about evidence.
