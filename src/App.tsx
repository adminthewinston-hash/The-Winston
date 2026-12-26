/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type {
  AppSettings,
  AppTab,
  Lead,
  LeadDraft,
  StaffAccount,
  StaffLoginRecord,
} from './types';
import {
  addDeletedId,
  addLead,
  deleteLead,
  fetchLeads,
  loadCachedLeads,
  loadDeletedIds,
  mergeDeletedIds,
  normalizeLeadId,
  saveCachedLeads,
  updateLead,
} from './services/sheetsApi';
import {
  appendActivity,
  deriveStaffMembers,
  loadSettings,
  saveSettings,
} from './services/settingsStore';
import { auth, signInWithGoogle, signOutGoogle } from './services/firebase';
import {
  clearEndedCloudLoginSessions,
  createCloudStaffAccount,
  forceLogoutCloudStaff,
  isCloudAdminUser,
  loadCloudPortalSettings,
  markLeadDeletedInCloud,
  markManyLeadsDeletedInCloud,
  removeCloudStaffAccount,
  saveCloudPortalSettings,
  staffLoginWithGoogleEmail,
  staffLoginWithPin,
  staffLogoutSession,
  subscribeAdminTeamData,
  subscribeDeletedLeadIds,
  subscribeStaffSessionRevocation,
  syncLocalDeletedIdsToCloud,
  unlinkCloudStaffDevice,
  updateCloudStaffEmail,
  updateCloudStaffPhone,
} from './services/firebaseTeamStore';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { InquiryForm } from './components/InquiryForm';
import { FollowUpDashboard } from './components/FollowUpDashboard';
import { AdminPanel } from './components/AdminPanel';
import { MarketingLogin } from './components/MarketingLogin';
import { OfflineIndicator } from './components/OfflineIndicator';

const ADMIN_LOCK_KEY = 'winston_admin_unlocked';
const STAFF_SESSION_KEY = 'winston_staff_cloud_session_v1';

