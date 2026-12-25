# ETF Pairs Arbitrage: Presenter Script

25 Dec 2026 · Lincoln You (Tech Lead), with Lincoln's Claude

The talk takes about 19 minutes, including a 2-minute demo, plus 5 minutes of Q&A. You present 33 slides. The other 8 (9, 12, 15, 20, 26, 28, 29 and 32) are hidden: Slide Show skips them, and typing the slide number opens one during questions. If you are running late, skip slides 33 and 38, which saves about a minute.

The full words for every slide are in `docs/slides/Full_Presenter_Script.docx` and, word for word the same, in the deck's speaker notes. Both come from `docs/slides/speaker_script.json`. This page is the running order, the demo and the backup plan. The team decides who presents which steps.

## Time per step

Each step is a natural hand-over point between speakers.

| Step | Slides | Time |
| --- | --- | --- |
| Opening (title, problem, approach) | 1-3 | 0:55 |
| 1. Problem and goal | 4-5 | 1:25 |
| 2. Data and safeguards | 6-8 | 1:35 |
| 3. Grouping similar ETFs | 9-12 | 0:50 |
| 4. Pair selection | 13-15 | 0:55 |
| 5. Trading rules and backtester | 16-17 | 1:10 |
| 6. Baseline backtest | 18-20 | 1:00 |
| 7. ML trade filter | 21-26 | 2:50 |
| 8. Final test | 27-29 | 0:35 |
| 9. Diagnose and optimise | 30-35 | 2:50 |
| 10. Live demo | 36 | 2:00 |
| 11. Learnings and next steps | 37-40 | 2:15 |
| Thank you and questions | 41 | 0:35 |

## Running order

Each slide makes one point, in the pale-blue box, and the script says that point out loud.

| Slide | Step | Title | Time |
| --- | --- | --- | --- |
| 1 |  | Title | 0:15 |
| 2 |  | Problem statement | 0:15 |
| 3 |  | Our approach in four parts | 0:25 |
| 4 | 1 | The trade we automate | 0:50 |
| 5 | 1 | Why these pairs move together | 0:35 |
| 6 | 2 | 100 ETFs to choose from | 0:25 |
| 7 | 2 | Pick, trade, repeat | 0:30 |
| 8 | 2 | How we kept the test fair | 0:40 |
| 9 | 3 | Daily moves, not prices | 0:25 (hidden) |
| 10 | 3 | What moves these ETFs | 0:25 |
| 11 | 3 | Groups of similar ETFs | 0:25 |
| 12 | 3 | Why we chose OPTICS | 0:25 (hidden) |
| 13 | 4 | Why we group first | 0:25 |
| 14 | 4 | Four rules to pick a pair | 0:30 |
| 15 | 4 | Pairs that move in opposite directions | 0:30 (hidden) |
| 16 | 5 | Trading rules and costs | 0:35 |
| 17 | 5 | Two example trades | 0:35 |
| 18 | 6 | Results before machine learning | 0:35 |
| 19 | 6 | How the trades end | 0:25 |
| 20 | 6 | What happens when costs double | 0:20 (hidden) |
| 21 | 7 | The job for machine learning | 0:25 |
| 22 | 7 | The models we tried | 0:35 |
| 23 | 7 | Avoiding a lucky pick | 0:35 |
| 24 | 7 | Did the filter help? | 0:40 |
| 25 | 7 | Skill or luck? | 0:35 |
| 26 | 7 | What the model looked at | 0:30 (hidden) |
| 27 | 8 | The final test | 0:35 |
| 28 | 8 | The final test over time | 0:25 (hidden) |
| 29 | 8 | Could it be luck? | 0:35 (hidden) |
| 30 | 9 | Where the money goes | 0:35 |
| 31 | 9 | Only big gaps pay | 0:30 |
| 32 | 9 | Changing the trading rules | 0:25 (hidden) |
| 33 | 9 | We tried 87 ideas | 0:35 |
| 34 | 9 | What helped and what hurt | 0:40 |
| 35 | 9 | Big gaps only, in every period | 0:30 |
| 36 | 10 | Live demo | 2:00 |
| 37 | 11 | What we learned | 0:35 |
| 38 | 11 | Problems we ran into | 0:35 |
| 39 | 11 | Limitations | 0:30 |
| 40 | 11 | Business use and next steps | 0:35 |
| 41 |  | Thank you and questions | 0:35 |

