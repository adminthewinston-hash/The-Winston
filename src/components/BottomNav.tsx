import React from 'react';
import { FilePlus2, PhoneCall, ShieldCheck } from 'lucide-react';
import type { AppTab } from '../types';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  pendingCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  pendingCount,
}) => {
  const items: Array<{
    id: AppTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'inquiry', label: 'New Inquiry', icon: FilePlus2 },
    {
      id: 'followup',
      label: 'Follow-Up',
      icon: PhoneCall,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: 'admin', label: 'Admin', icon: ShieldCheck },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E1E5EC] bg-white/95 backdrop-blur-md pb-safe"
      aria-label="Primary navigation"
    >
      <div className="mx-auto grid h-[60px] max-w-2xl grid-cols-3 items-stretch">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'text-[#0E1E33]'
                  : 'text-[#6B778C] hover:text-[#0E1E33]'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive && (
                <span
                  className="absolute top-0 left-1/2 h-[3px] w-14 -translate-x-1/2 rounded-b-full bg-[#C99543]"
                  aria-hidden="true"
                />
              )}
              <span className="relative inline-flex items-center justify-center">
                <Icon
                  className={`h-5 w-5 transition-transform duration-150 ${
                    isActive ? 'scale-105 text-[#0E1E33]' : 'text-[#6B778C]'
                  }`}
                  aria-hidden="true"
                />
                {item.badge !== undefined && (
                  <span className="absolute -right-3.5 -top-1.5 min-w-[17px] rounded-full bg-[#D97724] px-1 text-center text-[10px] font-bold leading-[17px] text-white tabular-nums">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span className="tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
