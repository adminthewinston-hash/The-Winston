import React from 'react';
import { RefreshCw, ShieldCheck, Briefcase } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { WinstonEmblem } from './WinstonEmblem';

interface HeaderProps {
  isAdminUnlocked: boolean;
  isSyncing: boolean;
  isWalkInMode?: boolean;
  onSync: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isAdminUnlocked,
  isSyncing,
  isWalkInMode = false,
  onSync,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#C99543]/35 bg-[#0E1E33]/96 backdrop-blur-md pt-safe shadow-sm">
      <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-11 shrink-0 items-center justify-center rounded-lg border border-[#C99543]/45 bg-[#091524]">
            <WinstonEmblem className="h-6 w-8" primaryColor="#FAF8F5" accentColor="#E0B46C" />
          </div>
          <div className="min-w-0 leading-tight">
            <h1 className="font-display truncate text-xl font-bold tracking-[0.09em] text-white sm:text-2xl">
              THE WINSTON
            </h1>
            <p className="truncate text-[11px] font-medium tracking-wide text-[#CBD5E1]">
              {isWalkInMode
                ? 'Ambli-Billionaire Street Corner • By Anjaney'
                : 'By Anjaney • Inquiry Portal'}
            </p>
          </div>
        </div>

        {!isWalkInMode && (
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                isAdminUnlocked
                  ? 'border-[#C99543]/70 bg-[#C99543]/20 text-[#F4D9A7]'
                  : 'border-white/15 bg-white/10 text-[#E2E8F0]'
              }`}
            >
              {isAdminUnlocked ? (
                <ShieldCheck className="h-3.5 w-3.5 text-[#E0B46C]" aria-hidden="true" />
              ) : (
                <Briefcase className="h-3.5 w-3.5 text-[#E0B46C]" aria-hidden="true" />
              )}
              <span>{isAdminUnlocked ? 'Admin Mode' : 'Marketing'}</span>
            </span>

            <PWAInstallButton />

            <button
              type="button"
              onClick={onSync}
              disabled={isSyncing}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C99543]/50 bg-[#1B304B] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:border-[#E0B46C] hover:bg-[#243E60] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Sync leads with Google Sheets"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#E0B46C] ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {isSyncing ? 'Syncing' : 'Sync'}
              </span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
