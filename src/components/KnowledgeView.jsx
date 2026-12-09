import React, { useState } from 'react';
import { Bookmark, CheckCircle2, RotateCcw } from 'lucide-react';
import { BloodComponentIllustration } from './BloodIllustrations.jsx';

const CBC_CARDS = [
  { id: 'rbc', abbr: 'RBC', name: 'Red blood cells', summary: 'Carry oxygen from your lungs to the rest of your body.' },
  { id: 'wbc', abbr: 'WBC', name: 'White blood cells', summary: 'Fight infections and other diseases in your body.' },
  { id: 'plt', abbr: 'PLT', name: 'Platelets', summary: 'Stop bleeding by helping your blood to clot.' },
  { id: 'hgb', abbr: 'HGB', name: 'Hemoglobin', summary: 'An iron-rich protein in red blood cells that carries oxygen.' },
  { id: 'hct', abbr: 'HCT', name: 'Hematocrit', summary: 'The amount of whole blood that is made up of red blood cells.' },
  { id: 'mcv', abbr: 'MCV', name: 'Mean corpuscular volume', summary: 'Measures the average size of your red blood cells.' },
];

const QUIZ_QUESTIONS = [
  {
    id: 'q1',
    prompt: 'Which CBC measurement tells you the amount of whole blood made up of red blood cells?',
    options: ['Hemoglobin (HGB)', 'Hematocrit (HCT)', 'Platelets (PLT)'],
    correctIndex: 1,
  },
  {
    id: 'q2',
    prompt: 'Which blood component stops bleeding by helping blood clot?',
    options: ['Platelets (PLT)', 'White blood cells (WBC)', 'Mean corpuscular volume (MCV)'],
    correctIndex: 0,
  },
  {
    id: 'q3',
    prompt: 'What does Mean Corpuscular Volume (MCV) measure?',
    options: [
      'Total number of white cells',
      'Iron-rich protein concentration',
      'The average size of your red blood cells',
    ],
    correctIndex: 2,
  },
  {
    id: 'q4',
    prompt: 'What is the strict safety rule of this RAG tool?',
    options: [
      'It explains lab terms only and never diagnoses',
      'It prescribes iron supplements automatically',
      'It replaces a physician lab review',
    ],
    correctIndex: 0,
  },
];

export function KnowledgeView({ bookmarkedIds, onToggleBookmark, onOpenInExplorer }) {
  const [answers, setAnswers] = useState({});
  const answeredCount = Object.keys(answers).length;
  const correctCount = QUIZ_QUESTIONS.filter((q) => answers[q.id] === q.correctIndex).length;

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Medical Glossary &amp; Knowledge Center
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Study visual blood-component diagrams grounded in MedlinePlus passages and test your understanding
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {CBC_CARDS.map((card) => {
          const bookmarked = bookmarkedIds.includes(card.id);
          return (
            <article
              key={card.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3"
            >
              <BloodComponentIllustration termId={card.id} className="w-full h-32" />
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 text-xs font-mono font-semibold rounded bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                  {card.abbr}
                </span>
                <button
                  type="button"
                  aria-pressed={bookmarked}
                  onClick={() => onToggleBookmark(card.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${
                    bookmarked
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bookmark className="w-3 h-3" />
                  {bookmarked ? '★ Saved' : '☆ Save'}
                </button>
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">{card.name}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 flex-1">{card.summary}</p>
              <button
                type="button"
                onClick={() => onOpenInExplorer(card.id)}
                className="w-full py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Inspect in Explorer
              </button>
            </article>
          );
        })}
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">Quick Self-Check</p>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              CBC Knowledge Check ({correctCount}/{QUIZ_QUESTIONS.length})
            </h2>
          </div>
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={() => setAnswers({})}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Quiz
            </button>
          )}
        </div>

        <div className="quiz-list space-y-3">
          {QUIZ_QUESTIONS.map((q, idx) => {
            const chosen = answers[q.id];
            return (
              <div
                key={q.id}
                className="quiz-card rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5"
              >
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {idx + 1}. {q.prompt}
                </p>
                <div className="flex flex-wrap gap-2">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = chosen === optIdx;
                    const isCorrect = optIdx === q.correctIndex;
                    let classes =
                      'px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ';
                    if (chosen !== undefined && isCorrect) {
                      classes +=
                        'bg-teal-50 dark:bg-teal-950/60 border-teal-600 text-teal-800 dark:text-teal-200';
                    } else if (chosen !== undefined && isSelected) {
                      classes +=
                        'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200';
                    } else {
                      classes +=
                        'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-teal-600';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={classes}
                      >
                        {chosen !== undefined && isCorrect && (
                          <CheckCircle2 className="inline w-3.5 h-3.5 mr-1" />
                        )}
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
