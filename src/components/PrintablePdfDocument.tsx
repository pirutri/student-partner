import type { PdfLibraryDocument, PdfNotesDocument, PdfWorksheetDocument } from '../types/study';

function PrintableNotesSheet({ doc }: { doc: PdfNotesDocument }) {
  const steps = doc.diagramFlowSteps || [];
  const stepWidth = steps.length > 0 ? Math.min(148, 720 / steps.length - 16) : 130;

  return (
    <div className="print-only print-paper text-black bg-white">
      {/* Official Notes Header */}
      <div className="border-b-2 border-black pb-3 mb-4 text-center">
        <p className="text-[10px] font-bold uppercase tracking-widest">
          Student Partner · Official {doc.meta.session} Master Revision Notes Sheet
        </p>
        <h1 className="text-xl font-bold mt-1">{doc.title}</h1>
        <p className="text-xs mt-0.5">{doc.subtitle}</p>
        <div className="flex justify-between text-[11px] font-semibold mt-2 pt-2 border-t border-black/40">
          <span>
            {doc.meta.board} · {doc.meta.classLevel} · {doc.meta.subject}
          </span>
          <span>Chapter: {doc.meta.chapter}</span>
        </div>
      </div>

      {/* Summary */}
      <div className="border border-black/40 rounded p-3 mb-4 text-xs leading-relaxed">
        <p className="font-bold uppercase tracking-wide text-[10px] mb-1">Chapter Big Picture</p>
        <p>{doc.summary}</p>
      </div>

      {/* Concept Flow SVG Diagram */}
      {steps.length > 0 && (
        <div className="border border-black/40 rounded p-3 mb-4 print-question-item">
          <p className="font-bold text-xs mb-2">
            Concept Flow / Quick Map: {doc.diagramTitle || doc.meta.chapter}
          </p>
          <svg
            viewBox={`0 0 ${Math.max(480, steps.length * (stepWidth + 20))} 104`}
            className="w-full h-auto"
            role="img"
            aria-label={doc.diagramTitle || 'Concept flow diagram'}
          >
            {steps.map((st, idx) => {
              const x = idx * (stepWidth + 20) + 6;
              return (
                <g key={idx}>
                  <rect
                    x={x}
                    y={10}
                    width={stepWidth}
                    height={80}
                    rx={6}
                    fill="#f8fafc"
                    stroke="#0f172a"
                    strokeWidth={1.2}
                  />
                  <text
                    x={x + stepWidth / 2}
                    y={28}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight={700}
                    fill="#0f172a"
                  >
                    {idx + 1}. {st.label.slice(0, 22)}
                  </text>
                  <foreignObject x={x + 6} y={34} width={stepWidth - 12} height={50}>
                    <div
                      style={{
                        fontSize: '7.5px',
                        lineHeight: '1.25',
                        color: '#1e293b',
                        textAlign: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {st.detail}
                    </div>
                  </foreignObject>
                  {idx < steps.length - 1 && (
                    <path
                      d={`M ${x + stepWidth + 2} 50 L ${x + stepWidth + 16} 50 M ${x + stepWidth + 12} 46 L ${x + stepWidth + 17} 50 L ${x + stepWidth + 12} 54`}
                      stroke="#0f172a"
                      strokeWidth={1.3}
                      fill="none"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Concept Highlights */}
      <div className="mb-4">
        <h2 className="text-xs font-bold uppercase border-b border-black pb-1 mb-2">
          1. Complete Topic-Wise Master Notes
        </h2>
        <div className="grid grid-cols-2 gap-3 text-[11px]">
          {doc.conceptHighlights.map((block, i) => (
            <div key={i} className="border border-black/30 rounded p-2.5 print-question-item">
              <p className="font-bold text-[11px] mb-1">{block.heading}</p>
              <ul className="list-disc list-inside space-y-0.5 leading-snug">
                {block.points.map((pt, j) => (
                  <li key={j}>{pt}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Formula / Rules Table */}
      {doc.formulaTable.length > 0 && (
        <div className="mb-4 print-question-item">
          <h2 className="text-xs font-bold uppercase border-b border-black pb-1 mb-2">
            2. Formula, Law & Rule Sheet
          </h2>
          <table className="w-full text-[10.5px] border-collapse border border-black/50">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-black/40 p-1.5 text-left">Formula / Rule</th>
                <th className="border border-black/40 p-1.5 text-left">Expression</th>
                <th className="border border-black/40 p-1.5 text-left">Unit / Condition</th>
                <th className="border border-black/40 p-1.5 text-left">When to Use</th>
              </tr>
            </thead>
            <tbody>
              {doc.formulaTable.map((row, i) => (
                <tr key={i}>
                  <td className="border border-black/40 p-1.5 font-semibold">{row.name}</td>
                  <td className="border border-black/40 p-1.5 font-mono">{row.formulaOrRule}</td>
                  <td className="border border-black/40 p-1.5">{row.unitOrCondition}</td>
                  <td className="border border-black/40 p-1.5">{row.usage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Comparison Table */}
      {doc.comparisonTable?.rows?.length > 0 && (
        <div className="mb-4 print-question-item">
          <h2 className="text-xs font-bold uppercase border-b border-black pb-1 mb-2">
            3. Quick Comparison Table — {doc.comparisonTable.caption}
          </h2>
          <table className="w-full text-[10.5px] border-collapse border border-black/50">
            <thead>
              <tr className="bg-slate-100">
                {doc.comparisonTable.headers.map((h, i) => (
                  <th key={i} className="border border-black/40 p-1.5 text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {doc.comparisonTable.rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((cell, ci) => (
                    <td key={ci} className="border border-black/40 p-1.5">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Key Terms */}
      {doc.keyTerms.length > 0 && (
        <div className="mb-4 print-question-item">
          <h2 className="text-xs font-bold uppercase border-b border-black pb-1 mb-2">
            4. High-Scoring Board Keywords & Definitions
          </h2>
          <div className="grid grid-cols-2 gap-2 text-[10.5px]">
            {doc.keyTerms.map((kt, i) => (
              <div key={i} className="border-b border-dotted border-black/30 pb-1">
                <span className="font-bold">{kt.term}:</span> {kt.definition}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Exam Traps & Mnemonics */}
      <div className="grid grid-cols-2 gap-3 text-[10.5px] print-question-item">
        <div className="border border-black/40 rounded p-2.5">
          <p className="font-bold uppercase text-[10px] mb-1">Common Exam Traps to Avoid</p>
          <ul className="list-disc list-inside space-y-0.5">
            {doc.examTraps.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
        <div className="border border-black/40 rounded p-2.5">
          <p className="font-bold uppercase text-[10px] mb-1">Quick Memory Tricks</p>
          <ul className="list-disc list-inside space-y-0.5">
            {doc.mnemonics.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
      </div>

      <p className="text-center text-[9.5px] mt-4 pt-2 border-t border-black/30">
        Generated free on Student Partner · {doc.meta.board} {doc.meta.classLevel} · Session{' '}
        {doc.meta.session}
      </p>
    </div>
  );
}

function PrintableWorksheetSheet({ doc }: { doc: PdfWorksheetDocument }) {
  const sections = Array.from(new Set(doc.questions.map((q) => q.section)));
  const questionNumberMap = new Map(doc.questions.map((q, i) => [q.id, i + 1]));

  return (
    <div className="print-only print-paper text-black bg-white">
      <div className="border-b-2 border-black pb-3 mb-4 text-center">
        <p className="text-[10px] font-bold uppercase tracking-widest">
          Student Partner · {doc.pdfType === 'worksheet40' ? '40-Question Practice Worksheet' : 'Top 30 Most Likely Exam Bank'} ({doc.meta.session})
        </p>
        <h1 className="text-lg font-bold mt-1">{doc.title}</h1>
        <p className="text-xs mt-0.5">{doc.subtitle}</p>
        <div className="flex justify-between text-[11px] font-semibold mt-2 pt-2 border-t border-black/40">
          <span>Questions: {doc.questions.length} · Time: {doc.durationMinutes} min</span>
          <span>Maximum Marks: {doc.totalMarks}</span>
        </div>
      </div>

      <div className="border border-black/40 rounded p-2.5 mb-4 text-[10.5px]">
        <p className="font-bold mb-1">General Instructions:</p>
        <ol className="list-decimal list-inside space-y-0.5">
          {doc.generalInstructions.map((ins, i) => (
            <li key={i}>{ins}</li>
          ))}
        </ol>
      </div>

      {sections.map((sectionName) => {
        const items = doc.questions.filter((q) => q.section === sectionName);
        return (
          <div key={sectionName} className="mb-4">
            <h2 className="text-xs font-bold uppercase border-b border-black pb-0.5 mb-2">
              {sectionName}
            </h2>
            <div className="space-y-2.5 text-[11px]">
              {items.map((q) => {
                const qNum = questionNumberMap.get(q.id) || 0;
                return (
                  <div key={q.id} className="print-question-item">
                    {q.casePassage && (
                      <div className="border border-black/30 bg-slate-50 p-2 mb-1 text-[10.5px] leading-snug">
                        <span className="font-bold">Case Passage: </span>
                        {q.casePassage}
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <p className="whitespace-pre-line leading-snug flex-1">
                        <span className="font-bold mr-1">Q{qNum}.</span>
                        {q.question}
                      </p>
                      <span className="font-mono text-[10px] font-bold shrink-0">[{q.marks}m]</span>
                    </div>
                    {q.options.length > 0 && (
                      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 mt-1 pl-5 text-[10.5px]">
                        {q.options.map((opt, oi) => (
                          <div key={oi}>
                            ({String.fromCharCode(97 + oi)}) {opt}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Answer Key & Detailed Solutions on Separate Final Page(s) */}
      <div className="print-break-before pt-2">
        <div className="border-b-2 border-black pb-2 mb-3 text-center">
          <p className="text-[10px] font-bold uppercase tracking-widest">
            Official Answer Key & Detailed Step-by-Step Solutions
          </p>
          <h2 className="text-base font-bold mt-0.5">{doc.title}</h2>
        </div>

        <div className="space-y-2 text-[10.5px]">
          {doc.questions.map((q) => {
            const qNum = questionNumberMap.get(q.id) || 0;
            const correctAns =
              q.options.length > 0 && q.correctIndex >= 0
                ? `(${String.fromCharCode(97 + q.correctIndex)}) ${q.options[q.correctIndex] || q.answer}`
                : q.answer;
            return (
              <div key={q.id} className="print-question-item border-b border-dotted border-black/30 pb-1.5">
                <p className="font-bold">
                  Q{qNum}. <span className="font-normal">[{q.marks}m · {q.type}]</span> — {correctAns}
                </p>
                {q.markingScheme.length > 0 && (
                  <ul className="list-disc list-inside pl-3 text-[10px] mt-0.5 space-y-0.5">
                    {q.markingScheme.map((ms, mi) => (
                      <li key={mi}>{ms}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function PrintablePdfDocument({ doc }: { doc: PdfLibraryDocument }) {
  if (doc.pdfType === 'notes') {
    return <PrintableNotesSheet doc={doc} />;
  }
  return <PrintableWorksheetSheet doc={doc} />;
}