## Live demo walkthrough (2 minutes, pairs-trading-proj.vercel.app)

1. **Overview (0:00-0:15).** Point at the headline result. Say: "This page has the main results. The site reads the same saved files as our slides, so the numbers match."
2. **Universe (0:15-0:35).** The round slider starts at W19. Drag it fully left to W01. Say: "Each dot is one ETF, coloured by its group. Grey dots don't fit any group, so we never pair them."
3. **Pair explorer (0:35-1:05).** It opens on round W19, EEM / IEMG. Say: "This is one pair. The prices are on top and the z-score is below, with the lines for enter, exit and stop. Each marker is a trade from the backtest. This pair passed every rule, but then the two funds drifted apart and hit the stop in April 2021."
4. **Backtest (1:05-1:25).** Choose the final test and switch from 1x to 2x costs. Say: "Here's every strategy side by side. When I double the costs, cointegration only goes from a gain of 1.55% to a loss of 14.37%."
5. **Pair lab (1:25-2:00).** Keep the default EEM / FXI and run it. Say: "This page is live. You can test any two ETFs with our exact rules. In this trade the gap closed, but we still lost $3.75. One fund moves much less than the other, so equal dollars on each side don't fully cancel out. Behind the site is a documented API with error handling and health checks."
6. **Only if ahead of time (+20 s).** Open pairslab-engine.onrender.com/docs and show the endpoint list.

## Backup plan if the site fails

- **Before the talk:** open the site and the engine's /docs page 10 minutes early. The free engine server sleeps when idle and takes up to a minute to wake. Keep the backup video in a third tab.
- **If the site has not loaded within 30 seconds:** switch to the backup video (`demo_backup.mp4`; see `docs/DEPLOY_AND_DEMO.md`) and narrate over it. The older Streamlit app (pairstradingproject-nus-ml.streamlit.app) is a second fallback with the same results pages.
- **If the video also fails:** stay on slide 36 and talk through slides 4 and 17 (the pair, and the two example trades), which show the same things as the pair explorer. Then go straight to slide 37.
- **If only the engine is down:** the results pages still work, because they read saved files. Skip the Pair lab and say the live engine is waking up.

## Q&A: where to flip back to

| Topic | Slides to flip back to |
| --- | --- |
| The trade, the data, the rules and the costs | 4 to 8, 16, 17 |
| How we group ETFs and pick pairs | 9 (hidden), 10, 11, 12 (hidden), 13, 14, 15 (hidden) |
| Results before machine learning, and costs | 18, 19, 20 (hidden) |
| The machine learning filter | 21 to 25, 26 (hidden) |
| The final test, and whether it is luck | 27, 28 (hidden), 29 (hidden) |
| What we tried afterwards | 30, 31, 32 (hidden), 33 to 35 |
| The website and API | 36 |

Agree before the talk who takes each topic, ideally whoever presented those slides.

The 21 likely questions with prepared answers are in the Learning Guide, under "Likely judge questions, with answers".

## Rehearsal checklist

- [ ] Agree who presents which steps (see "Time per step"), then each presenter reads the Learning Guide chapters for their slides
- [ ] Full run-through with a timer; target 19 minutes, and never over 20
- [ ] Practise the hand-offs between speakers
- [ ] Open the live site (pairs-trading-proj.vercel.app) on the presenting laptop, click every page and run the Pair lab once
- [ ] Record the backup demo video, if that is not done yet, and test it plays offline
- [ ] Each person answers 5 questions from the Q&A list out loud

## Lines to keep consistent

- The model gives "the probability that the gap closes in time", never "the probability of profit".
- The 2024-26 second look on slide 35 is "not a clean test".
- Say "we found no evidence of skill", not "the model is useless": the honest claim is about evidence.
