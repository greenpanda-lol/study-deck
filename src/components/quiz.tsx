"use client";

import Link from "next/link";
import { useState } from "react";
import type { Quiz as QuizData } from "@/lib/materials";
import { Icon } from "./icons";
import { rich } from "./player";

type Question = QuizData["questions"][number];
type Props = { title: string; questions: Question[]; backHref: string };

export function Quiz({ title, questions, backHref }: Props) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const done = at >= questions.length;
  const q = questions[at];

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.correct) setScore((s) => s + 1);
  };
  const next = () => {
    setAt((n) => n + 1);
    setPicked(null);
  };
  const restart = () => {
    setAt(0);
    setPicked(null);
    setScore(0);
  };

  return (
    <div className="quiz">
      <header className="player-bar">
        <Link className="icon-btn" href={backHref} aria-label="Bezárás"><Icon name="close" /></Link>
        <span className="player-title">{title}</span>
        {!done && <span className="player-count">{at + 1} / {questions.length}</span>}
      </header>
      <div className="player-progress" aria-hidden="true">
        {questions.map((_, i) => (
          <i key={i} style={{ "--p": i < at || done ? 1 : i === at && picked !== null ? 1 : 0 } as React.CSSProperties} />
        ))}
      </div>

      {done ? (
        <div className="quiz-stage">
          <div className="quiz-result">
            <strong>{score} / {questions.length}</strong>
            <p>{score === questions.length ? "Minden kérdés helyes!" : score >= questions.length / 2 ? "Szép munka." : "Gyakorold még egy kicsit."}</p>
            <button type="button" className="btn" onClick={restart}>Újra</button>
          </div>
        </div>
      ) : (
        <div className="quiz-stage">
          <div className="quiz-body" key={at}>
            <h1>{rich(q.question)}</h1>
            <div className="quiz-options">
              {q.options.map((o, i) => (
                <button
                  key={i}
                  type="button"
                  className="quiz-option"
                  data-state={picked === null ? undefined : i === q.correct ? "correct" : i === picked ? "wrong" : "muted"}
                  disabled={picked !== null}
                  onClick={() => pick(i)}
                >
                  {rich(o)}
                </button>
              ))}
            </div>
            {picked !== null && (
              <div className="quiz-feedback" data-correct={picked === q.correct} role="status">
                <p>
                  <Icon name={picked === q.correct ? "check" : "close"} />
                  {picked === q.correct ? "Helyes!" : "Nem jó."}
                  {q.explanation && <span> {rich(q.explanation)}</span>}
                </p>
                <button type="button" className="btn" onClick={next}>{at + 1 < questions.length ? "Következő kérdés" : "Eredmény"}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
