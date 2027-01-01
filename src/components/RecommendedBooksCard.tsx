import { BookOpen, ExternalLink } from 'lucide-react';
import { getActiveAcademicSession } from '../utils/academicEngine';

interface RecommendedBooksCardProps {
  board?: string;
  classLevel?: string;
  subject?: string;
  className?: string;
}

const AFFILIATE_TAG = 'studentpartner-21';

function buildAmazonSearchUrl(query: string): string {
  const params = new URLSearchParams({
    k: query,
    tag: AFFILIATE_TAG,
  });
  return `https://www.amazon.in/s?${params.toString()}`;
}

export function RecommendedBooksCard({
  board = 'CBSE',
  classLevel = 'Class 10',
  subject = 'Science',
  className = '',
}: RecommendedBooksCardProps) {
  const shortBoard = board.includes('Bihar') ? 'BSEB Bihar Board' : board;
  const session = getActiveAcademicSession();
  const examYear = (Number(session.slice(0, 4)) || 2026) + 1;
  const books = [
    {
      title: `Oswaal ${shortBoard} ${classLevel} ${subject} Question Bank (${examYear})`,
      subtitle: 'Chapterwise solved papers, competency MCQs & topper answers',
      badge: 'Topper Choice',
      url: buildAmazonSearchUrl(`Oswaal ${shortBoard} ${classLevel} ${subject} Question Bank ${examYear}`),
    },
    {
      title: `Educart ${shortBoard} ${classLevel} ${subject} Sample Papers (${examYear})`,
      subtitle: 'Full 80-mark mock sets with step-by-step board marking schemes',
      badge: 'Best Practice',
      url: buildAmazonSearchUrl(`Educart ${shortBoard} ${classLevel} ${subject} Sample Papers ${examYear}`),
    },
    {
      title: `NCERT Exemplar & ${classLevel} ${subject} Reference Book`,
      subtitle: 'Essential HOTS, Assertion-Reasoning & lab activity problems',
      badge: 'Must-Have',
      url: buildAmazonSearchUrl(`NCERT Exemplar ${classLevel} ${subject} Latest Edition`),
    },
  ];

  return (
    <section
      aria-label={`Amazon Recommended ${examYear} Exam Books`}
      className={`no-print rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-5 sm:p-6 space-y-4 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
          <div>
            <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
              Amazon Recommended {examYear} Exam Books
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Handpicked {shortBoard} {classLevel} {subject} study guides for {session} exams
            </p>
          </div>
        </div>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Affiliate links
        </span>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        {books.map((book) => (
          <a
            key={book.title}
            href={book.url}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-400 dark:hover:border-amber-600 p-4 flex flex-col justify-between gap-3 transition-colors group"
          >
            <div>
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                {book.badge}
              </span>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                {book.title}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {book.subtitle}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 group-hover:underline">
              <span>View on Amazon.in</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </a>
        ))}
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Disclosure: As an Amazon Associate, Student Partner may earn a small commission from
        qualifying purchases at no extra cost to you — keeping all papers & PDFs free.
      </p>
    </section>
  );
}
