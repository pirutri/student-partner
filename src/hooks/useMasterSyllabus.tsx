import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_SYLLABUS_SESSION,
  MASTER_BOARDS,
  MASTER_CLASSES,
  getMasterChapters,
  getMasterDeletedTopics,
  getMasterSubjectEntry,
  getMasterSubjects,
  mergeMasterWithCustom,
  normalizeBoardName,
  type BoardClassEntry,
  type CustomSyllabusStore,
  type MasterSubjectSyllabus,
  type SyllabusBoard,
} from '../data/masterSyllabus';
import { getActiveAcademicSession } from '../utils/academicEngine';
import { studyApi } from '../services/api';

interface MasterSyllabusContextValue {
  syllabus: BoardClassEntry[];
  customStore: CustomSyllabusStore | null;
  activeSession: string;
  boards: SyllabusBoard[];
  classes: string[];
  isLoaded: boolean;
  normalizeBoard: (board: string) => SyllabusBoard;
  getSubjects: (board: string, classLevel: string) => string[];
  getChapters: (board: string, classLevel: string, subject: string) => string[];
  getDeletedTopics: (board: string, classLevel: string, subject: string) => string[];
  getSubjectEntry: (
    board: string,
    classLevel: string,
    subject: string
  ) => MasterSubjectSyllabus | undefined;
  applyCustomStore: (store: CustomSyllabusStore) => void;
  refreshCustomSyllabus: () => Promise<void>;
}

const MasterSyllabusContext = createContext<MasterSyllabusContextValue | null>(null);

export function MasterSyllabusProvider({ children }: { children: ReactNode }) {
  const [customStore, setCustomStore] = useState<CustomSyllabusStore | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const refreshCustomSyllabus = useCallback(async () => {
    try {
      const store = await studyApi.fetchCustomSyllabus();
      setCustomStore(store);
    } catch {
      // Fall back gracefully to bundled 2026-27 master syllabus if offline
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshCustomSyllabus();
  }, [refreshCustomSyllabus]);

  const applyCustomStore = useCallback((store: CustomSyllabusStore) => {
    setCustomStore(store);
    setIsLoaded(true);
  }, []);

  const syllabus = useMemo(() => mergeMasterWithCustom(customStore), [customStore]);

  const dynamicSession = getActiveAcademicSession();
  const activeSession =
    customStore && Object.keys(customStore.overrides || {}).length > 0 && customStore.activeSession
      ? customStore.activeSession
      : dynamicSession || DEFAULT_SYLLABUS_SESSION;

  const value = useMemo<MasterSyllabusContextValue>(
    () => ({
      syllabus,
      customStore,
      activeSession,
      boards: MASTER_BOARDS,
      classes: [...MASTER_CLASSES],
      isLoaded,
      normalizeBoard: normalizeBoardName,
      getSubjects: (board: string, classLevel: string) =>
        getMasterSubjects(syllabus, board, classLevel),
      getChapters: (board: string, classLevel: string, subject: string) =>
        getMasterChapters(syllabus, board, classLevel, subject),
      getDeletedTopics: (board: string, classLevel: string, subject: string) =>
        getMasterDeletedTopics(syllabus, board, classLevel, subject),
      getSubjectEntry: (board: string, classLevel: string, subject: string) =>
        getMasterSubjectEntry(syllabus, board, classLevel, subject),
      applyCustomStore,
      refreshCustomSyllabus,
    }),
    [syllabus, customStore, activeSession, isLoaded, applyCustomStore, refreshCustomSyllabus]
  );

  return (
    <MasterSyllabusContext.Provider value={value}>
      {children}
    </MasterSyllabusContext.Provider>
  );
}

export function useMasterSyllabus(): MasterSyllabusContextValue {
  const ctx = useContext(MasterSyllabusContext);
  if (!ctx) {
    throw new Error('useMasterSyllabus must be used inside MasterSyllabusProvider');
  }
  return ctx;
}
