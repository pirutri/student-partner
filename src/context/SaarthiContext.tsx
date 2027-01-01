import React, { createContext, useContext, useState, useCallback } from 'react';

export interface SaarthiPromptRequest {
  id: number;
  message: string;
  questionContext?: string;
  subject?: string;
  chapter?: string;
  autoSend?: boolean;
}

interface SaarthiContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  pendingPrompt: SaarthiPromptRequest | null;
  askSaarthi: (opts: {
    question: string;
    options?: string[];
    correctAnswer?: string;
    explanation?: string;
    subject?: string;
    chapter?: string;
    promptOverride?: string;
  }) => void;
  openSaarthiWithPrompt: (message: string) => void;
  clearPendingPrompt: () => void;
}

const SaarthiContext = createContext<SaarthiContextValue | null>(null);

export const SaarthiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<SaarthiPromptRequest | null>(null);

  const askSaarthi = useCallback(
    ({
      question,
      options,
      correctAnswer,
      explanation,
      subject,
      chapter,
      promptOverride,
    }: {
      question: string;
      options?: string[];
      correctAnswer?: string;
      explanation?: string;
      subject?: string;
      chapter?: string;
      promptOverride?: string;
    }) => {
      const ctxParts = [`Question: ${question}`];
      if (options && options.length > 0) {
        ctxParts.push(
          `Options:\n${options.map((opt, idx) => `${String.fromCharCode(65 + idx)}) ${opt}`).join('\n')}`
        );
      }
      if (correctAnswer) ctxParts.push(`Expected/Correct Answer: ${correctAnswer}`);
      if (explanation) ctxParts.push(`Reference Note: ${explanation}`);
      if (subject) ctxParts.push(`Subject: ${subject}`);
      if (chapter) ctxParts.push(`Chapter: ${chapter}`);

      const msg =
        promptOverride ||
        `Please explain this question step-by-step using NCERT concepts, highlight key board exam keywords, and show how to write a full-marks answer: "${question.slice(0, 140)}${question.length > 140 ? '…' : ''}"`;

      setPendingPrompt({
        id: Date.now(),
        message: msg,
        questionContext: ctxParts.join('\n'),
        subject,
        chapter,
        autoSend: true,
      });
      setIsOpen(true);
    },
    []
  );

  const openSaarthiWithPrompt = useCallback((message: string) => {
    setPendingPrompt({
      id: Date.now(),
      message,
      autoSend: true,
    });
    setIsOpen(true);
  }, []);

  const clearPendingPrompt = useCallback(() => {
    setPendingPrompt(null);
  }, []);

  return (
    <SaarthiContext.Provider
      value={{
        isOpen,
        setIsOpen,
        pendingPrompt,
        askSaarthi,
        openSaarthiWithPrompt,
        clearPendingPrompt,
      }}
    >
      {children}
    </SaarthiContext.Provider>
  );
};

export function useSaarthi(): SaarthiContextValue {
  const ctx = useContext(SaarthiContext);
  if (!ctx) {
    throw new Error('useSaarthi must be used inside SaarthiProvider');
  }
  return ctx;
}
