# ETF Pairs Arbitrage: Presenter Script

25 Dec 2026 · Lincoln You (Tech Lead), with Lincoln's Claude

All 41 slides take about 20 minutes, including a 2-minute demo, plus 5 minutes of Q&A. Plan to skip the seven slides marked "can skip" (3, 9, 12, 15, 20, 28, 32), which brings the talk to about 18:10.

The full words for every slide are in `docs/slides/Full_Presenter_Script.docx`, which follows the submitted deck slide by slide. The deck's own speaker notes are the older wording, so read from the Word script. This page is the running order, the demo and the backup plan. The team decides who presents which steps.

## Time per step

Each step is a natural hand-over point between speakers.

| Step | Slides | Full | With skips |
| --- | --- | --- | --- |
| Opening (title, problem, roadmap) | 1-3 | 0:45 | 0:30 |
| 1. Problem and goal | 4-5 | 1:20 | 1:20 |
| 2. Data and safeguards | 6-8 | 1:30 | 1:30 |
| 3. Grouping similar ETFs | 9-12 | 1:15 | 0:45 |
| 4. Pair selection | 13-15 | 1:10 | 0:55 |
| 5. Trading rules and backtester | 16-17 | 1:10 | 1:10 |
| 6. Baseline backtest | 18-20 | 1:10 | 0:55 |
| 7. ML trade filter | 21-26 | 2:55 | 2:55 |
| 8. Final test | 27-29 | 1:10 | 0:55 |
| 9. Diagnose and optimise | 30-35 | 2:45 | 2:25 |
| 10. Live demo | 36 | 2:00 | 2:00 |
| 11. Learnings and next steps | 37-40 | 2:20 | 2:20 |
| Thank you and questions | 41 | 0:30 | 0:30 |
| Total |  | 20:00 | 18:10 |

## Running order

The deck walks through the method in 11 steps. The script says each slide's key finding out loud, in plain words.

| Slide | Step | Title | Time |
| --- | --- | --- | --- |
| 1 |  | Title | 0:15 |
| 2 |  | Problem statement | 0:15 |
| 3 |  | Our approach in 11 steps | 0:15 (can skip) |
| 4 | 1 | The trade we automate | 0:45 |
| 5 | 1 | Why these pairs move together | 0:35 |
| 6 | 2 | ETF universe | 0:25 |
| 7 | 2 | Rolling windows | 0:30 |
| 8 | 2 | Safeguards against fooling ourselves | 0:35 |
| 9 | 3 | Returns, not prices | 0:15 (can skip) |
| 10 | 3 | PCA fingerprints | 0:20 |
| 11 | 3 | OPTICS clusters | 0:25 |
| 12 | 3 | Choosing the clustering method | 0:15 (can skip) |
| 13 | 4 | Why cluster first | 0:25 |
| 14 | 4 | The four-rule screen | 0:30 |
| 15 | 4 | Rejecting opposite-moving pairs | 0:15 (can skip) |
| 16 | 5 | Trading rules and costs | 0:35 |
| 17 | 5 | Two real trades | 0:35 |
| 18 | 6 | Before any ML | 0:30 |
| 19 | 6 | How trades end | 0:25 |
| 20 | 6 | Sensitivity to costs | 0:15 (can skip) |
| 21 | 7 | Why machine learning | 0:30 |
| 22 | 7 | Models we tried | 0:25 |
| 23 | 7 | Picking the threshold | 0:30 |
| 24 | 7 | With and without the filter | 0:35 |
| 25 | 7 | Is it skill or luck? | 0:30 |
| 26 | 7 | What the model used | 0:25 |
| 27 | 8 | Final test results | 0:30 |
| 28 | 8 | The test over time | 0:15 (can skip) |
| 29 | 8 | Is any of it more than luck? | 0:25 |
| 30 | 9 | Where the edge dies | 0:30 |
| 31 | 9 | Gap size against fees | 0:25 |
| 32 | 9 | Tuning the trading rules | 0:20 (can skip) |
| 33 | 9 | 87 configurations, picked on train | 0:30 |
| 34 | 9 | What helped and what hurt | 0:35 |
| 35 | 9 | Cost-aware entry across all periods | 0:25 |
| 36 | 10 | Live demo | 2:00 |
| 37 | 11 | What we learned | 0:35 |
| 38 | 11 | Obstacles we hit | 0:35 |
| 39 | 11 | Limitations | 0:30 |
| 40 | 11 | Business use and next steps | 0:40 |
| 41 |  | Thank you and questions | 0:30 |

## Live demo walkthrough (2 minutes, pairs-trading-proj.vercel.app)

1. **Overview (0:00-0:15).** Point at the headline result. Say: "This page has the main results. The site reads the same saved files as our slides, so the numbers match."
2. **Universe (0:15-0:35).** The window slider starts at W19. Drag it fully left to W01. Say: "Each dot is one ETF, coloured by its cluster. Grey dots don't fit any group, so we never pair them."
3. **Pair explorer (0:35-1:05).** It opens on window W19, EEM / IEMG. Say: "This is one pair. The prices are on top and the z-score is below, with the lines for entry, exit and stop. Each marker is a trade from the backtest. This pair passed every rule, but then the two funds drifted apart and hit the stop in April 2021."
4. **Backtest (1:05-1:25).** Choose the final test and switch from 1x to 2x costs. Say: "Here's every strategy side by side. When I double the costs, cointegration only goes from a gain of 1.55% to a loss of 14.37%."
5. **Pair lab (1:25-2:00).** Keep the default EEM / FXI and run it. Say: "This page is live. You can test any two ETFs with our exact rules. In this trade the gap closed, but we still lost $3.75. One fund moves much less than the other, so equal dollars on each side don't fully cancel out. Behind the site is a documented API with clear errors and health checks."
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
- [ ] Record the backup demo video, if that is not done yet, and test it plays offline
- [ ] Each person answers 5 questions from the Q&A list out loud

## Lines to keep consistent

- The model gives "the probability that the gap closes in time", never "the probability of profit".
- The research is post-hoc and on train and validation only; the 2024-26 second look is "not a clean test".
- Say "no evidence of model skill", not "the model is useless": the honest claim is about evidence.
- Some submitted slides have wording to be careful with (5, 13 and 14, 17, 32, 34, 35, 37). The Word script lists them under "Slides where you should follow the script, not the slide".
