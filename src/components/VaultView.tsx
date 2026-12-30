import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  FileText,
  FolderOpen,
  Lock,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { MissedQuestion, StudentProfile, VaultItem } from '../types/study';

const FREE_VAULT_LIMIT = 10;
const WEAK_SPOTS_TAB = 'Weak Spots';

interface VaultViewProps {
  profile: StudentProfile;
  items: VaultItem[];
  weakSpots: MissedQuestion[];
  onSaveNote: (item: Omit<VaultItem, 'id' | 'createdAt'>) => void;
  onDelete: (id: string) => void;
  onClearWeakSpot: (id: string) => void;
  onOpenCoach: () => void;
  onOpenPro: () => void;
}

export function VaultView({
  profile,
  items,
  weakSpots,
  onSaveNote,
  onDelete,
  onClearWeakSpot,
  onOpenCoach,
  onOpenPro,
}: VaultViewProps) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [selected, setSelected] = useState<VaultItem | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('Science');
  const [newChapter, setNewChapter] = useState('');
  const [newBody, setNewBody] = useState('');

  const subjects = useMemo(() => {
    const s = new Set(items.map((i) => i.subject));
    return ['All', WEAK_SPOTS_TAB, ...Array.from(s)];
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (subjectFilter !== 'All' && subjectFilter !== WEAK_SPOTS_TAB && item.subject !== subjectFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.chapter.toLowerCase().includes(q) ||
        (item.contentText || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, subjectFilter]);

  const filteredWeakSpots = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return weakSpots;
    return weakSpots.filter(
      (m) =>
        m.question.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.topic.toLowerCase().includes(q) ||
        m.correctAnswer.toLowerCase().includes(q)
    );
  }, [weakSpots, search]);

  const atFreeLimit = !profile.isPro && items.length >= FREE_VAULT_LIMIT;

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (atFreeLimit) {
      onOpenPro();
      return;
    }
    if (!newTitle.trim() || !newBody.trim()) return;
    onSaveNote({
      kind: 'note',
      title: newTitle.trim(),
      subject: newSubject,
      chapter: newChapter.trim() || 'General',
      classLevel: profile.classLevel,
      contentText: newBody.trim(),
    });
    setNewTitle('');
    setNewChapter('');
    setNewBody('');
    setShowAdd(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="font-display font-extrabold text-3xl tracking-tight text-slate-900 dark:text-white">
            AI Study Vault
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {profile.isPro
              ? `${items.length} items organized across subject folders · Unlimited Pro storage.`
              : `${items.length} / ${FREE_VAULT_LIMIT} free items saved · Upgrade to Pro for unlimited folders.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => (atFreeLimit ? onOpenPro() : setShowAdd((s) => !s))}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          {atFreeLimit ? <Lock className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{atFreeLimit ? 'Unlock Unlimited Vault' : 'New Quick Note'}</span>
        </button>
      </div>

      {/* Add Note Form */}
      {showAdd && (
        <form
          onSubmit={handleCreateNote}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4 no-print"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Add study note to vault
            </h2>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Note title"
              required
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Subject (e.g., Physics)"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={newChapter}
              onChange={(e) => setNewChapter(e.target.value)}
              placeholder="Chapter"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <textarea
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            rows={4}
            required
            placeholder="Write formulas, definitions, or revision notes..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="px-5 py-2.5 min-h-[42px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
          >
            Save to Vault
          </button>
        </form>
      )}

      {/* Search & Folder Tabs */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center no-print">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, chapters, cheat sheets..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white min-h-[42px]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {subjects.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSubjectFilter(sub)}
              className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
                subjectFilter === sub
                  ? sub === WEAK_SPOTS_TAB
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {sub === WEAK_SPOTS_TAB ? `Weak Spots (${weakSpots.length})` : sub}
            </button>
          ))}
        </div>
      </div>

      {/* Weak Spots Tab Content */}
      {subjectFilter === WEAK_SPOTS_TAB ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Saved Weak Spots ({weakSpots.length})
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Every question you miss is automatically saved here so you can re-practice the
                  exact wrong questions in Coach (Pro).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCoach}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              <span>Practice in Coach (Pro)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {filteredWeakSpots.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No weak spots saved yet. Missed questions from Rapid Fire, Generator, and the Live
              Demo will automatically appear here.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredWeakSpots.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                        {m.subject} · {m.topic} · Missed {m.attempts}×
                      </p>
                      <button
                        type="button"
                        onClick={() => onClearWeakSpot(m.id)}
                        className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                        aria-label="Remove weak spot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white whitespace-pre-line">
                      {m.question}
                    </p>
                  </div>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                    Answer: {m.correctAnswer}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
      /* Items Grid + Preview */
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3 no-print">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No saved items match your search.
            </div>
          ) : (
            filtered.map((item) => {
              const active = selected?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className={`w-full text-left rounded-2xl border p-4 transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.subject} · {item.chapter} ·{' '}
                      {item.kind === 'paper'
                        ? 'Paper'
                        : item.kind === 'cheatsheet'
                        ? 'Cheat Sheet'
                        : 'Note'}
                    </p>
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.id);
                        if (selected?.id === item.id) setSelected(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.stopPropagation();
                          onDelete(item.id);
                          if (selected?.id === item.id) setSelected(null);
                        }
                      }}
                      className="text-slate-400 hover:text-rose-500 p-1"
                      aria-label="Delete saved item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-sm sm:text-base text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7">
          {!selected ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center no-print">
              <FolderOpen className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Select any saved note, cheat sheet, or question paper to preview or print it.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 print-paper space-y-5">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                    {selected.subject} · {selected.chapter} · {selected.classLevel}
                  </p>
                  <h2 className="mt-1 font-display font-bold text-2xl text-slate-900 dark:text-white">
                    {selected.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer no-print shrink-0"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print</span>
                </button>
              </div>

              {selected.contentText && (
                <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed font-mono">
                  {selected.contentText}
                </p>
              )}

              {selected.cheatSheet && (
                <div className="space-y-4 text-sm">
                  <p className="text-slate-600 dark:text-slate-300">
                    {selected.cheatSheet.summary}
                  </p>
                  {selected.cheatSheet.formulas.length > 0 && (
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white mb-2">
                        Formulas
                      </h3>
                      <ul className="space-y-1.5">
                        {selected.cheatSheet.formulas.map((f, i) => (
                          <li key={i} className="font-mono text-xs sm:text-sm text-indigo-700 dark:text-indigo-300">
                            {f.label}: {f.expression}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {selected.cheatSheet.definitions.length > 0 && (
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white mb-2">
                        Definitions
                      </h3>
                      <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                        {selected.cheatSheet.definitions.map((d, i) => (
                          <li key={i}>
                            <strong>{d.term}:</strong> {d.meaning}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {selected.paper && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selected.paper.questions.map((q, idx) => (
                    <div key={q.id} className="py-4 first:pt-0 text-sm">
                      <p className="text-xs text-slate-500">
                        Q{idx + 1} · {q.type} · {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                      </p>
                      <p className="mt-1 font-medium text-slate-900 dark:text-white whitespace-pre-line">
                        {q.question}
                      </p>
                      <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
                        Answer: {q.answer}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Subtle Empty State Hint if unused */}
      {subjectFilter !== WEAK_SPOTS_TAB && items.length === 0 && !showAdd && (
        <div className="text-center py-6 text-slate-500 dark:text-slate-400 text-sm flex items-center justify-center gap-2">
          <FileText className="w-4 h-4" />
          <span>Save generated questions or cheat sheets here anytime.</span>
        </div>
      )}
    </div>
  );
}
