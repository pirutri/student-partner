import React from 'react';
import { Sparkles } from 'lucide-react';
import { useSaarthi } from '../context/SaarthiContext';

interface AskSaarthiButtonProps {
  question: string;
  options?: string[];
  correctAnswer?: string;
  explanation?: string;
  subject?: string;
  chapter?: string;
  promptOverride?: string;
  compact?: boolean;
  className?: string;
  label?: string;
}

export const AskSaarthiButton: React.FC<AskSaarthiButtonProps> = ({
  question,
  options,
  correctAnswer,
  explanation,
  subject,
  chapter,
  promptOverride,
  compact = false,
  className = '',
  label = 'Ask Saarthi AI',
}) => {
  const { askSaarthi } = useSaarthi();

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    askSaarthi({
      question,
      options,
      correctAnswer,
      explanation,
      subject,
      chapter,
      promptOverride,
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`no-print inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:border-indigo-300 font-semibold transition-colors cursor-pointer ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
      } ${className}`}
      title="Get instant step-by-step NCERT explanation in English or Hinglish"
    >
      <Sparkles className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      <span>{label}</span>
    </button>
  );
};
