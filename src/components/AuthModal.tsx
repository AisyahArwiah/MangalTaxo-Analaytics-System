import React, { useState } from 'react';
import { X, ShieldCheck, KeyRound, UserCheck, LogOut } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { AuthUser } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser | null;
  needsAdminSetup: boolean;
  requiresBootstrapPasscode: boolean;
  onAuthSuccess: (user: AuthUser) => void;
  onLogout: () => void;
  onSetupCompleted: () => void;
}

type AuthTab = 'login' | 'activate' | 'setup' | 'profile';

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  user,
  needsAdminSetup,
  requiresBootstrapPasscode,
  onAuthSuccess,
  onLogout,
  onSetupCompleted,
}) => {
  const defaultTab: AuthTab = user ? 'profile' : needsAdminSetup ? 'setup' : 'login';
  const [tab, setTab] = useState<AuthTab>(defaultTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Dual-gate student activation form (FR-PRF-01)
  const [matricNo, setMatricNo] = useState('');
  const [semesterPasscode, setSemesterPasscode] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [studentDept, setStudentDept] = useState('BSc Marine Biology (FSSM)');

  // First-run Admin & Staff Setup form
  const [bootstrapPasscode, setBootstrapPasscode] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminStaffId, setAdminStaffId] = useState('UMT-ADM-01');
  const [adminPassword, setAdminPassword] = useState('');
  const [lecName, setLecName] = useState('');
  const [lecEmail, setLecEmail] = useState('');
  const [lecStaffId, setLecStaffId] = useState('UMT-LEC-01');
  const [lecPassword, setLecPassword] = useState('');
  const [initCourseCode, setInitCourseCode] = useState('MMB3243');
  const [initPasscode, setInitPasscode] = useState('MMB3243-2026A');

  // Profile update form
  const [profileName, setProfileName] = useState(user?.full_name || '');
  const [profileDept, setProfileDept] = useState(user?.department || '');

  React.useEffect(() => {
    if (isOpen) {
      setError(null);
      setNotice(null);
      if (user) {
        setTab('profile');
        setProfileName(user.full_name);
        setProfileDept(user.department || '');
      } else if (needsAdminSetup) {
        setTab('setup');
      } else {
        setTab('login');
      }
    }
  }, [isOpen, user, needsAdminSetup]);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      setAuthToken(data.token);
      onAuthSuccess(data.user);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStudentActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/register-student', {
        method: 'POST',
        body: JSON.stringify({
          matricNo,
          semesterPasscode,
          fullName: studentName,
          email: studentEmail,
          password: studentPassword,
          department: studentDept,
        }),
      });
      setAuthToken(data.token);
      onAuthSuccess(data.user);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify({
          bootstrapPasscode,
          fullName: adminName,
          email: adminEmail,
          staffId: adminStaffId,
          password: adminPassword,
          lecturerFullName: lecName || undefined,
          lecturerEmail: lecEmail || undefined,
          lecturerStaffId: lecStaffId || undefined,
          lecturerPassword: lecPassword || undefined,
          initialCourseCode: initCourseCode || undefined,
          initialSemesterPasscode: initPasscode || undefined,
        }),
      });
      setAuthToken(data.token);
      onSetupCompleted();
      onAuthSuccess(data.user);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const data = await apiRequest<{ user: AuthUser }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName: profileName, department: profileDept }),
      });
      onAuthSuccess(data.user);
      setNotice('Profile updated successfully.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {user ? 'Account & Profile Settings' : 'UMT Coursework & RBAC Portal'}
            </h2>
            <p className="text-xs text-slate-500">
              {user
                ? `${user.role} · ${user.matric_no || user.staff_id || user.email}`
                : 'Dual-gate student activation & role-based sign-in'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close portal modal"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!user && (
          <div className="flex border-b border-slate-200 bg-slate-50 px-6">
            {needsAdminSetup && (
              <button
                type="button"
                onClick={() => {
                  setTab('setup');
                  setError(null);
                }}
                className={`border-b-2 px-3 py-3 text-xs font-semibold whitespace-nowrap ${
                  tab === 'setup'
                    ? 'border-teal-700 text-teal-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Initial System Setup
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`border-b-2 px-3 py-3 text-xs font-semibold whitespace-nowrap ${
                tab === 'login'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('activate');
                setError(null);
              }}
              className={`border-b-2 px-3 py-3 text-xs font-semibold whitespace-nowrap ${
                tab === 'activate'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Student Activation
            </button>
          </div>
        )}

        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-teal-800">
              {notice}
            </div>
          )}

          {tab === 'setup' && !user && needsAdminSetup && (
            <form onSubmit={handleBootstrapAdmin} className="space-y-4">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">First-Run Administrator Claim</p>
                <p className="mt-1">
                  Create the primary Admin account (and optionally an FSSM Lecturer + initial semester passcode) to unlock governance and student coursework activation. This setup locks automatically once claimed.
                </p>
              </div>

              {requiresBootstrapPasscode && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Server Bootstrap Passcode</label>
                  <input
                    type="password"
                    required
                    value={bootstrapPasscode}
                    onChange={(e) => setBootstrapPasscode(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                    placeholder="Configured ADMIN_BOOTSTRAP_PASSCODE"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Admin Full Name *</label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="e.g. Siti Aisyah Arwiah"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Staff ID *</label>
                  <input
                    type="text"
                    required
                    value={adminStaffId}
                    onChange={(e) => setAdminStaffId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Admin Email *</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@umt.edu.my"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Admin Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3">
                <p className="text-xs font-semibold text-slate-800">Optional: Initial FSSM Lecturer & Coursework Gate</p>
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={lecName}
                    onChange={(e) => setLecName(e.target.value)}
                    placeholder="Lecturer Name (e.g. Dr. Hasnah)"
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                  <input
                    type="email"
                    value={lecEmail}
                    onChange={(e) => setLecEmail(e.target.value)}
                    placeholder="lecturer@umt.edu.my"
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={lecStaffId}
                    onChange={(e) => setLecStaffId(e.target.value)}
                    placeholder="Staff ID"
                    className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                  <input
                    type="password"
                    value={lecPassword}
                    onChange={(e) => setLecPassword(e.target.value)}
                    placeholder="Lecturer Password (optional)"
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={initCourseCode}
                    onChange={(e) => setInitCourseCode(e.target.value)}
                    placeholder="Course Code (MMB3243)"
                    className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={initPasscode}
                    onChange={(e) => setInitPasscode(e.target.value)}
                    placeholder="Initial Semester Passcode"
                    className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                {loading ? 'Initializing...' : 'Complete Initial Setup & Sign In'}
              </button>
            </form>
          )}

          {tab === 'login' && !user && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="student@ocean.umt.edu.my"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {loading ? 'Authenticating...' : 'Sign In to Dashboard'}
              </button>
              <p className="text-center text-xs text-slate-500">
                First-time FSSM Student? Switch to <button type="button" onClick={() => setTab('activate')} className="font-semibold text-teal-700 underline">Student Activation</button>.
              </p>
            </form>
          )}

          {tab === 'activate' && !user && (
            <form onSubmit={handleStudentActivate} className="space-y-3.5">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                Dual-gate verification requires an enrolled UMT Matric Number (sample whitelist includes <span className="font-mono font-semibold text-slate-800">S74256, S74102, S74319</span>) and an active Semester Passcode issued by your Admin.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">UMT Matric Number *</label>
                  <input
                    type="text"
                    required
                    value={matricNo}
                    onChange={(e) => setMatricNo(e.target.value)}
                    placeholder="S74256"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Semester Passcode *</label>
                  <input
                    type="text"
                    required
                    value={semesterPasscode}
                    onChange={(e) => setSemesterPasscode(e.target.value)}
                    placeholder="MMB3243-2026A"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Your full name"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="s74256@ocean.umt.edu.my"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Create Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={studentPassword}
                    onChange={(e) => setStudentPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Academic Program / Department</label>
                <input
                  type="text"
                  value={studentDept}
                  onChange={(e) => setStudentDept(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                <UserCheck className="h-4 w-4" />
                {loading ? 'Verifying Whitelist & Passcode...' : 'Verify & Activate Coursework Account'}
              </button>
            </form>
          )}

          {tab === 'profile' && user && (
            <form onSubmit={handleProfileSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <span className="text-slate-500">Assigned Role</span>
                  <p className="font-semibold text-slate-900">{user.role}</p>
                </div>
                <div>
                  <span className="text-slate-500">{user.matric_no ? 'Matric Number' : 'Staff ID'}</span>
                  <p className="font-mono font-semibold text-slate-900">{user.matric_no || user.staff_id || '-'}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">Registered Email</span>
                  <p className="font-mono text-slate-800">{user.email}</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Display Full Name</label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Department / Program</label>
                <input
                  type="text"
                  value={profileDept}
                  onChange={(e) => setProfileDept(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-md bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {loading ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