interface SavedStaffSession {
  account: StaffAccount;
  sessionId: string;
}

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function loadSavedStaffSession(): SavedStaffSession | null {
  try {
    const raw = sessionStorage.getItem(STAFF_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedStaffSession;
    if (!parsed?.account?.loginId || !parsed?.sessionId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  const isWalkInMode = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mode') === 'walkin';
  }, []);

  const [activeTab, setActiveTab] = useState<AppTab>('inquiry');
  const [leads, setLeads] = useState<Lead[]>(() => loadCachedLeads());
  const [cloudDeletedIds, setCloudDeletedIds] = useState<Set<string>>(() =>
    loadDeletedIds()
  );
  const deletedIdsRef = useRef<Set<string>>(cloudDeletedIds);
  useEffect(() => {
    deletedIdsRef.current = cloudDeletedIds;
  }, [cloudDeletedIds]);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [cloudAccounts, setCloudAccounts] = useState<StaffAccount[]>([]);
  const [loginHistory, setLoginHistory] = useState<StaffLoginRecord[]>([]);
  const [followUpSearch, setFollowUpSearch] = useState('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Firebase Auth & RBAC state
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isCloudAdmin, setIsCloudAdmin] = useState<boolean>(false);
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_LOCK_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [staffSession, setStaffSession] = useState<SavedStaffSession | null>(() =>
    loadSavedStaffSession()
  );
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  // Watch Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setIsCloudAdmin(false);
        setIsAdminUnlocked(false);
        setCloudAccounts([]);
        setLoginHistory([]);
        setStaffSession(null);
        try {
          sessionStorage.removeItem(STAFF_SESSION_KEY);
          sessionStorage.removeItem(ADMIN_LOCK_KEY);
        } catch {
          // Ignore storage errors
        }
        return;
      }

      void isCloudAdminUser(user).then((adminFlag) => {
        setIsCloudAdmin(adminFlag);
        if (adminFlag) {
          setIsAdminUnlocked(true);
          try {
            sessionStorage.setItem(ADMIN_LOCK_KEY, 'true');
          } catch {
            // Ignore
          }
        }
      });

      // Drop stale staff session if Google UID changed
      setStaffSession((prev) => {
        if (prev && prev.account.boundUid && prev.account.boundUid !== user.uid) {
          try {
            sessionStorage.removeItem(STAFF_SESSION_KEY);
          } catch {
            // Ignore
          }
          return null;
        }
        return prev;
      });
    });
    return unsub;
  }, []);

  // Live Firestore sync for Admin: staff accounts, isolated phones, secrets, & live sessions
  useEffect(() => {
    if (!authReady || !firebaseUser || !isCloudAdmin) return;
    const unsub = subscribeAdminTeamData({
      onAccounts: (accounts) => {
        setCloudAccounts(accounts);
      },
      onSessions: (sessions) => {
        setLoginHistory(sessions);
      },
      onError: (err) => {
        showToast('error', 'Unable to sync team data from cloud.');
        console.error(err);
      },
    });
    return unsub;
  }, [authReady, firebaseUser, isCloudAdmin, showToast]);

  // Load shared portal settings from Firestore when signed in
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    void loadCloudPortalSettings(isCloudAdmin).then((patch) => {
      if (Object.keys(patch).length === 0) return;
      setSettings((prev) => {
        const merged: AppSettings = { ...prev, ...patch };
        saveSettings(merged);
        return merged;
      });
    });
  }, [authReady, firebaseUser, isCloudAdmin]);

  // Live cross-device deleted-inquiry tombstones so deleted rows never reappear on reopen
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let backfilled = false;
    const unsub = subscribeDeletedLeadIds(isCloudAdmin, (remoteIds) => {
      const merged = mergeDeletedIds(remoteIds);
      setCloudDeletedIds(new Set(merged));
      setLeads((current) => {
        const filtered = current.filter(
          (l) => !merged.has(normalizeLeadId(l.ID))
        );
        if (filtered.length !== current.length) {
          saveCachedLeads(filtered);
        }
        return filtered;
      });
      if (isCloudAdmin && !backfilled) {
        backfilled = true;
        const localOnly = loadDeletedIds();
        if (localOnly.size > 0) {
          void syncLocalDeletedIdsToCloud(
            firebaseUser.uid,
            localOnly,
            remoteIds
          );
        }
      }
    });
    return unsub;
  }, [authReady, firebaseUser, isCloudAdmin]);

  // Live revocation listener for signed-in Marketing/Sales staff on ANY device
  useEffect(() => {
    if (!authReady || !firebaseUser || !staffSession) return;
    const unsub = subscribeStaffSessionRevocation(
      staffSession.account.loginId,
      staffSession.sessionId,
      (reason) => {
        setStaffSession(null);
        try {
          sessionStorage.removeItem(STAFF_SESSION_KEY);
        } catch {
          // Ignore
        }
        showToast('error', reason);
      }
    );
    return unsub;
  }, [authReady, firebaseUser, staffSession, showToast]);

  const effectiveSettings: AppSettings = useMemo(() => {
    if (isCloudAdmin) {
      return {
        ...settings,
        staffAccounts: cloudAccounts,
        staffMembers: deriveStaffMembers(cloudAccounts),
      };
    }
    return settings;
  }, [isCloudAdmin, settings, cloudAccounts]);

  const currentStaff = staffSession?.account || null;
  const adminActive = isCloudAdmin && isAdminUnlocked;
  const canViewSubmittedForms = adminActive || !!currentStaff;

  const syncLeads = useCallback(
    async (silent = false) => {
      setIsSyncing(true);
      try {
        const fresh = await fetchLeads(deletedIdsRef.current);
        setLeads(fresh);
        if (!silent) {
          showToast(
            'success',
            `Synced ${fresh.length} inquiries from Google Sheets.`
          );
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

  const activateStaffSession = useCallback(
    (account: StaffAccount, session: StaffLoginRecord) => {
      const saved: SavedStaffSession = { account, sessionId: session.id };
      setStaffSession(saved);
      try {
        sessionStorage.setItem(STAFF_SESSION_KEY, JSON.stringify(saved));
      } catch {
        // Ignore storage restrictions
      }
      showToast('success', `Welcome, ${account.name} (${account.role}).`);
    },
    [showToast]
  );

  const handleGoogleSignIn = useCallback(async (): Promise<boolean> => {
    const user = await signInWithGoogle();
    const adminFlag = await isCloudAdminUser(user);
    setIsCloudAdmin(adminFlag);
    if (adminFlag) {
      setIsAdminUnlocked(true);
      try {
        sessionStorage.setItem(ADMIN_LOCK_KEY, 'true');
      } catch {
        // Ignore
      }
      showToast('success', 'Signed in as Cloud Admin.');
      return true;
    }

    // Attempt 1-tap Gmail login if Admin pre-registered this Gmail ID
    const result = await staffLoginWithGoogleEmail(user);
    if (result) {
      activateStaffSession(result.account, result.session);
      return true;
    }
    return false;
  }, [showToast, activateStaffSession]);

  const handleGmailAutoLogin = useCallback(async (): Promise<boolean> => {
    if (!firebaseUser) return false;
    const result = await staffLoginWithGoogleEmail(firebaseUser);
    if (result) {
      activateStaffSession(result.account, result.session);
      return true;
    }
    return false;
  }, [firebaseUser, activateStaffSession]);

  const handleGoogleSignOut = useCallback(async () => {
    if (staffSession?.sessionId) {
      await staffLogoutSession(staffSession.sessionId);
    }
    await signOutGoogle();
    setStaffSession(null);
    setIsCloudAdmin(false);
    setIsAdminUnlocked(false);
    try {
      sessionStorage.removeItem(STAFF_SESSION_KEY);
      sessionStorage.removeItem(ADMIN_LOCK_KEY);
    } catch {
      // Ignore
    }
    showToast('success', 'Signed out.');
  }, [staffSession, showToast]);

  const handleSaveSettings = useCallback(
    (next: AppSettings) => {
      const normalized: AppSettings = {
        ...next,
        staffMembers: deriveStaffMembers(
          isCloudAdmin ? cloudAccounts : next.staffAccounts
        ),
      };
      setSettings(normalized);
      saveSettings(normalized);

      if (isCloudAdmin && firebaseUser) {
        void saveCloudPortalSettings(firebaseUser.uid, normalized)
          .then(() => {
            showToast('success', 'Admin settings synced to cloud.');
          })
          .catch(() => {
            showToast('error', 'Saved locally, but failed to sync to cloud.');
          });
      } else {
        showToast('success', 'Admin settings saved on this device.');
      }
    },
    [isCloudAdmin, firebaseUser, cloudAccounts, showToast]
  );

  const handleAddStaffAccount = useCallback(
    async (account: Omit<StaffAccount, 'id' | 'createdAt'>) => {
      if (!isCloudAdmin || !firebaseUser) {
        throw new Error('Admin Google sign-in required.');
      }
      const created = await createCloudStaffAccount(firebaseUser.uid, {
        name: account.name,
        phone: account.phone || '',
        email: account.email || '',
        role: account.role,
        loginId: account.loginId,
        pin: account.pin,
      });
      showToast(
        'success',
        `Created ${created.role} login for ${created.name} (synced to cloud).`
      );
    },
    [isCloudAdmin, firebaseUser, showToast]
  );

  const handleRemoveStaffAccount = useCallback(
    async (accountId: string) => {
      const target = cloudAccounts.find((a) => a.id === accountId);
      await removeCloudStaffAccount(accountId, loginHistory, target);
      showToast(
        'success',
        target
          ? `Removed ${target.name} (${target.role}) from all devices.`
          : 'Team member removed.'
      );
    },
    [cloudAccounts, loginHistory, showToast]
  );

  const handleUpdateStaffPhone = useCallback(
    async (accountId: string, phone: string) => {
      const target = cloudAccounts.find((a) => a.id === accountId);
      await updateCloudStaffPhone(accountId, phone, loginHistory, target?.phone);
      showToast('success', 'Mobile number updated across devices.');
    },
    [cloudAccounts, loginHistory, showToast]
  );

  const handleUpdateStaffEmail = useCallback(
    async (accountId: string, email: string) => {
      const target = cloudAccounts.find((a) => a.id === accountId);
      await updateCloudStaffEmail(accountId, email, target?.email);
      showToast('success', 'Gmail ID updated across devices.');
    },
    [cloudAccounts, showToast]
  );

  const handleUnlinkStaffDevice = useCallback(
    async (accountId: string) => {
      const target = cloudAccounts.find((a) => a.id === accountId);
      await unlinkCloudStaffDevice(accountId, loginHistory);
      showToast(
        'success',
        target
          ? `Unlinked Google device for ${target.name}.`
          : 'Device unlinked.'
      );
    },
    [cloudAccounts, loginHistory, showToast]
  );

  const handleForceLogoutStaff = useCallback(
    async (accountId: string) => {
      const target = cloudAccounts.find((a) => a.id === accountId);
      await forceLogoutCloudStaff(accountId, loginHistory);
      showToast(
        'success',
        target ? `Signed out ${target.name}.` : 'Team member signed out.'
      );
    },
    [cloudAccounts, loginHistory, showToast]
  );

  const handleClearLoginHistory = useCallback(async () => {
    await clearEndedCloudLoginSessions(loginHistory);
    showToast('success', 'Cleared ended login history.');
  }, [loginHistory, showToast]);

  const handleStaffPinLogin = useCallback(
    async (identifier: string, pin: string) => {
      if (!firebaseUser) {
        throw new Error('Please verify your device with Google first.');
      }
      const { account, session } = await staffLoginWithPin(
        firebaseUser,
        identifier,
        pin
      );
      activateStaffSession(account, session);
    },
    [firebaseUser, activateStaffSession]
  );

  const handleStaffSignOut = useCallback(() => {
    const sid = staffSession?.sessionId;
    setStaffSession(null);
    try {
      sessionStorage.removeItem(STAFF_SESSION_KEY);
    } catch {
      // Ignore storage restrictions
    }
    if (sid) {
      void staffLogoutSession(sid);
    }
    showToast('success', 'Signed out.');
  }, [staffSession, showToast]);

  const handleSubmitInquiry = useCallback(
    async (draft: LeadDraft) => {
      const enrichedDraft: LeadDraft = {
        ...draft,
        'Assigned To': draft['Assigned To'] || currentStaff?.name || '',
      };
      await addLead(enrichedDraft);
      if (!isWalkInMode) {
        showToast('success', 'Inquiry saved to Google Sheets.');
        await syncLeads(true);
        if (canViewSubmittedForms) {
          setActiveTab('followup');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [isWalkInMode, showToast, syncLeads, currentStaff, canViewSubmittedForms]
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
        const actor = adminActive
          ? 'Admin'
          : currentStaff?.name || updatedFields['Assigned To'];
        appendActivity(leadId, activityNote, actor);
      }

      try {
        await updateLead(leadId, updatedFields);
        showToast('success', `Updated ${leadId}.`);
      } catch (err) {
        setLeads(previous);
        const msg =
          err instanceof Error
            ? err.message
            : 'Update failed. Changes reverted.';
        showToast('error', msg);
        throw err;
      }
    },
    [leads, showToast, adminActive, currentStaff]
  );

  const handleDeleteLead = useCallback(
    async (leadId: string) => {
      if (!isCloudAdmin || !firebaseUser) {
        showToast('error', 'Admin Google sign-in required to delete inquiries.');
        throw new Error('Admin Google sign-in required.');
      }

      const normId = normalizeLeadId(leadId);
      const previousLeads = leads;
      const previousDeleted = cloudDeletedIds;
      const nextLeads = leads.filter(
        (item) => normalizeLeadId(item.ID) !== normId
      );
      const nextDeleted = new Set(cloudDeletedIds);
      if (normId) nextDeleted.add(normId);

      setLeads(nextLeads);
      setCloudDeletedIds(nextDeleted);
      saveCachedLeads(nextLeads);

      try {
        // Persist permanent cloud tombstone first so the inquiry never reappears on any device
        await markLeadDeletedInCloud(firebaseUser.uid, leadId, nextDeleted);
        addDeletedId(leadId);
        // Also request Google Sheets deletion (best effort; tombstone remains permanent even if Sheets ignores it)
        await deleteLead(leadId);
        showToast('success', `Permanently removed inquiry ${leadId}.`);
      } catch (err) {
        setLeads(previousLeads);
        setCloudDeletedIds(previousDeleted);
        saveCachedLeads(previousLeads);
        const msg =
          err instanceof Error ? err.message : 'Unable to delete inquiry.';
        showToast('error', msg);
        throw err;
      }
    },
    [isCloudAdmin, firebaseUser, leads, cloudDeletedIds, showToast]
  );

  const handleOpenExistingLead = useCallback((lead: Lead) => {
    setFollowUpSearch(lead['Mobile No'] || lead['Full Name'] || lead.ID);
    setActiveTab('followup');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleUnlockAdmin = () => {
    setIsAdminUnlocked(true);
    try {
      sessionStorage.setItem(ADMIN_LOCK_KEY, 'true');
    } catch {
      // Ignore storage restrictions
    }
    showToast('success', 'Admin Mode unlocked.');
  };

  const handleLockAdmin = () => {
    setIsAdminUnlocked(false);
    try {
      sessionStorage.removeItem(ADMIN_LOCK_KEY);
    } catch {
      // Ignore storage restrictions
    }
    showToast('success', 'Admin Mode locked.');
  };

  const visibleLeads = useMemo(
    () =>
      leads.filter((l) => !cloudDeletedIds.has(normalizeLeadId(l.ID))),
    [leads, cloudDeletedIds]
  );

  const handleDeleteAllLeads = useCallback(async () => {
    if (!isCloudAdmin || !firebaseUser) {
      showToast('error', 'Admin Google sign-in required to delete inquiries.');
      throw new Error('Admin Google sign-in required.');
    }

    const targets = visibleLeads.map((l) => l.ID).filter(Boolean);
    if (targets.length === 0) return;

    const previousLeads = leads;
    const previousDeleted = cloudDeletedIds;
    const nextDeleted = new Set(cloudDeletedIds);
    for (const id of targets) {
      const norm = normalizeLeadId(id);
      if (norm) nextDeleted.add(norm);
    }

    setLeads([]);
    setCloudDeletedIds(nextDeleted);
    saveCachedLeads([]);

    try {
      await markManyLeadsDeletedInCloud(firebaseUser.uid, targets, nextDeleted);
      mergeDeletedIds(targets);
      // Best-effort removal from Google Sheets (cloud tombstones keep them permanently hidden regardless)
      void Promise.allSettled(targets.map((id) => deleteLead(id)));
      showToast(
        'success',
        `Permanently deleted all ${targets.length} inquiries.`
      );
    } catch (err) {
      setLeads(previousLeads);
      setCloudDeletedIds(previousDeleted);
      saveCachedLeads(previousLeads);
      const msg =
        err instanceof Error ? err.message : 'Unable to delete all inquiries.';
      showToast('error', msg);
      throw err;
    }
  }, [isCloudAdmin, firebaseUser, visibleLeads, leads, cloudDeletedIds, showToast]);

  const pendingCount = useMemo(
    () =>
      canViewSubmittedForms
        ? visibleLeads.filter((l) => !l['Called Back'] && !l['No Answer']).length
        : 0,
    [visibleLeads, canViewSubmittedForms]
  );

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0E1726]">
      <Header
        isAdminUnlocked={adminActive}
        currentStaff={currentStaff}
        isSyncing={isSyncing}
        isWalkInMode={isWalkInMode}
        onSync={() => void syncLeads(false)}
        onStaffSignOut={handleStaffSignOut}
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
            staffMembers={effectiveSettings.staffMembers}
            isWalkInMode
            onSubmitInquiry={handleSubmitInquiry}
          />
        ) : (
          <>
            {activeTab === 'inquiry' && (
              <InquiryForm
                existingLeads={canViewSubmittedForms ? visibleLeads : []}
                staffMembers={effectiveSettings.staffMembers}
                onSubmitInquiry={handleSubmitInquiry}
                onOpenExistingLead={
                  canViewSubmittedForms ? handleOpenExistingLead : undefined
                }
              />
            )}

            {activeTab === 'followup' &&
              (canViewSubmittedForms ? (
                <FollowUpDashboard
                  leads={visibleLeads}
                  isLoading={isLoading}
                  settings={effectiveSettings}
                  initialSearchQuery={followUpSearch}
                  onClearInitialSearch={() => setFollowUpSearch('')}
                  onUpdateLead={handleUpdateLead}
                />
              ) : (
                <MarketingLogin
                  authReady={authReady}
                  firebaseUser={firebaseUser}
                  onGoogleSignIn={handleGoogleSignIn}
                  onGoogleSignOut={handleGoogleSignOut}
                  onGmailAutoLogin={handleGmailAutoLogin}
                  onStaffPinLogin={handleStaffPinLogin}
                  onGoToAdmin={() => {
                    setActiveTab('admin');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              ))}

            {activeTab === 'admin' && (
              <AdminPanel
                leads={visibleLeads}
                settings={effectiveSettings}
                loginHistory={loginHistory}
                authReady={authReady}
                firebaseUser={firebaseUser}
                isCloudAdmin={isCloudAdmin}
                isUnlocked={isAdminUnlocked}
                onGoogleSignIn={async () => {
                  await handleGoogleSignIn();
                }}
                onGoogleSignOut={handleGoogleSignOut}
                onUnlock={handleUnlockAdmin}
                onLock={handleLockAdmin}
                onSaveSettings={handleSaveSettings}
                onAddStaffAccount={handleAddStaffAccount}
                onRemoveStaffAccount={handleRemoveStaffAccount}
                onUpdateStaffPhone={handleUpdateStaffPhone}
                onUpdateStaffEmail={handleUpdateStaffEmail}
                onUnlinkStaffDevice={handleUnlinkStaffDevice}
                onForceLogoutStaff={handleForceLogoutStaff}
                onClearLoginHistory={handleClearLoginHistory}
                onUpdateLead={handleUpdateLead}
                onDeleteLead={handleDeleteLead}
                onDeleteAllLeads={handleDeleteAllLeads}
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
