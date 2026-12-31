import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Crown,
  Loader2,
  Lock,
  PenTool,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { studyApi } from '../services/api';
import type { FileAttachment, HandwritingGradeResult } from '../types/study';

interface HandwritingGraderProps {
  question: string;
  marks: number;
  markingScheme: string[];
  officialAnswer?: string;
  board?: string;
  subject?: string;
  isPro?: boolean;
  freeScansLeft?: number;
  onConsumeFreeScan?: () => void;
  onOpenPro?: () => void;
  onGraded?: (result: HandwritingGradeResult) => void;
}

export function HandwritingGrader({
  question,
  marks,
  markingScheme,
  officialAnswer,
  board = 'CBSE',
  subject,
  isPro = false,
  freeScansLeft = 1,
  onConsumeFreeScan,
  onOpenPro,
  onGraded,
}: HandwritingGraderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<HandwritingGradeResult | null>(null);

  const canScan = isPro || freeScansLeft > 0;

  const triggerScan = () => {
    if (!canScan) {
      onOpenPro?.();
      return;
    }
    inputRef.current?.click();
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!canScan) {
      onOpenPro?.();
      return;
    }

    if (file.size > 6 * 1024 * 1024) {
      setError('Please pick a photo smaller than 6 MB.');
      return;
    }

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Supported formats: JPG, PNG, or WebP photo of your notebook answer.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const attachment: FileAttachment = {
        name: file.name,
        mimeType: file.type,
        data: dataUrl,
        sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      };
      setPreview(dataUrl);
      setError(null);
      setResult(null);
      setLoading(true);
      try {
        const graded = await studyApi.gradeHandwriting({
          question,
          marks,
          markingScheme,
          officialAnswer,
          board,
          subject,
          attachment,
        });
        setResult({
          ...graded,
          presentationTips: Array.isArray(graded.presentationTips) ? graded.presentationTips : [],
        });
        if (!isPro) {
          onConsumeFreeScan?.();
        }
        onGraded?.(graded);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to grade photo right now. Please try a clearer image.'
        );
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const reset = () => {
    setPreview(null);
    setResult(null);
    setError(null);
    setLoading(false);
  };

  const pct =
    result && result.maxMarks > 0
      ? Math.round((result.marksAwarded / result.maxMarks) * 100)
      : 0;
  const scoreTone =
    pct >= 75
      ? 'text-emerald-700 dark:text-emerald-300'
      : pct >= 40
      ? 'text-amber-700 dark:text-amber-300'
      : 'text-rose-700 dark:text-rose-300';
  const barTone =
    pct >= 75 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-500' : 'bg-rose-500';

  return (
    <div className="mt-3.5 no-print space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={handleFile}
        className="hidden"
      />

      {!loading && !result && (
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={triggerScan}
            className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              canScan
                ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                : 'border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 text-amber-800 dark:text-amber-300'
            }`}
          >
            {canScan ? (
              <Camera className="w-4 h-4 shrink-0" />
            ) : (
              <Lock className="w-4 h-4 shrink-0" />
            )}
            <span>
              {canScan
                ? 'Check Handwritten Answer (Board Examiner)'
                : 'Unlock Unlimited Board Examiner Scans'}
            </span>
          </button>

          {!isPro && (
            <span
              className={`text-[11px] font-semibold ${
                freeScansLeft > 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {freeScansLeft > 0
                ? '1 Free Trial Scan included'
                : 'Free trial used · Pass from ₹99'}
            </span>
          )}
        </div>
      )}

      {loading && (
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 p-4 flex items-center gap-4">
          {preview && (
            <img
              src={preview}
              alt="Uploaded handwritten answer preview"
              className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          )}
          <div className="flex items-center gap-2.5 text-sm font-medium text-indigo-700 dark:text-indigo-300">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Grading strictly with {board} Board Examiner Marking Scheme...</span>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={reset}
            className="underline font-semibold shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {result && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-sm">
          {/* Score Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              {preview && (
                <img
                  src={preview}
                  alt="Graded notebook sheet"
                  className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              )}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  Board Examiner Marking Scheme Breakdown
                </p>
                <p
                  className={`font-mono tabular-nums font-extrabold text-2xl sm:text-3xl ${scoreTone}`}
                >
                  {result.marksAwarded} / {result.maxMarks}
                  <span className="text-sm font-sans font-semibold ml-1.5 opacity-80">Marks</span>
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{result.verdict}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={triggerScan}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {canScan ? (
                  <RotateCcw className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                )}
                <span>{canScan ? 'Re-scan' : 'Scan Again (Pass)'}</span>
              </button>
              <button
                type="button"
                onClick={reset}
                aria-label="Close scorecard"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${barTone}`}
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Step-by-Step Board Marks Breakdown */}
          {result.stepBreakdown.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Step-by-Step Marks Awarded
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                {result.stepBreakdown.map((st, idx) => (
                  <div key={idx} className="p-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white">{st.step}</p>
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {st.comment}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-indigo-600 dark:text-indigo-400 shrink-0 whitespace-nowrap">
                      {st.awarded}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Missing NCERT / Board Keywords (Red Badges) */}
          {result.missingKeywords.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Missing NCERT / Board Keywords</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {result.missingKeywords.map((kw, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Presentation & Diagram Tips */}
          {result.presentationTips && result.presentationTips.length > 0 && (
            <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/70 p-3.5 space-y-1.5">
              <p className="text-xs font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                <PenTool className="w-3.5 h-3.5 shrink-0" />
                <span>Presentation & Diagram Tips to Get Full Marks</span>
              </p>
              <ul className="list-disc list-inside text-xs text-amber-950/85 dark:text-amber-200/90 space-y-1 leading-relaxed">
                {result.presentationTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Strengths */}
          {result.strengths.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>What You Scored Marks For</span>
              </p>
              <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                {result.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Full-Marks Topper Model Answer */}
          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3.5 space-y-1.5">
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Full-Marks Topper Model Answer</span>
            </p>
            <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
              {result.idealAnswer}
            </p>
          </div>

          {result.transcribedText && (
            <details className="text-xs text-slate-500 dark:text-slate-400">
              <summary className="cursor-pointer font-medium hover:text-slate-700 dark:hover:text-slate-200">
                View text read from your photo
              </summary>
              <p className="mt-1.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 whitespace-pre-line text-slate-700 dark:text-slate-300">
                {result.transcribedText}
              </p>
            </details>
          )}

          {!isPro && (
            <div className="rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                  That was your 1 free Board Examiner trial scan!
                </p>
                <p className="text-[11px] text-indigo-800/80 dark:text-indigo-300/85 mt-0.5">
                  Unlock unlimited handwriting scans + Top 30 Most Likely Questions with a one-time Exam Pass.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPro}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Unlock Pass (₹99)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
