import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AuthUser } from '../types';

export type ActiveView = 'scanner' | 'taxonomy' | 'reports' | 'grading' | 'admin' | 'guide';

interface TopNavProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  user: AuthUser | null;
  onOpenAuth: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  onNavigate,
  user,
  onOpenAuth,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'scanner', label: 'AI Scanner' },
    { id: 'taxonomy', label: 'Taxonomy Hub' },
  ];

  if (user?.role === 'FSSMStudent') {
    navItems.push({ id: 'reports', label: 'Field Reports' });
  } else if (user?.role === 'FSSMLecturer') {
    navItems.push({ id: 'grading', label: 'Evaluation Queue' });
  } else if (user?.role === 'Admin') {
    navItems.push({ id: 'admin', label: 'Admin Console' });
  }

  navItems.push({ id: 'guide', label: 'VS Code Guide' });

  const handleSelect = (id: ActiveView) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('scanner')}
          className="text-left text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          UMT MangalTaxo
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                  isActive
                    ? 'text-teal-800 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-teal-700" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenAuth}
            className="hidden sm:inline-flex items-center justify-center rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            {user ? `${user.full_name.split(' ')[0]} · Account` : 'Coursework Portal'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="inline-flex md:hidden items-center justify-center rounded-md border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full rounded-md px-3 py-2.5 text-left text-sm font-medium ${
                  activeView === item.id
                    ? 'bg-teal-50 text-teal-800 font-semibold'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth();
              }}
              className="mt-2 w-full rounded-md bg-teal-700 px-3 py-2.5 text-center text-sm font-semibold text-white"
            >
              {user ? `${user.full_name} (${user.role})` : 'Coursework Login / Activation'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
