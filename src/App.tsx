/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type { AppSettings, AppTab, Lead, LeadDraft } from './types';
import {
  addLead,
  deleteLead,
  fetchLeads,
  loadCachedLeads,
  saveCachedLeads,
  updateLead,
} from './services/sheetsApi';
import {
  appendActivity,
  loadSettings,
  saveSettings,
} from './services/settingsStore';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { InquiryForm } from './components/InquiryForm';
import { FollowUpDashboard } from './components/FollowUpDashboard';
import { AdminPanel } from './components/AdminPanel';
import { OfflineIndicator } from './components/OfflineIndicator';

const ADMIN_SESSION_KEY = 'winston_admin_unlocked';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function App() {
  const isWalkInMode = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mode') === 'walkin';
  }, []);

  const [activeTab, setActiveTab] = useState<AppTab>('inquiry');
  const [leads, setLeads] = useState<Lead[]>(() => loadCachedLeads());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [followUpSearch, setFollowUpSearch] = useState('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const syncLeads = useCallback(
    async (silent = false) => {
      setIsSyncing(true);
      try {
        const fresh = await fetchLeads();
        setLeads(fresh);
        if (!silent) {
          showToast('success', `Synced ${fresh.length} inquiries from Google Sheets.`);
        }
      } catch (err) {
        if (!silent) {
          showToast(
            'error',
            err instanceof Error
              ? err.message
              : 'Unable to sync right now. Showing cached data.'
          );
        }
      } finally {
        setIsLoading(false);
        setIsSyncing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!isWalkInMode) {
      void syncLeads(true);
    } else {
      setIsLoading(false);
    }
  }, [syncLeads, isWalkInMode]);

  const handleSaveSettings = useCallback(
    (next: AppSettings) => {
      setSettings(next);
      saveSettings(next);
      showToast('success', 'Admin settings saved on this device.');
    },
    [showToast]
  );

  const handleSubmitInquiry = useCallback(
    async (draft: LeadDraft) => {
      await addLead(draft);
      if (!isWalkInMode) {
        showToast('success', 'Inquiry saved to Google Sheets.');
        await syncLeads(true);
        setActiveTab('followup');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [isWalkInMode, showToast, syncLeads]
  );

  const handleUpdateLead = useCallback(
    async (
      leadId: string,
      updatedFields: Partial<Lead>,
      activityNote?: string
    ) => {
      const previous = leads;
      const nowIso = new Date().toISOString();

      setLeads((current) =>
        current.map((item) =>
          item.ID === leadId
            ? { ...item, ...updatedFields, 'Last Updated': nowIso }
            : item
        )
      );

      if (activityNote) {
        appendActivity(leadId, activityNote, updatedFields['Assigned To']);
      }

      try {
        await updateLead(leadId, updatedFields);
        showToast('success', `Updated ${leadId}.`);
      } catch (err) {
        setLeads(previous);
        const msg =
          err instanceof Error ? err.message : 'Update failed. Changes reverted.';
        showToast('error', msg);
        throw err;
      }
    },
    [leads, showToast]
  );

  const handleDeleteLead = useCallback(
    async (leadId: string) => {
      const previous = leads;
      const next = leads.filter((item) => item.ID !== leadId);
      setLeads(next);
      saveCachedLeads(next);

      try {
        await deleteLead(leadId);
        showToast('success', `Removed inquiry ${leadId}.`);
      } catch (err) {
        setLeads(previous);
        saveCachedLeads(previous);
        const msg =
          err instanceof Error ? err.message : 'Unable to delete inquiry.';
        showToast('error', msg);
        throw err;
      }
    },
    [leads, showToast]
  );

  const handleOpenExistingLead = useCallback((lead: Lead) => {
    setFollowUpSearch(lead['Mobile No'] || lead['Full Name'] || lead.ID);
    setActiveTab('followup');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleUnlockAdmin = () => {
    setIsAdminUnlocked(true);
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    } catch {
      // Ignore storage restrictions
    }
    showToast('success', 'Admin Mode unlocked.');
  };

  const handleLockAdmin = () => {
    setIsAdminUnlocked(false);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore storage restrictions
    }
    showToast('success', 'Admin Mode locked.');
  };

  const pendingCount = useMemo(
    () => leads.filter((l) => !l['Called Back'] && !l['No Answer']).length,
    [leads]
  );

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0E1726]">
      <Header
        isAdminUnlocked={isAdminUnlocked}
        isSyncing={isSyncing}
        isWalkInMode={isWalkInMode}
        onSync={() => void syncLeads(false)}
      />

      {toast && (
        <div
          className="no-print fixed left-1/2 top-[72px] z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
          role="status"
          aria-live="polite"
        >
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
              toast.type === 'success'
                ? 'border-[#0F6A4A]/25 bg-white text-[#0F6A4A]'
                : 'border-[#B42318]/25 bg-white text-[#B42318]'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{toast.message}</span>
          </div>
        </div>
      )}

      <main
        className={`mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-7 ${
          isWalkInMode ? 'pb-12' : 'pb-28'
        }`}
      >
        {isWalkInMode ? (
          <InquiryForm
            existingLeads={[]}
            staffMembers={settings.staffMembers}
            isWalkInMode
            onSubmitInquiry={handleSubmitInquiry}
          />
        ) : (
          <>
            {activeTab === 'inquiry' && (
              <InquiryForm
                existingLeads={leads}
                staffMembers={settings.staffMembers}
                onSubmitInquiry={handleSubmitInquiry}
                onOpenExistingLead={handleOpenExistingLead}
              />
            )}

            {activeTab === 'followup' && (
              <FollowUpDashboard
                leads={leads}
                isLoading={isLoading}
                settings={settings}
                initialSearchQuery={followUpSearch}
                onClearInitialSearch={() => setFollowUpSearch('')}
                onUpdateLead={handleUpdateLead}
              />
            )}

            {activeTab === 'admin' && (
              <AdminPanel
                leads={leads}
                settings={settings}
                isUnlocked={isAdminUnlocked}
                onUnlock={handleUnlockAdmin}
                onLock={handleLockAdmin}
                onSaveSettings={handleSaveSettings}
                onUpdateLead={handleUpdateLead}
                onDeleteLead={handleDeleteLead}
              />
            )}
          </>
        )}
      </main>

      {!isWalkInMode && (
        <>
          <OfflineIndicator />
          <BottomNav
            activeTab={activeTab}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            pendingCount={pendingCount}
          />
        </>
      )}
    </div>
  );
}
