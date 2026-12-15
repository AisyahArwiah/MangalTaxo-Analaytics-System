import { useEffect, useState } from 'react';
import { TopNav, type ActiveView } from './components/TopNav';
import { AuthModal } from './components/AuthModal';
import { ScannerWorkspace } from './components/ScannerWorkspace';
import { TaxonomyHub } from './components/TaxonomyHub';
import { FieldReportBuilder } from './components/FieldReportBuilder';
import { LecturerGradingConsole } from './components/LecturerGradingConsole';
import { AdminGovernanceConsole } from './components/AdminGovernanceConsole';
import { VsCodeGuideView } from './components/VsCodeGuideView';
import { apiRequest, setAuthToken } from './lib/api';
import type { AuthUser, SpecimenScan } from './types';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('scanner');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [requiresBootstrapPasscode, setRequiresBootstrapPasscode] = useState(false);
  const [scansHistory, setScansHistory] = useState<SpecimenScan[]>([]);

  const fetchSetupStatus = async () => {
    try {
      const status = await apiRequest<{
        needsAdminSetup: boolean;
        requiresBootstrapPasscode: boolean;
      }>('/api/auth/setup-status');
      setNeedsAdminSetup(status.needsAdminSetup);
      setRequiresBootstrapPasscode(status.requiresBootstrapPasscode);
    } catch {
      // Ignore setup status probe errors
    }
  };

  const fetchScansHistory = async () => {
    if (!user) {
      setScansHistory([]);
      return;
    }
    try {
      const data = await apiRequest<{ scans: SpecimenScan[] }>('/api/scans/history');
      setScansHistory(data.scans);
    } catch {
      setScansHistory([]);
    }
  };

  useEffect(() => {
    void fetchSetupStatus();
  }, []);

  useEffect(() => {
    void fetchScansHistory();
  }, [user]);

  const handleAuthSuccess = (authedUser: AuthUser) => {
    setUser(authedUser);
    if (authedUser.role === 'FSSMStudent' && activeView === 'admin') {
      setActiveView('reports');
    } else if (authedUser.role === 'FSSMLecturer') {
      setActiveView('grading');
    } else if (authedUser.role === 'Admin') {
      setActiveView('admin');
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout network error
    }
    setAuthToken(null);
    setUser(null);
    setScansHistory([]);
    if (activeView === 'reports' || activeView === 'grading' || activeView === 'admin') {
      setActiveView('scanner');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav
        activeView={activeView}
        onNavigate={(view) => setActiveView(view)}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      {needsAdminSetup && !user && (
        <div className="border-b border-teal-200 bg-teal-50/80 px-4 py-2.5 text-center text-xs text-teal-950">
          First-time setup ready: open{' '}
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="font-semibold text-teal-800 underline cursor-pointer"
          >
            Coursework Portal → Initial System Setup
          </button>{' '}
          to claim the Admin account and activate coursework passcodes.
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {activeView === 'scanner' && (
          <ScannerWorkspace
            user={user}
            onOpenAuth={() => setAuthModalOpen(true)}
            scansHistory={scansHistory}
            onScanSaved={() => void fetchScansHistory()}
          />
        )}

        {activeView === 'taxonomy' && <TaxonomyHub />}

        {activeView === 'reports' && user?.role === 'FSSMStudent' && (
          <FieldReportBuilder scansHistory={scansHistory} />
        )}

        {activeView === 'grading' && user?.role === 'FSSMLecturer' && (
          <LecturerGradingConsole />
        )}

        {activeView === 'admin' && user?.role === 'Admin' && (
          <AdminGovernanceConsole />
        )}

        {activeView === 'guide' && <VsCodeGuideView />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            UMT MangalTaxo Analytics · Faculty of Computer Science and Mathematics &amp; Faculty of Science and Marine Environment, Universiti Malaysia Terengganu
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveView('taxonomy')}
              className="hover:text-slate-800 cursor-pointer"
            >
              Encyclopedia
            </button>
            <button
              type="button"
              onClick={() => setActiveView('guide')}
              className="hover:text-slate-800 cursor-pointer"
            >
              VS Code Setup Guide
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        needsAdminSetup={needsAdminSetup}
        requiresBootstrapPasscode={requiresBootstrapPasscode}
        onAuthSuccess={handleAuthSuccess}
        onLogout={() => void handleLogout()}
        onSetupCompleted={() => void fetchSetupStatus()}
      />
    </div>
  );
}
