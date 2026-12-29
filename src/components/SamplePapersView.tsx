import { useMemo, useState } from 'react';
import { ArrowLeft, BookmarkPlus, Printer } from 'lucide-react';
import { SAMPLE_PAPERS } from '../data/curriculum';
import type { SamplePaper, VaultItem } from '../types/study';

interface SamplePapersViewProps {
  onSaveToVault: (item: Omit<VaultItem, 'id' | 'createdAt'>) => void;
}

export function SamplePapersView({ onSaveToVault }: SamplePapersViewProps) {
  const [boardFilter, setBoardFilter] = useState('All');
  const [classFilter, setClassFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [activePaper, setActivePaper] = useState<SamplePaper | null>(null);
  const [showAnswers, setShowAnswers] = useState<Record<string, boolean>>({});
  const [showAllAnswers, setShowAllAnswers] = useState(false);

  const boards = ['All', 'CBSE', 'ICSE', 'JEE Foundation'];
  const classes = ['All', 'Class 9', 'Class 10', 'Class 12'];
  const subjects = ['All', 'Science', 'Mathematics', 'Physics', 'Chemistry'];

  const filtered = useMemo(() => {
    return SAMPLE_PAPERS.filter((p) => {
      if (boardFilter !== 'All' && p.board !== boardFilter) return false;
      if (classFilter !== 'All' && p.classLevel !== classFilter) return false;
      if (subjectFilter !== 'All' && p.subject !== subjectFilter) return false;
      return true;
    });
  }, [boardFilter, classFilter, subjectFilter]);

  if (activePaper) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 no-print">
          <button
            type="button"
            onClick={() => {
              setActivePaper(null);
              setShowAllAnswers(false);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Hub</span>
          </button>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                onSaveToVault({
                  kind: 'paper',
                  title: activePaper.title,
                  subject: activePaper.subject,
                  chapter: activePaper.yearTag,
                  classLevel: activePaper.classLevel,
                  paper: {
                    title: activePaper.title,
                    durationMinutes: activePaper.durationMinutes,
                    totalMarks: activePaper.totalMarks,
                    generalInstructions: [activePaper.blueprintSummary],
                    questions: activePaper.questions,
                  },
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <BookmarkPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAllAnswers((s) => !s)}
              className="px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {showAllAnswers ? 'Hide Answers' : 'Show Answer Key'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 print-paper">
          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
            {activePaper.board} · {activePaper.classLevel} · {activePaper.subject} ·{' '}
            {activePaper.yearTag}
          </p>
          <h1 className="mt-1 font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {activePaper.title}
          </h1>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Total Marks: {activePaper.totalMarks} · Duration: {activePaper.durationMinutes} min
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {activePaper.blueprintSummary}
          </p>

          <div className="mt-6 divide-y divide-slate-200 dark:divide-slate-800">
            {activePaper.questions.map((q, idx) => {
              const revealed = showAllAnswers || Boolean(showAnswers[q.id]);
              return (
                <div key={q.id} className="py-5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {q.section} · {q.type} · {q.difficulty}
                    </span>
                    <span className="font-mono tabular-nums font-medium">
                      {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                    </span>
                  </div>
                  {q.casePassage && (
                    <div className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {q.casePassage}
                    </div>
                  )}
                  <p className="mt-2.5 text-sm sm:text-base font-medium text-slate-900 dark:text-white whitespace-pre-line leading-relaxed">
                    Q{idx + 1}. {q.question}
                  </p>
                  {q.options.length > 0 && (
                    <ul className="mt-3 grid sm:grid-cols-2 gap-2 text-sm text-slate-700 dark:text-slate-300">
                      {q.options.map((o, oi) => (
                        <li
                          key={oi}
                          className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                        >
                          <span className="font-mono text-xs mr-2 opacity-70">
                            ({String.fromCharCode(97 + oi)})
                          </span>
                          {o}
                        </li>
                      ))}
                    </ul>
                  )}

                  {!revealed && (
                    <button
                      type="button"
                      onClick={() => setShowAnswers((s) => ({ ...s, [q.id]: true }))}
                      className="mt-3 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer no-print"
                    >
                      Show Marking Scheme
                    </button>
                  )}

                  {revealed && (
                    <div className="mt-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-sm">
                      <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                        Model Answer
                      </p>
                      <p className="mt-1 text-slate-700 dark:text-slate-200 leading-relaxed">
                        {q.answer}
                      </p>
                      <ul className="mt-2 list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-0.5">
                        {q.markingScheme.map((m, mi) => (
                          <li key={mi}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-3xl tracking-tight text-slate-900 dark:text-white">
          Sample Paper Hub
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Filterable library of blueprint-accurate board and foundation papers with marking schemes.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <select
          aria-label="Filter by board"
          value={boardFilter}
          onChange={(e) => setBoardFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 min-h-[40px]"
        >
          {boards.map((b) => (
            <option key={b} value={b}>
              {b === 'All' ? 'All Boards / Exams' : b}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by class"
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 min-h-[40px]"
        >
          {classes.map((c) => (
            <option key={c} value={c}>
              {c === 'All' ? 'All Classes' : c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by subject"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-800 dark:text-slate-100 min-h-[40px]"
        >
          {subjects.map((s) => (
            <option key={s} value={s}>
              {s === 'All' ? 'All Subjects' : s}
            </option>
          ))}
        </select>

        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums ml-auto">
          {filtered.length} paper{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No sample papers match those filters yet. Try resetting a filter above.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((paper) => (
            <button
              key={paper.id}
              type="button"
              onClick={() => setActivePaper(paper)}
              className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500 p-6 flex flex-col transition-colors cursor-pointer"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {paper.board} · {paper.classLevel} · {paper.subject}
              </p>
              <h2 className="mt-2 font-display font-bold text-lg text-slate-900 dark:text-white leading-snug">
                {paper.title}
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed flex-1">
                {paper.blueprintSummary}
              </p>
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                <span>
                  {paper.totalMarks} marks · {paper.durationMinutes} min
                </span>
                <span className="font-sans font-semibold text-indigo-600 dark:text-indigo-400">
                  Open Paper
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
