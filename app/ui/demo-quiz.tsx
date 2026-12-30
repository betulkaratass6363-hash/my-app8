"use client";

import { useId, useState } from "react";
import type { PracticeQuestion } from "@/lib/demo-syllabi";
import styles from "./course-workspace.module.css";

export function DemoQuiz({ questions }: { questions: PracticeQuestion[] }) {
  const id = useId();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const score = questions.filter((question, index) => answers[index] === question.correct).length;

  return (
    <section className="portal-card" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Kendini dene</h2>
      <p className="portal-meta">{questions.length} soruluk alıştırma · Ders notuna etkisi yok</p>
      <form className={`portal-form ${styles.quiz}`} onSubmit={(event) => {
        event.preventDefault();
        if (Object.keys(answers).length === questions.length) setChecked(true);
      }}>
        {questions.map((question, index) => {
          const correct = answers[index] === question.correct;
          return (
            <fieldset className={styles.question} key={question.prompt} disabled={checked}>
              <legend>{index + 1}. {question.prompt}</legend>
              {question.choices.map((choice, option) => (
                <label key={choice} className={styles.choice}>
                  <input type="radio" name={`${id}-question-${index}`} required
                    checked={answers[index] === option}
                    onChange={() => setAnswers({ ...answers, [index]: option })} />
                  {choice}
                </label>
              ))}
              {checked && (
                <p className={`portal-notice ${correct ? "" : "portal-error"}`}>
                  <strong>{correct ? "Doğru." : "Yanlış."}</strong> {question.explanation}
                </p>
              )}
            </fieldset>
          );
        })}
        {checked ? (
          <>
            <p role="status" className="portal-notice">Sonuç · {score}/{questions.length} doğru</p>
            <button type="button" onClick={() => { setAnswers({}); setChecked(false); }}>Tekrar dene</button>
          </>
        ) : <button>Cevapları kontrol et</button>}
      </form>
    </section>
  );
}
