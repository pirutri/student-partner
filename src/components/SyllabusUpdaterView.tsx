import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileUp,
  Loader2,
  Lock,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CustomSyllabusOverride } from '../data/masterSyllabus';
import { useMasterSyllabus } from '../hooks/useMasterSyllabus';
import { studyApi } from '../services/api';
import type { FileAttachment } from '../types/study';
import { SyllabusBadge } from './SyllabusBadge';

interface SyllabusUpdaterViewProps {
  onBack: () => void;
  onShowToast: (msg: string) => void;
}

export function SyllabusUpdaterView({ onBack, onShowToast }: SyllabusUpdaterViewProps) {
  const {
    boards,
    classes,
    customStore,
    activeSession,
    getSubjects,
    applyCustomStore,
  } = useMasterSyllabus();

  // Admin auth token stays strictly in React memory (never persisted in browser storage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [usingEnvPassword, setUsingEnvPassword] = useState<boolean>(false);
  const [passcode, setPasscode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Form state
  const [board, setBoard] = useState<string>(boards[0] || 'CBSE');
  const [classLevel, setClassLevel] = useState<string>('Class 9');
  const subjectOptions = useMemo(() => getSubjects(board, classLevel), [getSubjects, board, classLevel]);
  const [subjectChoice, setSubjectChoice] = useState<string>(subjectOptions[0] || 'Science');
  const [customSubjectName, setCustomSubjectName] = useState<string>('');
  const [session, setSession] = useState<string>('2027-28');
  const [rawText, setRawText] = useState<string>('');
  const [attachment, setAttachment] = useState<FileAttachment | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<CustomSyllabusOverride | null>(null);
  const [revertingKey, setRevertingKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const effectiveSubject =
    subjectChoice === '__custom__' ? customSubjectName.trim() : subjectChoice;

  const overridesList = useMemo(() => {
    const entries = Object.values(customStore?.overrides || {});
    return entries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [customStore]);

  const handleBoardChange = (nextBoard: string) => {
    setBoard(nextBoard);
    const nextSubs = getSubjects(nextBoard, classLevel);
    if (nextSubs.length > 0 && subjectChoice !== '__custom__' && !nextSubs.includes(subjectChoice)) {
      setSubjectChoice(nextSubs[0]);
    }
  };

  const handleClassChange = (nextClass: string) => {
    setClassLevel(nextClass);
    const nextSubs = getSubjects(board, nextClass);
    if (nextSubs.length > 0 && subjectChoice !== '__custom__' && !nextSubs.includes(subjectChoice)) {
      setSubjectChoice(nextSubs[0]);
    }
  };

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setAuthError('Enter your admin PIN to unlock the updater.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await studyApi.verifySyllabusAdmin(passcode.trim());
      setAdminToken(res.token);
      setUsingEnvPassword(res.usingEnvPassword);
      setPasscode('');
      onShowToast('Syllabus Updater unlocked');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid passcode.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLock = () => {
    setAdminToken(null);
    setLastSaved(null);
    setSaveError(null);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setSaveError('Please choose a PDF or image smaller than 10 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      const sizeLabel =
        file.size >= 1024 * 1024
          ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`;
      setAttachment({
        data: base64,
        mimeType: file.type || 'application/pdf',
        name: file.name,
        sizeLabel,
      });
      setSaveError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAutoConvert = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    if (!effectiveSubject) {
      setSaveError('Please choose or enter a subject name.');
      return;
    }
    if (!rawText.trim() && !attachment) {
      setSaveError('Paste the syllabus chapter list or attach a PDF / image first.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const res = await studyApi.autoConvertSyllabus(adminToken, {
        board,
        classLevel,
        subject: effectiveSubject,
        session: session.trim() || '2027-28',
        rawText: rawText.trim(),
        attachment,
      });
      applyCustomStore(res.store);
      setLastSaved(res.override);
      setRawText('');
      setAttachment(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onShowToast(`Saved ${res.override.chapters.length} chapters for ${res.override.subject}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to convert and save syllabus.';
      setSaveError(msg);
      if (msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('expired')) {
        setAdminToken(null);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRevert = async (key: string) => {
    if (!adminToken) return;
    setRevertingKey(key);
    try {
      const res = await studyApi.deleteCustomSyllabus(adminToken, key);
      applyCustomStore(res.store);
      if (lastSaved?.key === key) setLastSaved(null);
      onShowToast('Reverted to 2026-27 default syllabus');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not revert syllabus override.';
      setSaveError(msg);
      if (msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('expired')) {
        setAdminToken(null);
      }
    } finally {
      setRevertingKey(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Workspace</span>
        </button>

        <div className="flex items-center gap-3">
          <SyllabusBadge session={activeSession} isCustom={overridesList.length > 0} />
          {adminToken && (
            <button
              type="button"
              onClick={handleLock}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock</span>
            </button>
          )}
        </div>
      </div>

      <div>
        <h1 className="font-display font-extrabold text-3xl tracking-tight text-slate-900 dark:text-white">
          Future Syllabus Auto-Updater
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Paste any future board syllabus text (2027-28+) or upload a syllabus PDF/image. Chapters
          and deleted topics are automatically structured and saved so every dropdown and AI
          question prompt updates immediately.
        </p>
      </div>

      {!adminToken ? (
        <form
          onSubmit={handleUnlock}
          className="max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 space-y-4"
        >
          <div className="flex items-center gap-2.5 text-slate-900 dark:text-white">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg leading-tight">Admin Verification</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Protected by server-side passcode check
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="syllabus-admin-pin"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Passcode / PIN
            </label>
            <input
              id="syllabus-admin-pin"
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter passcode"
              autoComplete="current-password"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {authError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{authError}</p>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {authLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            <span>{authLoading ? 'Verifying...' : 'Unlock Syllabus Updater'}</span>
          </button>
        </form>
      ) : (
        <div className="space-y-6">
          {!usingEnvPassword && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
              Currently using the fallback PIN. Set an <strong>ADMIN_PASSWORD</strong> secret in
              your hosting settings before sharing this link publicly.
            </div>
          )}

          <form
            onSubmit={handleAutoConvert}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 space-y-5"
          >
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Board
                </label>
                <select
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
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Class
                </label>
                <select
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
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Subject
                </label>
                <select
                  value={subjectChoice}
                  onChange={(e) => setSubjectChoice(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
                >
                  {subjectOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  <option value="__custom__">+ Custom Subject...</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Academic Session
                </label>
                <input
                  type="text"
                  value={session}
                  onChange={(e) => setSession(e.target.value)}
                  placeholder="2027-28"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
                />
              </div>
            </div>

            {subjectChoice === '__custom__' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Custom Subject Name
                </label>
                <input
                  type="text"
                  value={customSubjectName}
                  onChange={(e) => setCustomSubjectName(e.target.value)}
                  placeholder="e.g., Applied Mathematics"
                  className="w-full sm:max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="raw-syllabus-text"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Paste Future Syllabus PDF Text or Chapter List
              </label>
              <textarea
                id="raw-syllabus-text"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={9}
                placeholder={`Paste raw official syllabus text here. For example:\n\nChapter 1: Real Numbers\nChapter 2: Polynomials\n...\nDeleted Topics:\n- Euclid's Division Lemma\n- Geometrical Constructions`}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FileUp className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Attach Syllabus PDF / Image (optional)</span>
                </button>
                {attachment && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 px-3 py-1.5 rounded-lg">
                    <span className="truncate max-w-[180px]">{attachment.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachment(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      aria-label="Remove attachment"
                      className="hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{saving ? 'Converting & Saving...' : 'Auto-Convert & Save'}</span>
              </button>
            </div>

            {saveError && (
              <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{saveError}</p>
            )}
          </form>

          {lastSaved && (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <h3 className="font-display font-bold text-lg">
                    Live Updated: {lastSaved.board} · {lastSaved.classLevel} · {lastSaved.subject} (
                    {lastSaved.session})
                  </h3>
                </div>
                <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                  {lastSaved.chapters.length} chapters saved
                </span>
              </div>

              <div className="grid md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 mb-2">
                    Active Chapters
                  </p>
                  <ul className="space-y-1 text-slate-700 dark:text-slate-200 text-xs sm:text-sm">
                    {lastSaved.chapters.map((ch, i) => (
                      <li key={ch} className="flex gap-2">
                        <span className="font-mono text-slate-400 w-5 shrink-0">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span>{ch}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 mb-2">
                    Blocked / Deleted Topics ({lastSaved.deletedTopics.length})
                  </p>
                  {lastSaved.deletedTopics.length > 0 ? (
                    <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                      {lastSaved.deletedTopics.map((topic) => (
                        <li key={topic}>{topic}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No deleted topics listed for this update.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  Active Live Overrides ({overridesList.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Saved updates automatically override the default 2026-27 syllabus across every
                  screen and AI prompt.
                </p>
              </div>
            </div>

            {overridesList.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No custom overrides yet. All classes and boards are using the built-in 2026-27
                Official Syllabus.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {overridesList.map((ov) => (
                  <div
                    key={ov.key}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {ov.board} · {ov.classLevel} · {ov.subject}{' '}
                        <span className="text-indigo-600 dark:text-indigo-400 font-mono text-xs">
                          ({ov.session})
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {ov.chapters.length} chapters · {ov.deletedTopics.length} deleted topics
                        blocked · Updated {new Date(ov.updatedAt).toLocaleDateString()}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={revertingKey === ov.key}
                      onClick={() => handleRevert(ov.key)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-60 cursor-pointer self-start sm:self-auto whitespace-nowrap"
                    >
                      {revertingKey === ov.key ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : ov.chapters.length > 0 ? (
                        <RotateCcw className="w-3.5 h-3.5" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>Revert to 2026-27 Default</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
