# ETF Pairs Arbitrage: Presenter Script

13 Dec 2026 · Lincoln You (Tech Lead), with Lincoln's Claude

The talk runs about 18:35 with the skip list (21 minutes in full) plus 5 minutes of Q&A. The slides name no presenters: the team decides who presents which steps, and the time per step below is there to help split it. Every slide's full speaking notes are in the deck's speaker notes, each starting with its time; this page is the running order, the demo walkthrough and the backup plan.

## Time per step

Each step is a natural hand-over point between speakers.

| Step | Slides | Full | With skips |
| --- | --- | --- | --- |
| Opening (title, problem, roadmap) | 1-3 | 0:50 | 0:30 |
| 1. Problem and goal | 4-5 | 1:25 | 1:25 |
| 2. Data and safeguards | 6-8 | 1:20 | 1:20 |
| 3. Grouping similar ETFs | 9-12 | 1:30 | 0:50 |
| 4. Pair selection | 13-15 | 1:25 | 1:05 |
| 5. Trading rules and backtester | 16-17 | 1:15 | 1:15 |
| 6. Baseline backtest | 18-20 | 1:10 | 0:55 |
| 7. ML trade filter | 21-26 | 3:15 | 3:15 |
| 8. Final test | 27-29 | 1:45 | 1:20 |
| 9. Diagnose and optimise | 30-35 | 3:05 | 2:45 |
| 10. Live demo | 36 | 2:00 | 2:00 |
| 11. Learnings and next steps | 37-40 | 1:40 | 1:40 |
| Thank you and questions | 41 | 0:15 | 0:15 |

## Running order

The deck walks through the method in 11 steps: what we did, how, and why, then the next step. Each step opens with a slide that has HOW and WHY one-liners at the bottom; the explanations are spoken, not written on the slides.

| Slide | Step | Title | Time |
| --- | --- | --- | --- |
| 1 |  | Title | 0:15 |
| 2 |  | Problem statement | 0:15 |
| 3 |  | Our approach in 11 steps | 0:20 (skip if long) |
| 4 | 1 | The trade we automate | 0:50 |
| 5 | 1 | Why these pairs move together | 0:35 |
| 6 | 2 | ETF universe | 0:20 |
| 7 | 2 | Rolling windows | 0:25 |
| 8 | 2 | Safeguards against fooling ourselves | 0:35 |
| 9 | 3 | Returns, not prices | 0:20 (skip if long) |
| 10 | 3 | PCA fingerprints | 0:20 |
| 11 | 3 | OPTICS clusters | 0:30 |
| 12 | 3 | Choosing the clustering method | 0:20 (skip if long) |
| 13 | 4 | Why cluster first | 0:35 |
| 14 | 4 | The four-rule screen | 0:30 |
| 15 | 4 | Rejecting opposite-moving pairs | 0:20 (skip if long) |
| 16 | 5 | Trading rules and costs | 0:35 |
| 17 | 5 | Two real trades | 0:40 |
| 18 | 6 | Before any ML | 0:35 |
| 19 | 6 | How trades end | 0:20 |
| 20 | 6 | Sensitivity to costs | 0:15 (skip if long) |
| 21 | 7 | Why machine learning | 0:35 |
| 22 | 7 | Models we tried | 0:40 |
| 23 | 7 | Picking the threshold | 0:30 |
| 24 | 7 | With and without the filter | 0:35 |
| 25 | 7 | Is it skill or luck? | 0:35 |
| 26 | 7 | What the model used | 0:20 |
| 27 | 8 | Final test results | 0:55 |
| 28 | 8 | The test over time | 0:25 (skip if long) |
| 29 | 8 | Is any of it more than luck? | 0:25 |
| 30 | 9 | Where the edge dies | 0:55 |
| 31 | 9 | Gap size against fees | 0:25 |
| 32 | 9 | Tuning the trading rules | 0:20 (skip if long) |
| 33 | 9 | 87 configurations, picked on train | 0:25 |
| 34 | 9 | What helped and what hurt | 0:30 |
| 35 | 9 | Cost-aware entry across all periods | 0:30 |
| 36 | 10 | Live demo | 2:00 |
| 37 | 11 | What we learned | 0:30 |
| 38 | 11 | Obstacles we hit | 0:20 |
| 39 | 11 | Limitations | 0:20 |
| 40 | 11 | Business use and next steps | 0:30 |
| 41 |  | Thank you and questions | 0:15 |

Total: about 21 minutes in full, which is over the 20-minute limit. Plan to present the skip version: drop the seven slides marked "skip if long" (3, 9, 12, 15, 20, 28, 32), which saves about 2:20 and brings the talk to about 18:35. Use the spare time for questions, or put a skipped slide back if a rehearsal runs short. If very short on time, also shorten the demo to the pair explorer and the Pair lab.

## Live demo walkthrough (2 minutes, pairs-trading-proj.vercel.app)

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

## Q&A: where to flip back to

| Topic | Slides to flip back to |
| --- | --- |
| Problem, data, windows, rules, costs, leakage, overall result | 4 to 8, 16 to 20, 37 to 40 |
| Pair selection, PCA, OPTICS, cointegration | 9 to 15 |
| Why ML, ML filter, threshold, SHAP, random filters, final test | 21 to 29 |
| Research, cost-aware entry, beta-weighting, overfitting | 30 to 35 |
| The website and API | 36 |

Agree before the talk who takes each topic, ideally whoever presented those slides.

The 21 likely questions with prepared answers are in the Learning Guide, under "Likely judge questions, with answers".

## Rehearsal checklist

- [ ] Agree who presents which steps (see "Time per step"), then each presenter reads the Learning Guide chapters for their slides
- [ ] Full run-through with a timer using the skip list; target under 19 minutes
- [ ] Practise the hand-offs between speakers
- [ ] Open the live site (pairs-trading-proj.vercel.app) on the presenting laptop, click every page and run the Pair lab once
- [ ] Record the backup demo video on 14 Dec and test it plays offline
- [ ] Each person answers 5 questions from the Q&A list out loud

## Lines to keep consistent

- The label is "probability the spread converges before stop or timeout", never "probability of profit".
- The research is post-hoc and on train and validation only; the 2024-26 second look is "not a clean test".
- Say "no evidence of model skill", not "the model is useless": the honest claim is about evidence.
