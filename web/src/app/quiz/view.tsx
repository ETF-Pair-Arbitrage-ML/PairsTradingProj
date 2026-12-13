"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { Badge, Card, PageHeader, Segmented } from "@/components/ui";
import { KIND_LABEL, QUESTIONS, SLIDES, STEPS, type Kind, type Question } from "./questions";

type Item = { q: Question; options: string[]; answer: number };
type Phase = "setup" | "play" | "done";
type KindFilter = "all" | Kind;

const LETTERS = ["A", "B", "C", "D"];
const KIND_TONE: Record<Kind, "accent" | "neutral" | "warn"> = { concept: "neutral", ours: "accent", judge: "warn" };

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** Shuffles the options of each question so the answer's position changes every attempt. */
function makeItems(qs: Question[], mix: boolean): Item[] {
  return (mix ? shuffle(qs) : qs).map((q) => {
    const options = shuffle([q.c, ...q.w]);
    return { q, options, answer: options.indexOf(q.c) };
  });
}

function pct(n: number, d: number) {
  return d ? Math.round((n / d) * 100) : 0;
}

export default function View() {
  const [phase, setPhase] = useState<Phase>("setup");
  const [steps, setSteps] = useState<number[]>([]); // empty = all steps
  const [kind, setKind] = useState<KindFilter>("all");
  const [mix, setMix] = useState(true);
  const [items, setItems] = useState<Item[]>([]);
  const [idx, setIdx] = useState(0);
  const [picks, setPicks] = useState<(number | null)[]>([]);

  const pool = useMemo(
    () => QUESTIONS.filter((q) => (steps.length === 0 || steps.includes(q.step)) && (kind === "all" || q.kind === kind)),
    [steps, kind],
  );

  const start = useCallback((qs: Question[], shuffleOrder: boolean) => {
    const it = makeItems(qs, shuffleOrder);
    setItems(it);
    setPicks(it.map(() => null));
    setIdx(0);
    setPhase("play");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const cur = items[idx];
  const picked = picks[idx] ?? null;
  const answered = picked !== null;
  const correctSoFar = picks.filter((p, i) => p !== null && p === items[i].answer).length;
  const answeredSoFar = picks.filter((p) => p !== null).length;

  const choose = useCallback((i: number) => {
    if (phase !== "play" || picks[idx] !== null) return;
    setPicks((p) => { const n = [...p]; n[idx] = i; return n; });
  }, [phase, picks, idx]);

  const next = useCallback(() => {
    if (phase !== "play" || picks[idx] === null) return;
    if (idx + 1 < items.length) setIdx(idx + 1);
    else { setPhase("done"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  }, [phase, picks, idx, items.length]);

  // Keyboard: 1-4 or A-D to answer, Enter or → for next.
  useEffect(() => {
    if (phase !== "play") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const n = "1234".indexOf(k) >= 0 ? "1234".indexOf(k) : "abcd".indexOf(k);
      if (n >= 0 && k.length === 1) { choose(n); return; }
      if (k === "enter" || k === "arrowright") { e.preventDefault(); next(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, choose, next]);

  return (
    <>
      <PageHeader
        eyebrow="Team prep"
        title="Judge prep quiz"
        intro={<>
          {QUESTIONS.length} multiple-choice questions on every concept, decision and number in our presentation, grouped by the
          deck&apos;s 11 steps. Each answer explains why and names the slide to flip back to.
        </>}
      />

      <div className="mx-auto max-w-4xl px-6 py-10">
        {phase === "setup" && (
          <Setup
            steps={steps} setSteps={setSteps} kind={kind} setKind={setKind} mix={mix} setMix={setMix}
            count={pool.length} onStart={() => start(pool, mix)}
          />
        )}

        {phase === "play" && cur && (
          <div>
            <div className="mb-4 flex items-center justify-between gap-4 text-sm">
              <button onClick={() => setPhase("setup")} className="text-muted transition hover:text-fg">← Change sections</button>
              <div className="num text-muted">
                <span className="text-fg">{idx + 1}</span> / {items.length}
                <span className="mx-2 text-faint">·</span>
                <span className="text-pos">{correctSoFar}</span> correct of {answeredSoFar}
              </div>
            </div>
            <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div className="h-full rounded-full bg-[linear-gradient(90deg,#5b8cff,#8b5cf6)]"
                animate={{ width: `${((idx + (answered ? 1 : 0)) / items.length) * 100}%` }} transition={{ duration: 0.4 }} />
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={cur.q.id + idx} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
                <Card className="md:p-8">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold uppercase tracking-[0.14em] text-faint">Step {cur.q.step} · {STEPS[cur.q.step - 1].name}</span>
                    <Badge tone={KIND_TONE[cur.q.kind]}>{KIND_LABEL[cur.q.kind]}</Badge>
                  </div>
                  <h2 className="mt-4 text-xl font-semibold leading-snug tracking-tight md:text-2xl">{cur.q.q}</h2>

                  <div className="mt-6 space-y-2.5">
                    {cur.options.map((o, i) => {
                      const isAns = i === cur.answer;
                      const isPick = i === picked;
                      return (
                        <button key={i} onClick={() => choose(i)} disabled={answered}
                          className={clsx(
                            "flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-[15px] leading-relaxed transition",
                            !answered && "border-line bg-white/[0.02] hover:border-line-strong hover:bg-white/[0.04]",
                            answered && isAns && "border-pos/50 bg-pos/[0.08]",
                            answered && isPick && !isAns && "border-neg/50 bg-neg/[0.08]",
                            answered && !isAns && !isPick && "border-line opacity-50",
                          )}>
                          <span className={clsx(
                            "num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold ring-1 ring-inset",
                            answered && isAns ? "bg-pos/20 text-pos ring-pos/30" : answered && isPick ? "bg-neg/20 text-neg ring-neg/30" : "bg-white/[0.05] text-muted ring-white/10",
                          )}>{answered && isAns ? "✓" : answered && isPick ? "✕" : LETTERS[i]}</span>
                          <span className={clsx(answered && (isAns || isPick) ? "text-fg" : "text-[#c9cdd6]")}>{o}</span>
                        </button>
                      );
                    })}
                  </div>

                  <AnimatePresence>
                    {answered && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.25 }} className="overflow-hidden">
                        <div className={clsx("mt-6 rounded-xl border p-4 pl-5 text-[15px] leading-relaxed", picked === cur.answer ? "border-pos/30 bg-pos/[0.05]" : "border-neg/30 bg-neg/[0.05]")}>
                          <div className={clsx("font-semibold", picked === cur.answer ? "text-pos" : "text-neg")}>{picked === cur.answer ? "Correct" : "Not quite"}</div>
                          <p className="mt-1 text-[#c9cdd6]">{cur.q.why}</p>
                          <div className="mt-3 text-xs text-muted">Flip back to <span className="text-fg">slide {cur.q.slide}: {SLIDES[cur.q.slide]}</span></div>
                        </div>
                        <div className="mt-5 flex items-center justify-between">
                          <span className="hidden text-xs text-faint md:inline">Keys: 1-4 to answer, Enter for next</span>
                          <button onClick={next} className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black transition hover:bg-white/90">
                            {idx + 1 < items.length ? "Next question" : "See results"} <span>→</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        {phase === "done" && (
          <Results items={items} picks={picks}
            onRetryWrong={(qs) => start(qs, true)} onAgain={() => start(items.map((i) => i.q), true)} onSetup={() => setPhase("setup")} />
        )}
      </div>
    </>
  );
}

function Setup({ steps, setSteps, kind, setKind, mix, setMix, count, onStart }: {
  steps: number[]; setSteps: (s: number[]) => void; kind: KindFilter; setKind: (k: KindFilter) => void;
  mix: boolean; setMix: (m: boolean) => void; count: number; onStart: () => void;
}) {
  const toggle = (n: number) => setSteps(steps.includes(n) ? steps.filter((s) => s !== n) : [...steps, n].sort((a, b) => a - b));
  const perStep = (n: number) => QUESTIONS.filter((q) => q.step === n && (kind === "all" || q.kind === kind)).length;
  return (
    <div className="space-y-6">
      <Card className="md:p-8">
        <div className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-faint">1 · Pick sections</div>
            <p className="mt-1 text-sm text-muted">Choose the steps you present, or leave all unselected for the whole deck.</p>
          </div>
          <button onClick={() => setSteps([])} className={clsx("text-sm transition", steps.length ? "text-accent hover:underline" : "text-faint")}>
            {steps.length ? "Clear: use all steps" : "Using all steps"}
          </button>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {STEPS.map((s) => {
            const on = steps.includes(s.n);
            const n = perStep(s.n);
            return (
              <button key={s.n} onClick={() => toggle(s.n)} disabled={n === 0}
                className={clsx(
                  "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition disabled:opacity-40",
                  on ? "border-accent/50 bg-accent/[0.08] text-fg" : "border-line bg-white/[0.02] text-[#c9cdd6] hover:border-line-strong",
                )}>
                <span className="flex items-center gap-3">
                  <span className={clsx("num flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold ring-1 ring-inset",
                    on ? "bg-accent/20 text-accent ring-accent/30" : "bg-white/[0.05] text-muted ring-white/10")}>{s.n}</span>
                  {s.name}
                </span>
                <span className="num text-xs text-faint">{n}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="md:p-8">
        <div className="text-xs font-semibold uppercase tracking-[0.16em] text-faint">2 · Question type</div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Segmented<KindFilter>
            value={kind} onChange={setKind}
            options={[
              { value: "all", label: "All" },
              { value: "concept", label: "Concepts" },
              { value: "ours", label: "Our numbers" },
              { value: "judge", label: "Judge questions" },
            ]}
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={mix} onChange={(e) => setMix(e.target.checked)} className="h-4 w-4 accent-[#5b8cff]" />
            Shuffle question order
          </label>
        </div>
        <ul className="mt-5 grid gap-2 text-sm text-muted md:grid-cols-3">
          <li><span className="text-fg">Concepts</span>: what a term means, in plain English.</li>
          <li><span className="text-fg">Our numbers</span>: our choices and results, checked against the repo.</li>
          <li><span className="text-fg">Judge questions</span>: the &quot;why&quot; questions to expect in Q&amp;A.</li>
        </ul>
      </Card>

      <div className="flex flex-col items-center gap-3 pt-2">
        <button onClick={onStart} disabled={count === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-[15px] font-medium text-black transition hover:bg-white/90 disabled:opacity-40">
          Start quiz · {count} question{count === 1 ? "" : "s"} <span>→</span>
        </button>
        <p className="text-xs text-faint">Answer options are shuffled every attempt. Nothing is saved or sent anywhere.</p>
      </div>
    </div>
  );
}

function Results({ items, picks, onRetryWrong, onAgain, onSetup }: {
  items: Item[]; picks: (number | null)[]; onRetryWrong: (qs: Question[]) => void; onAgain: () => void; onSetup: () => void;
}) {
  const right = items.filter((it, i) => picks[i] === it.answer).length;
  const wrong = items.filter((it, i) => picks[i] !== it.answer);
  const score = pct(right, items.length);
  const verdict = score >= 90 ? "Judge-ready." : score >= 75 ? "Nearly there. Review the misses below." : score >= 50 ? "Solid start. Re-read the slides for your misses." : "Worth another pass through the learning guide.";
  const byStep = STEPS.map((s) => {
    const idxs = items.map((it, i) => (it.q.step === s.n ? i : -1)).filter((i) => i >= 0);
    return { ...s, total: idxs.length, right: idxs.filter((i) => picks[i] === items[i].answer).length };
  }).filter((s) => s.total > 0);

  return (
    <div className="space-y-6">
      <Card className="text-center md:p-10">
        <div className="text-xs font-semibold uppercase tracking-[0.16em] text-faint">Your score</div>
        <div className={clsx("num mt-3 text-6xl font-semibold tracking-tight", score >= 75 ? "text-pos" : score >= 50 ? "text-warn" : "text-neg")}>{score}%</div>
        <div className="num mt-2 text-muted">{right} of {items.length} correct</div>
        <p className="mt-3 text-[15px] text-[#c9cdd6]">{verdict}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {wrong.length > 0 && (
            <button onClick={() => onRetryWrong(wrong.map((w) => w.q))} className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black transition hover:bg-white/90">
              Retry the {wrong.length} I got wrong →
            </button>
          )}
          <button onClick={onAgain} className="rounded-lg border border-line px-4 py-2 text-sm text-fg transition hover:border-line-strong">Retake these {items.length}</button>
          <button onClick={onSetup} className="rounded-lg border border-line px-4 py-2 text-sm text-muted transition hover:text-fg">Choose other sections</button>
        </div>
      </Card>

      {byStep.length > 1 && (
        <Card pad={false} className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Step</th><th className="r">Score</th><th className="w-1/3" /></tr></thead>
            <tbody>
              {byStep.map((s) => {
                const p = pct(s.right, s.total);
                return (
                  <tr key={s.n}>
                    <td><span className="num text-faint">{s.n}</span> <span className="ml-2">{s.name}</span></td>
                    <td className="r num">{s.right} / {s.total}</td>
                    <td>
                      <div className="h-1.5 w-full min-w-24 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className={clsx("h-full rounded-full", p >= 75 ? "bg-pos" : p >= 50 ? "bg-warn" : "bg-neg")} style={{ width: `${p}%` }} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {wrong.length > 0 && (
        <div>
          <h2 className="mb-3 text-lg font-semibold tracking-tight">Review your misses</h2>
          <div className="space-y-3">
            {wrong.map((it) => {
              const i = items.indexOf(it);
              const p = picks[i];
              return (
                <Card key={it.q.id}>
                  <div className="text-xs font-semibold uppercase tracking-[0.14em] text-faint">Step {it.q.step} · slide {it.q.slide}: {SLIDES[it.q.slide]}</div>
                  <div className="mt-2 font-medium">{it.q.q}</div>
                  {p !== null && <div className="mt-2 text-sm text-neg">You said: {it.options[p]}</div>}
                  <div className="mt-1 text-sm text-pos">Answer: {it.q.c}</div>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{it.q.why}</p>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
