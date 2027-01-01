import { useEffect, useState } from 'react';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { DashboardView } from './components/DashboardView';
import { FloatingMentorWidget } from './components/FloatingMentorWidget';
import { GeneratorView } from './components/GeneratorView';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/Modals';
import { InAppBrowserBanner } from './components/InAppBrowserBanner';
import { OfflineBanner } from './components/PWAInstallButton';
import { PdfLibraryView } from './components/PdfLibraryView';
import { PracticeView } from './components/PracticeView';
import { SamplePapersView } from './components/SamplePapersView';
import { SyllabusUpdaterView } from './components/SyllabusUpdaterView';
import { TopNav, WorkspaceQuickBar } from './components/TopNav';
import { VaultView } from './components/VaultView';
import { ProgressProvider } from './context/ProgressContext';
import { SaarthiProvider } from './context/SaarthiContext';
import { MasterSyllabusProvider } from './hooks/useMasterSyllabus';
import { useStudyStore } from './hooks/useStudyStore';
import type { AppView } from './types/study';

function getInitialView(): AppView {
  if (typeof window !== 'undefined' && window.location.pathname === '/syllabus-updater') {
    return 'syllabus-updater';
  }
  return 'landing';
}

function AppShell() {
  const store = useStudyStore();
  const [view, setView] = useState<AppView>(getInitialView);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showReadyBanner, setShowReadyBanner] = useState(false);

  useEffect(() => {
    const handlePopState = () => {
      if (window.location.pathname === '/syllabus-updater') {
        setView('syllabus-updater');
      } else {
        setView((prev) => (prev === 'syllabus-updater' ? 'dashboard' : prev));
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (next: AppView) => {
    setView(next);
    if (next === 'syllabus-updater') {
      if (window.location.pathname !== '/syllabus-updater') {
        window.history.pushState({}, '', '/syllabus-updater');
      }
    } else if (window.location.pathname === '/syllabus-updater') {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartStudying = (classLevel: string, board: string) => {
    store.updateClassAndBoard(classLevel, board);
    setShowReadyBanner(true);
    setView('dashboard');
    if (window.location.pathname === '/syllabus-updater') {
      window.history.pushState({}, '', '/');
    }
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <InAppBrowserBanner />
      <TopNav
        view={view}
        onNavigate={navigate}
        isSignedIn={store.profile.isSignedIn}
        onOpenAuth={() => setShowAuthModal(true)}
      />

      {view !== 'landing' && view !== 'syllabus-updater' && (
        <WorkspaceQuickBar
          xp={store.profile.xp}
          streakDays={store.profile.streakDays}
          isDark={store.isDark}
          onToggleDark={store.toggleDarkMode}
          onBackToLanding={() => navigate('landing')}
          classLevel={store.profile.classLevel}
          board={store.profile.board}
        />
      )}

      <main className="flex-1">
        {view === 'landing' && (
          <LandingPage
            isDark={store.isDark}
            onToggleDark={store.toggleDarkMode}
            initialBoard={store.profile.board}
            initialClass={store.profile.classLevel}
            onStartStudying={handleStartStudying}
            onNavigate={navigate}
            onOpenAuth={() => setShowAuthModal(true)}
            onRecordQuestionAttempt={store.recordQuestionAttempt}
            onShowToast={store.showToast}
          />
        )}

        {view === 'dashboard' && (
          <DashboardView
            profile={store.profile}
            accuracy={store.accuracy}
            missedCount={store.weakSpots.length}
            missedQuestions={store.weakSpots}
            vaultCount={store.vault.length}
            showReadyBanner={showReadyBanner}
            onDismissReadyBanner={() => setShowReadyBanner(false)}
            onNavigate={navigate}
            onUpdateClassBoard={store.updateClassAndBoard}
            onPomodoroComplete={store.recordFocusSessionComplete}
            onShowToast={store.showToast}
          />
        )}

        {(view === 'generator' || view === 'cheatsheet' || view === 'mock') && (
          <GeneratorView
            key={view}
            initialTab={
              view === 'cheatsheet' ? 'cheatsheet' : view === 'mock' ? 'mock' : 'questions'
            }
            profile={store.profile}
            onConsumeGeneration={store.consumeGeneration}
            onConsumeFreeScan={store.consumeHandwritingScan}
            onRecordQuestionAttempt={store.recordQuestionAttempt}
            onSaveToVault={store.saveToVault}
            onShowToast={store.showToast}
          />
        )}

        {(view === 'practice' || view === 'coach') && (
          <PracticeView
            key={view}
            initialTab={view === 'coach' ? 'coach' : 'rapid'}
            profile={store.profile}
            missedQuestions={store.weakSpots}
            onRecordQuestionAttempt={store.recordQuestionAttempt}
            onRecordRapidFireScore={store.recordRapidFireScore}
            onClearMissed={store.clearMissedQuestion}
            onShowToast={store.showToast}
          />
        )}

        {view === 'papers' && (
          <SamplePapersView
            profile={store.profile}
            onConsumeFreeScan={store.consumeHandwritingScan}
            onSaveToVault={store.saveToVault}
            onRecordQuestionAttempt={store.recordQuestionAttempt}
            onShowToast={store.showToast}
          />
        )}

        {view === 'pdf-library' && (
          <PdfLibraryView
            profile={store.profile}
            onSaveToVault={store.saveToVault}
            onShowToast={store.showToast}
          />
        )}

        {view === 'vault' && (
          <VaultView
            profile={store.profile}
            items={store.vault}
            weakSpots={store.weakSpots}
            onSaveNote={store.saveToVault}
            onDelete={store.deleteFromVault}
            onClearWeakSpot={store.clearMissedQuestion}
            onOpenCoach={() => navigate('coach')}
          />
        )}

        {view === 'syllabus-updater' && (
          <SyllabusUpdaterView
            onBack={() => navigate('dashboard')}
            onShowToast={store.showToast}
          />
        )}
      </main>

      {showAuthModal && (
        <AuthModal
          profile={store.profile}
          onClose={() => setShowAuthModal(false)}
          onSignIn={store.signInLocal}
          onSignOut={store.signOutLocal}
        />
      )}



      {store.toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-lg no-print whitespace-nowrap ${
            /questions ready|unlocked|correct!/i.test(store.toast)
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
          }`}
        >
          {store.toast}
        </div>
      )}

      <OfflineBanner />

      <FloatingMentorWidget
        board={store.profile.board}
        classLevel={store.profile.classLevel}
        activeView={view}
        weakSpots={store.weakSpots}
        onNavigate={navigate}
        onShowToast={store.showToast}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <ProgressProvider>
        <MasterSyllabusProvider>
          <SaarthiProvider>
            <AppShell />
          </SaarthiProvider>
        </MasterSyllabusProvider>
      </ProgressProvider>
    </AppErrorBoundary>
  );
}
