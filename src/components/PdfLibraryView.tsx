import { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  Flame,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { generateRandomSeed, useProgress } from '../context/ProgressContext';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import { studyApi } from '../services/api';
import type {
  PdfLibraryDocument,
  PdfLibraryType,
  PdfNotesDocument,
  PdfWorksheetDocument,
  StudentProfile,
  VaultItem,
} from '../types/study';
import { smoothScrollToElement } from '../utils/academicEngine';
import { AdSlotBottom, AdSlotMid, AdSlotTop } from './AdSlotBanner';
import { PrintablePdfDocument } from './PrintablePdfDocument';
import { RecommendedBooksCard } from './RecommendedBooksCard';
import { RewardedUnlockCard } from './RewardedUnlockCard';
import { SyllabusBadge } from './SyllabusBadge';
import { WhatsAppShareButton } from './WhatsAppShareButton';

interface PdfLibraryViewProps {
  profile: StudentProfile;
  onSaveToVault: (item: Omit<VaultItem, 'id' | 'createdAt'>) => void;
  onShowToast: (msg: string) => void;
}

const PDF_TYPES: {
  id: PdfLibraryType;
  badge: string;
  title: string;
  desc: string;
  icon: typeof BookOpen;
  accent: string;
}[] = [
  {
    id: 'notes',
    badge: 'Type A',
    title: 'Chapter Master Revision Notes & Formula Sheet PDF',
    desc: 'Complete sub-topic notes, formula table, comparison chart, SVG concept flow map, keywords, and exam traps.',
    icon: BookOpen,
    accent: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'worksheet40',
    badge: 'Type B',
    title: '40-Question Chapter Practice Worksheet + Solutions PDF',
    desc: '14 MCQs + 6 Assertion-Reasoning + 10 Short + 5 Long + 5 Case-Based competency Qs with full final-page solutions.',
    icon: ClipboardList,
    accent: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'top30',
    badge: 'Type C',
    title: 'Top 30 Most Likely Exam Questions & Competency Bank PDF',
    desc: 'Highest-weightage NCERT Exemplar, PYQ-style Assertion-Reasoning, Case-Studies & Long Answers with marking schemes.',
    icon: Flame,
    accent: 'text-amber-600 dark:text-amber-400',
  },
];

export function PdfLibraryView({ profile, onSaveToVault, onShowToast }: PdfLibraryViewProps) {
  const {
    syllabus,
    boards,
    activeSession,
    getSubjects,
    getChapters,
    getDeletedTopics,
    getSubjectEntry,
    normalizeBoard,
  } = useMasterSyllabus();
  const { getSeenQuestions, recordSeenQuestions } = useProgress();

  const [board, setBoard] = useState<string>(normalizeBoard(profile.board));
  const classes = useMemo<string[]>(
    () => syllabus.filter((s) => s.board === board).map((s) => String(s.classLevel)),
    [syllabus, board]
  );
  const [classLevel, setClassLevel] = useState<string>(
    classes.includes(profile.classLevel) ? profile.classLevel : classes[0] || 'Class 10'
  );
  const subjects = useMemo(
    () => getSubjects(board, classLevel),
    [board, classLevel, getSubjects]
  );
  const [subject, setSubject] = useState(subjects[0] || 'Science');
  const chapters = useMemo(
    () => getChapters(board, classLevel, subject),
    [board, classLevel, subject, getChapters]
  );
  const [chapter, setChapter] = useState(chapters[0] || '');
  const deletedTopics = useMemo(
    () => getDeletedTopics(board, classLevel, subject),
    [board, classLevel, subject, getDeletedTopics]
  );
  const activeEntry = useMemo(
    () => getSubjectEntry(board, classLevel, subject),
    [board, classLevel, subject, getSubjectEntry]
  );

  const [pdfType, setPdfType] = useState<PdfLibraryType>('notes');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState<PdfLibraryDocument | null>(null);
  const [showSolutionsPreview, setShowSolutionsPreview] = useState(false);

  const handleBoardChange = (nextBoard: string) => {
    const normBoard = normalizeBoard(nextBoard);
    setBoard(normBoard);
    const nextClasses: string[] = syllabus
      .filter((s) => s.board === normBoard)
      .map((s) => String(s.classLevel));
    const nextClass = nextClasses.includes(classLevel) ? classLevel : nextClasses[0] || 'Class 10';
    setClassLevel(nextClass);
    const nextSubs = getSubjects(normBoard, nextClass);
    const nextSub = nextSubs.includes(subject) ? subject : nextSubs[0] || '';
    setSubject(nextSub);
    setChapter(getChapters(normBoard, nextClass, nextSub)[0] || '');
  };

  const handleClassChange = (nextClass: string) => {
    setClassLevel(nextClass);
    const nextSubs = getSubjects(board, nextClass);
    const nextSub = nextSubs.includes(subject) ? subject : nextSubs[0] || '';
    setSubject(nextSub);
    setChapter(getChapters(board, nextClass, nextSub)[0] || '');
  };

  const handleSubjectChange = (nextSub: string) => {
    setSubject(nextSub);
    setChapter(getChapters(board, classLevel, nextSub)[0] || '');
  };

  const handleGenerate = async () => {
    if (!chapter) {
      setError('Please pick a chapter first.');
      return;
    }
    setLoading(true);
    setError(null);
    setDoc(null);
    setShowSolutionsPreview(false);

    const chapterKey = `${board}::${classLevel}::${subject}::${chapter}`;
    try {
      const result = await studyApi.generatePdfContent({
        pdfType,
        board,
        classLevel,
        subject,
        chapter,
        allowedChapters: chapters,
        deletedTopics,
        seenQuestions: pdfType === 'notes' ? [] : getSeenQuestions(chapterKey),
        randomSeed: generateRandomSeed(),
      });

      if (result.pdfType !== 'notes' && Array.isArray(result.questions)) {
        recordSeenQuestions(
          chapterKey,
          result.questions.map((q) => q.question)
        );
      }

      setDoc(result);
      smoothScrollToElement('pdf-preview-start', 120);
      onShowToast('Questions Ready! Scroll down to solve & earn XP');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'AI servers are busy right now—please tap Generate again in 5 seconds!'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveVault = () => {
    if (!doc) return;
    if (doc.pdfType === 'notes') {
      const notesDoc = doc as PdfNotesDocument;
      onSaveToVault({
        kind: 'cheatsheet',
        title: notesDoc.title,
        subject: notesDoc.meta.subject,
        chapter: notesDoc.meta.chapter,
        classLevel: notesDoc.meta.classLevel,
        cheatSheet: {
          title: notesDoc.title,
          summary: notesDoc.summary,
          formulas: notesDoc.formulaTable.map((f) => ({
            label: f.name,
            expression: f.formulaOrRule,
            usage: `${f.unitOrCondition} · ${f.usage}`,
          })),
          keyDatesAndFacts: notesDoc.conceptHighlights.map((h) => ({
            key: h.heading,
            detail: h.points.join(' • '),
          })),
          definitions: notesDoc.keyTerms.map((k) => ({ term: k.term, meaning: k.definition })),
          memoryTricks: notesDoc.mnemonics,
          examTips: notesDoc.examTraps,
        },
      });
    } else {
      const wsDoc = doc as PdfWorksheetDocument;
      onSaveToVault({
        kind: 'paper',
        title: wsDoc.title,
        subject: wsDoc.meta.subject,
        chapter: wsDoc.meta.chapter,
        classLevel: wsDoc.meta.classLevel,
        paper: {
          title: wsDoc.title,
          durationMinutes: wsDoc.durationMinutes,
          totalMarks: wsDoc.totalMarks,
          generalInstructions: wsDoc.generalInstructions,
          questions: wsDoc.questions,
          meta: wsDoc.meta,
        },
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-6">
      {/* Header */}
      <div className="no-print space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display font-extrabold text-3xl tracking-tight text-slate-900 dark:text-white">
            PDF Library & Generator (Classes 6–12)
          </h1>
          <SyllabusBadge
            session={activeEntry?.session || activeSession}
            isCustom={Boolean(activeEntry?.isCustom)}
          />
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Pick any Board, Class (6–12), Subject & Chapter to instantly build clean, print-ready A4
          PDFs — 100% free with zero watermarks or app clutter.
        </p>
      </div>

      {/* Top Ad Slot */}
      <AdSlotTop />

      {/* Bonus Topper Notes Unlock */}
      <RewardedUnlockCard
        rewardId="topper_notes_pdf"
        title="Bonus Topper Paper & Revision Notes PDF"
        description="Unlock a crisp topper-style summary sheet + formula/keyword map for your selected chapter — free forever."
        unlockedLabel="Generate Topper Notes"
        onUnlockedAction={() => {
          setPdfType('notes');
          void handleGenerate();
        }}
        onShowToast={onShowToast}
      />

      {/* Generator Controls */}
      <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Board
            </label>
            <select
              aria-label="Select PDF board"
              value={board}
              onChange={(e) => handleBoardChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            >
              {boards.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Class
            </label>
            <select
              aria-label="Select PDF class"
              value={classLevel}
              onChange={(e) => handleClassChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            >
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Subject
            </label>
            <select
              aria-label="Select PDF subject"
              value={subject}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Chapter ({chapters.length} official)
            </label>
            <select
              aria-label="Select PDF chapter"
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
            >
              {chapters.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 3 PDF Type Cards */}
        <div className="grid md:grid-cols-3 gap-3.5">
          {PDF_TYPES.map((item) => {
            const Icon = item.icon;
            const active = pdfType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPdfType(item.id)}
                className={`text-left rounded-2xl border p-4 transition-colors cursor-pointer ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/35 ring-1 ring-indigo-500'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${item.accent}`}>
                    {item.badge}
                  </span>
                  <Icon className={`w-4 h-4 ${item.accent}`} />
                </div>
                <p className="mt-2 font-display font-bold text-sm text-slate-900 dark:text-white leading-snug">
                  {item.title}
                </p>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </button>
            );
          })}
        </div>

        {deletedTopics.length > 0 && (
          <p className="text-xs text-rose-700 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/60 rounded-xl px-3.5 py-2">
            <strong>2026–27 Syllabus Lock:</strong> Deleted topics blocked automatically (
            {deletedTopics.slice(0, 4).join(', ')}
            {deletedTopics.length > 4 ? ` +${deletedTopics.length - 4} more` : ''}).
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            100% Free · Unlimited A4 Print-Ready PDFs
          </span>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>
              {loading
                ? pdfType === 'notes'
                  ? 'Building Master Notes PDF...'
                  : pdfType === 'worksheet40'
                  ? 'Generating 40 Questions + Solutions...'
                  : 'Building Top 30 Exam Bank...'
                : `Generate ${pdfType === 'notes' ? 'Notes' : pdfType === 'worksheet40' ? '40-Q Worksheet' : 'Top 30'} PDF`}
            </span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* Mid Ad Slot */}
      <AdSlotMid />

      {/* Print-Only Official A4 Layout */}
      {doc && <PrintablePdfDocument doc={doc} />}

      {/* Live On-Screen Preview */}
      {doc && (
        <div id="pdf-preview-start" className="scroll-mt-20 no-print space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {doc.meta.board} · {doc.meta.classLevel} · {doc.meta.subject} · {doc.meta.session}
                </p>
                <h2 className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white">
                  {doc.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {doc.pdfType === 'notes'
                    ? `${doc.conceptHighlights.length} topic blocks · ${doc.formulaTable.length} formulas · ${doc.keyTerms.length} key terms · Concept flow diagram`
                    : `${doc.questions.length} Questions · ${doc.totalMarks} Marks · Solutions on final print page`}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSaveVault}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <BookmarkPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Save to Vault</span>
                </button>
                <WhatsAppShareButton
                  title={doc.title}
                  subtitle={`${doc.meta.board} ${doc.meta.classLevel} ${doc.meta.subject} (${doc.meta.session})`}
                />
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Print-Ready PDF</span>
                </button>
              </div>
            </div>

            {doc.pdfType === 'notes' ? (
              <NotesPreview doc={doc} />
            ) : (
              <WorksheetPreview
                doc={doc}
                showSolutions={showSolutionsPreview}
                onToggleSolutions={() => setShowSolutionsPreview((s) => !s)}
              />
            )}
          </div>

          {/* Recommended Books Affiliate Card below PDF download */}
          <RecommendedBooksCard
            board={doc.meta.board}
            classLevel={doc.meta.classLevel}
            subject={doc.meta.subject}
          />
        </div>
      )}

      {/* Bottom Ad Slot */}
      <AdSlotBottom />
    </div>
  );
}

function NotesPreview({ doc }: { doc: PdfNotesDocument }) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        {doc.summary}
      </div>

      {/* Flow Steps */}
      {doc.diagramFlowSteps.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
            Concept Flow Map: {doc.diagramTitle}
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {doc.diagramFlowSteps.map((s, i) => (
              <div
                key={i}
                className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-3.5"
              >
                <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  Step {i + 1}: {s.label}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {s.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Topic Highlights */}
      <div className="grid md:grid-cols-2 gap-4">
        {doc.conceptHighlights.map((block, i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
          >
            <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
              {block.heading}
            </h4>
            <ul className="list-disc list-inside text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-1 leading-relaxed">
              {block.points.map((pt, j) => (
                <li key={j}>{pt}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Formula Table */}
      {doc.formulaTable.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[560px]">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                <th className="py-2.5 px-3.5 font-semibold">Formula / Rule</th>
                <th className="py-2.5 px-3.5 font-semibold">Expression</th>
                <th className="py-2.5 px-3.5 font-semibold">Unit / Condition</th>
                <th className="py-2.5 px-3.5 font-semibold">Usage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {doc.formulaTable.map((f, i) => (
                <tr key={i}>
                  <td className="py-2.5 px-3.5 font-semibold text-slate-900 dark:text-white">
                    {f.name}
                  </td>
                  <td className="py-2.5 px-3.5 font-mono text-indigo-700 dark:text-indigo-300">
                    {f.formulaOrRule}
                  </td>
                  <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-400">
                    {f.unitOrCondition}
                  </td>
                  <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-300">{f.usage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Comparison Table */}
      {doc.comparisonTable?.rows?.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
            {doc.comparisonTable.caption}
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[480px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                  {doc.comparisonTable.headers.map((h, i) => (
                    <th key={i} className="py-2.5 px-3.5 font-semibold text-slate-700 dark:text-slate-300">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {doc.comparisonTable.rows.map((r, ri) => (
                  <tr key={ri}>
                    {r.map((cell, ci) => (
                      <td key={ci} className="py-2.5 px-3.5 text-slate-600 dark:text-slate-300">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Key Terms */}
      {doc.keyTerms.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-3">
          {doc.keyTerms.map((k, i) => (
            <div
              key={i}
              className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs sm:text-sm"
            >
              <span className="font-bold text-slate-900 dark:text-white">{k.term}: </span>
              <span className="text-slate-600 dark:text-slate-300">{k.definition}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function WorksheetPreview({
  doc,
  showSolutions,
  onToggleSolutions,
}: {
  doc: PdfWorksheetDocument;
  showSolutions: boolean;
  onToggleSolutions: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          <span>
            Ready to print! Clicking &ldquo;Download Print-Ready PDF&rdquo; puts all solutions on
            the final page(s).
          </span>
        </p>
        <button
          type="button"
          onClick={onToggleSolutions}
          className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
        >
          {showSolutions ? 'Hide Solutions in Preview' : 'Show Solutions in Preview'}
        </button>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[600px] overflow-y-auto pr-1">
        {doc.questions.map((q, idx) => (
          <div key={q.id} className="py-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {q.section} · {q.type}
              </span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
              </span>
            </div>
            {q.casePassage && (
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-600 dark:text-slate-300">
                {q.casePassage}
              </div>
            )}
            <p className="text-sm font-medium text-slate-900 dark:text-white whitespace-pre-line">
              <span className="font-mono text-indigo-600 dark:text-indigo-400 mr-2">
                Q{idx + 1}.
              </span>
              {q.question}
            </p>
            {q.options.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-300 pl-6">
                {q.options.map((opt, oi) => (
                  <div key={oi}>
                    ({String.fromCharCode(97 + oi)}) {opt}
                  </div>
                ))}
              </div>
            )}
            {showSolutions && (
              <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-xs">
                <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                  Answer: {q.options.length > 0 && q.correctIndex >= 0 ? q.options[q.correctIndex] || q.answer : q.answer}
                </p>
                {q.markingScheme.length > 0 && (
                  <ul className="mt-1 list-disc list-inside text-slate-600 dark:text-slate-400 space-y-0.5">
                    {q.markingScheme.map((m, mi) => (
                      <li key={mi}>{m}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
