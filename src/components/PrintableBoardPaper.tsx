export interface PrintableQuestion {
  qNo: number;
  section: string;
  type: string;
  marks: number;
  casePassage?: string;
  question: string;
  options: string[];
  correctAnswer: string;
  markingScheme: string[];
}

export interface PrintableBoardPaperProps {
  board: string;
  classLevel: string;
  subject: string;
  title: string;
  year?: string;
  totalMarks: number;
  durationMinutes: number;
  generalInstructions: string[];
  questions: PrintableQuestion[];
}

export function PrintableBoardPaper({
  board,
  classLevel,
  subject,
  title,
  year = '2026-27',
  totalMarks,
  durationMinutes,
  generalInstructions,
  questions,
}: PrintableBoardPaperProps) {
  const groupedSections: { section: string; items: PrintableQuestion[] }[] = [];
  for (const q of questions) {
    const existing = groupedSections.find((g) => g.section === q.section);
    if (existing) existing.items.push(q);
    else groupedSections.push({ section: q.section, items: [q] });
  }

  return (
    <div className="hidden print-only bg-white text-black font-serif leading-relaxed text-[11pt]">
      {/* Official Exam Header */}
      <div className="border-b-2 border-black pb-3 mb-4">
        <div className="flex items-start justify-between text-[9pt] mb-2 font-sans">
          <span>Series: SP/{year}</span>
          <span>Roll No.: ____________________</span>
        </div>
        <p className="text-center font-sans text-[10pt] font-bold uppercase tracking-widest">
          {board} — Sample Question Paper ({year})
        </p>
        <h1 className="text-center text-[15pt] font-bold mt-1">{title}</h1>
        <p className="text-center text-[10.5pt] font-semibold mt-0.5">
          {classLevel} · Subject: {subject}
        </p>
        <div className="flex items-center justify-between text-[10pt] font-bold mt-3 pt-2 border-t border-black font-sans">
          <span>Time Allowed: {durationMinutes} Minutes</span>
          <span>Maximum Marks: {totalMarks}</span>
        </div>
      </div>

      {/* General Instructions */}
      <div className="mb-4 pb-3 border-b border-black text-[9.5pt]">
        <p className="font-bold uppercase tracking-wide font-sans mb-1">General Instructions:</p>
        <ol className="list-decimal list-inside space-y-0.5">
          {generalInstructions.map((ins, i) => (
            <li key={i}>{ins}</li>
          ))}
        </ol>
      </div>

      {/* Question Paper Sections */}
      <div className="space-y-4">
        {groupedSections.map((group) => (
          <div key={group.section}>
            <h2 className="text-center font-sans font-bold text-[10.5pt] uppercase tracking-wider border-y border-black py-1 mb-3 bg-slate-100">
              {group.section}
            </h2>
            <div className="space-y-3">
              {group.items.map((q) => (
                <div key={q.qNo} className="print-question-item">
                  {q.casePassage && (
                    <div className="border border-black/60 p-2.5 mb-2 text-[9.5pt] italic bg-slate-50">
                      <span className="font-sans font-bold not-italic">Read the passage: </span>
                      {q.casePassage}
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-4">
                    <p className="whitespace-pre-line">
                      <span className="font-bold mr-1.5">Q{q.qNo}.</span>
                      {q.question}
                    </p>
                    <span className="font-sans font-bold text-[9.5pt] shrink-0">[{q.marks}]</span>
                  </div>
                  {q.options.length > 0 && (
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1 mt-1.5 pl-6 text-[10pt]">
                      {q.options.map((opt, oi) => (
                        <p key={oi}>
                          ({String.fromCharCode(97 + oi)}) {opt}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="text-center font-sans text-[9pt] italic mt-8 pt-3 border-t border-black/50">
        *** End of Question Paper — Official Marking Scheme begins on the next page ***
      </p>

      {/* Marking Scheme Answer Key on Final Page(s) */}
      <div className="print-break-before">
        <div className="border-b-2 border-black pb-2 mb-4">
          <p className="text-center font-sans text-[9.5pt] font-bold uppercase tracking-widest">
            {board} Official Marking Scheme & Answer Key ({year})
          </p>
          <h2 className="text-center text-[13pt] font-bold mt-0.5">{title}</h2>
          <p className="text-center text-[9.5pt] font-sans mt-0.5">
            {classLevel} · {subject} · Total Marks: {totalMarks}
          </p>
        </div>

        <table className="w-full border-collapse text-[9.5pt]">
          <thead>
            <tr className="border-y border-black bg-slate-100 font-sans text-left">
              <th className="py-1.5 px-2 w-12">Q.No</th>
              <th className="py-1.5 px-2 w-24">Section / Type</th>
              <th className="py-1.5 px-2">Expected Answer & Value Points</th>
              <th className="py-1.5 px-2 w-12 text-right">Marks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/40">
            {questions.map((q) => (
              <tr key={`key-${q.qNo}`} className="print-question-item align-top">
                <td className="py-2 px-2 font-bold">Q{q.qNo}</td>
                <td className="py-2 px-2 text-[8.5pt] font-sans">
                  {q.section}
                  <br />
                  {q.type}
                </td>
                <td className="py-2 px-2">
                  <p className="font-semibold whitespace-pre-line">{q.correctAnswer}</p>
                  {q.markingScheme.length > 0 && (
                    <ul className="list-disc list-inside text-[8.5pt] mt-1 space-y-0.5">
                      {q.markingScheme.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="py-2 px-2 text-right font-sans font-bold">{q.marks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
