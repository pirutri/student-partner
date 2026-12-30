import { useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { GeneratorView } from './components/GeneratorView';
import { LandingPage } from './components/LandingPage';
import { AuthModal, ProModal } from './components/Modals';
import { InAppBrowserBanner } from './components/InAppBrowserBanner';
import { OfflineBanner } from './components/PWAInstallButton';
import { PracticeView } from './components/PracticeView';
import { SamplePapersView } from './components/SamplePapersView';
import { TopNav, WorkspaceQuickBar } from './components/TopNav';
import { VaultView } from './components/VaultView';
import { useStudyStore } from './hooks/useStudyStore';
import type { AppView } from './types/study';

export default function App() {
  const store = useStudyStore();
  const [view, setView] = useState<AppView>('landing');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showProModal, setShowProModal] = useState(false);

  const navigate = (next: AppView) => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

      {view !== 'landing' && (
        <WorkspaceQuickBar
          xp={store.profile.xp}
          streakDays={store.profile.streakDays}
          isPro={store.profile.isPro}
          isDark={store.isDark}
          onToggleDark={store.toggleDarkMode}
          onOpenPro={() => setShowProModal(true)}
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
            onNavigate={navigate}
            onOpenPro={() => setShowProModal(true)}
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
            remainingFreeGenerations={store.remainingFreeGenerations}
            onNavigate={navigate}
            onOpenPro={() => setShowProModal(true)}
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
            remainingFreeGenerations={store.remainingFreeGenerations}
            canGenerate={store.canGenerate}
            onConsumeGeneration={store.consumeGeneration}
            onRecordQuestionAttempt={store.recordQuestionAttempt}
            onSaveToVault={store.saveToVault}
            onOpenPro={() => setShowProModal(true)}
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
            onOpenPro={() => setShowProModal(true)}
            onShowToast={store.showToast}
          />
        )}

        {view === 'papers' && (
          <SamplePapersView
            onSaveToVault={store.saveToVault}
            onRecordQuestionAttempt={store.recordQuestionAttempt}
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
            onOpenPro={() => setShowProModal(true)}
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

      {showProModal && (
        <ProModal
          isPro={store.profile.isPro}
          onClose={() => setShowProModal(false)}
          onActivatePreview={store.activateProPreview}
        />
      )}

      {store.toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2.5 text-sm font-medium shadow-lg no-print whitespace-nowrap"
        >
          {store.toast}
        </div>
      )}

      <OfflineBanner />
    </div>
  );
}
