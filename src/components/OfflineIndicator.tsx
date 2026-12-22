import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl border border-[#C99543]/60 bg-[#0E1E33] px-4 py-2.5 text-xs font-medium text-[#FAF8F5] shadow-xl"
      role="status"
      aria-live="polite"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-[#E0B46C]" aria-hidden="true" />
      <span>Offline mode — showing cached inquiries until connection returns.</span>
    </div>
  );
};
