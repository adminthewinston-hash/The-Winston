import React, { useMemo, useState } from 'react';
import {
  Lock,
  Unlock,
  Pencil,
  Calendar,
  Search,
  RotateCcw,
  Inbox,
  Share2,
  BarChart3,
  QrCode,
  Settings,
  Table2,
  Printer,
  Trash2,
  Loader2,
  Users,
  LogIn,
  FileText,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppSettings, Lead, StaffAccount, StaffLoginRecord } from '../types';
import { ADMIN_EMAIL } from '../services/firebase';
import { formatDisplayDate, getTodayISO } from '../services/sheetsApi';
import { EditLeadModal } from './EditLeadModal';
import { ShareReportModal } from './ShareReportModal';
import { CustomerSlipModal } from './CustomerSlipModal';
import { AdminAnalytics } from './AdminAnalytics';
import { AdminQrStandee } from './AdminQrStandee';
import { AdminSettings } from './AdminSettings';
import { AdminTeamManager } from './AdminTeamManager';

type AdminSubTab = 'leads' | 'team' | 'analytics' | 'qr' | 'settings';

interface AdminPanelProps {
  leads: Lead[];
  settings: AppSettings;
  loginHistory: StaffLoginRecord[];
  authReady: boolean;
  firebaseUser: User | null;
  isCloudAdmin: boolean;
  isUnlocked: boolean;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onUnlock: () => void;
  onLock: () => void;
  onSaveSettings: (next: AppSettings) => void;
  onAddStaffAccount: (account: Omit<StaffAccount, 'id' | 'createdAt'>) => Promise<void>;
  onRemoveStaffAccount: (accountId: string) => Promise<void>;
  onUpdateStaffPhone: (accountId: string, phone: string) => Promise<void>;
  onUpdateStaffEmail: (accountId: string, email: string) => Promise<void>;
  onUnlinkStaffDevice: (accountId: string) => Promise<void>;
  onForceLogoutStaff: (accountId: string) => Promise<void>;
  onClearLoginHistory: () => Promise<void>;
  onUpdateLead: (
    leadId: string,
    updatedFields: Partial<Lead>,
    activityNote?: string
  ) => Promise<void>;
  onDeleteLead: (leadId: string) => Promise<void>;
  onDeleteAllLeads: () => Promise<void>;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  leads,
  settings,
  loginHistory,
  authReady,
  firebaseUser,
  isCloudAdmin,
  isUnlocked,
  onGoogleSignIn,
  onGoogleSignOut,
  onUnlock,
  onLock,
  onSaveSettings,
  onAddStaffAccount,
  onRemoveStaffAccount,
  onUpdateStaffPhone,
  onUpdateStaffEmail,
  onUnlinkStaffDevice,
  onForceLogoutStaff,
  onClearLoginHistory,
  onUpdateLead,
  onDeleteLead,
  onDeleteAllLeads,
}) => {
  const [subTab, setSubTab] = useState<AdminSubTab>('leads');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [slipLead, setSlipLead] = useState<Lead | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportInitialDate, setReportInitialDate] = useState<string | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const [deleteAllConfirmText, setDeleteAllConfirmText] = useState('');
  const [deletingAll, setDeletingAll] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteLead(deleteTarget.ID);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmDeleteAll = async () => {
    if (deleteAllConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeletingAll(true);
    try {
      await onDeleteAllLeads();
      setShowDeleteAllModal(false);
      setDeleteAllConfirmText('');
    } finally {
      setDeletingAll(false);
    }
  };

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() === settings.adminPin) {
      setPin('');
      setPinError(null);
      onUnlock();
    } else {
      setPinError('Incorrect PIN. Please try again.');
    }
  };

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (dateFilter && lead.Date !== dateFilter) return false;
      if (q) {
        const match =
          (lead['Full Name'] || '').toLowerCase().includes(q) ||
          (lead['Mobile No'] || '').toLowerCase().includes(q) ||
          (lead.ID || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [leads, dateFilter, searchQuery]);

  const distinctDates = useMemo(() => {
    const set = new Set<string>();
    for (const lead of leads) {
      if (lead.Date) set.add(lead.Date);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [leads]);

  const activeLoginCount = useMemo(() => {
    const validIds = new Set(settings.staffAccounts.map((a) => a.id));
    const activeSet = new Set<string>();
    for (const rec of loginHistory) {
      if (rec.isActive && validIds.has(rec.accountId)) {
        activeSet.add(rec.accountId);
      }
    }
    return activeSet.size;
  }, [loginHistory, settings.staffAccounts]);

  if (!isUnlocked || !isCloudAdmin) {
    return (
      <div className="mx-auto max-w-md py-6 sm:py-12">
        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-6 text-center sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0E1E33] text-[#E0B46C] ring-1 ring-[#C99543]/50">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>

          <h2 className="font-display mt-5 text-3xl font-bold text-[#0E1E33]">
            Admin Master Control
          </h2>

          {!authReady ? (
            <div className="mt-6 flex items-center justify-center gap-2 text-xs text-[#526071]">
              <Loader2 className="h-4 w-4 animate-spin text-[#C99543]" aria-hidden="true" />
              <span>Checking admin access…</span>
            </div>
          ) : !isCloudAdmin ? (
            <div className="mt-4 space-y-4">
              <p className="text-xs leading-relaxed text-[#526071]">
                Sign in with the verified Admin Google account (<strong>{ADMIN_EMAIL}</strong>) to manage team logins, track live active users across phones, and edit records.
              </p>

              {firebaseUser && (
                <div className="rounded-xl border border-[#B42318]/25 bg-[#FEF3F2] px-4 py-2.5 text-xs text-[#912018]">
                  Signed in as <strong>{firebaseUser.email}</strong>, which is not an Admin account.
                </div>
              )}

              <button
                type="button"
                onClick={async () => {
                  setPinError(null);
                  try {
                    if (firebaseUser) await onGoogleSignOut();
                    await onGoogleSignIn();
                  } catch (err) {
                    setPinError(
                      err instanceof Error ? err.message : 'Unable to sign in.'
                    );
                  }
                }}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0E1E33] px-5 text-sm font-semibold text-white ring-1 ring-[#C99543]/40 transition-colors hover:bg-[#091524] cursor-pointer"
              >
                <LogIn className="h-4 w-4 text-[#E0B46C]" aria-hidden="true" />
                <span>
                  {firebaseUser ? 'Switch to Admin Google Account' : 'Sign in with Google (Admin)'}
                </span>
              </button>

              {pinError && (
                <p className="text-xs font-semibold text-[#B42318]" role="alert">
                  {pinError}
                </p>
              )}
            </div>
          ) : (
            <>
              <p className="mt-1.5 text-xs text-[#526071]">
                Enter the administrator PIN to unlock editing, owner reports, analytics, team logins, and settings.
              </p>

              <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="admin-pin" className="sr-only">
                    Administrator PIN
                  </label>
                  <input
                    id="admin-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value);
                      setPinError(null);
                    }}
                    placeholder="Enter PIN"
                    autoComplete="off"
                    className="min-h-[50px] w-full rounded-xl border border-[#D4DAE4] bg-[#F4F5F7] px-4 text-center text-xl font-bold tracking-[0.35em] text-[#0E1726] placeholder:text-sm placeholder:font-medium placeholder:tracking-normal placeholder:text-[#8A96A8] focus:border-[#0E1E33] focus:bg-white focus:outline-none tabular-nums"
                  />
                </div>

                {pinError && (
                  <p className="text-xs font-semibold text-[#B42318]" role="alert">
                    {pinError}
                  </p>
                )}

                <button
                  type="submit"
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0E1E33] px-5 text-sm font-semibold text-white ring-1 ring-[#C99543]/40 transition-colors hover:bg-[#091524] cursor-pointer"
                >
                  <Unlock className="h-4 w-4 text-[#E0B46C]" aria-hidden="true" />
                  <span>Unlock Admin Mode</span>
                </button>
              </form>

              {settings.adminPin === '1234' && (
                <p className="mt-5 text-[11px] text-[#6B778C]">
                  Default PIN:{' '}
                  <span className="font-semibold text-[#273447] tabular-nums">1234</span>{' '}
                  (changeable inside Admin → Settings)
                </p>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  const hasFilters = Boolean(dateFilter || searchQuery.trim());

  const subTabs: Array<{
    id: AdminSubTab;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'leads', label: 'Leads', icon: Table2 },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'qr', label: 'QR Standee', icon: QrCode },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-3xl font-bold text-[#0E1E33]">
            Admin Master Control
          </h2>
          <p className="text-xs text-[#526071] tabular-nums">
            {leads.length} total inquiries · {settings.staffAccounts.length} team{' '}
            {settings.staffAccounts.length === 1 ? 'account' : 'accounts'} ·{' '}
            <span className={activeLoginCount > 0 ? 'font-semibold text-[#0F6A4A]' : ''}>
              {activeLoginCount} logged in
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setReportInitialDate(dateFilter || getTodayISO());
              setShowReportModal(true);
            }}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#C99543]/70 bg-[#F8F1E4] px-4 text-xs font-semibold text-[#0E1E33] transition-colors hover:bg-[#EFE2CB] cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[#8F631F]" aria-hidden="true" />
            <span>Daily PDF</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setReportInitialDate(dateFilter || undefined);
              setShowReportModal(true);
            }}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#0E1E33] px-4 text-xs font-semibold text-white ring-1 ring-[#C99543]/50 transition-colors hover:bg-[#091524] cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5 text-[#E0B46C]" aria-hidden="true" />
            <span>Share Owner Report</span>
          </button>

          <button
            type="button"
            onClick={onLock}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D4DAE4] bg-white px-4 text-xs font-semibold text-[#526071] transition-colors hover:border-[#0E1E33] hover:text-[#0E1E33] cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lock</span>
          </button>
        </div>
      </div>

      {/* Sub-tab Segmented Navigation */}
      <div className="no-print flex gap-1 overflow-x-auto rounded-2xl border border-[#E1E5EC] bg-white p-1.5 sm:grid sm:grid-cols-5">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer sm:px-2 ${
                active
                  ? 'bg-[#0E1E33] text-white shadow-sm'
                  : 'text-[#526071] hover:bg-[#F4F5F7] hover:text-[#0E1E33]'
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#E0B46C]' : ''}`}
                aria-hidden="true"
              />
              <span>{t.label}</span>
              {t.id === 'team' && activeLoginCount > 0 && (
                <span
                  className={`inline-flex min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
                    active
                      ? 'bg-[#0F6A4A] text-white'
                      : 'bg-[#EDF7F3] text-[#0F6A4A]'
                  }`}
                >
                  {activeLoginCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Sub-tab Views */}
      {subTab === 'team' && (
        <AdminTeamManager
          accounts={settings.staffAccounts}
          loginHistory={loginHistory}
          onAddAccount={onAddStaffAccount}
          onRemoveAccount={onRemoveStaffAccount}
          onUpdatePhone={onUpdateStaffPhone}
          onUpdateEmail={onUpdateStaffEmail}
          onUnlinkDevice={onUnlinkStaffDevice}
          onForceLogout={onForceLogoutStaff}
          onClearEndedHistory={onClearLoginHistory}
        />
      )}

      {subTab === 'analytics' && (
        <AdminAnalytics leads={leads} staffMembers={settings.staffMembers} />
      )}

      {subTab === 'qr' && <AdminQrStandee />}

      {subTab === 'settings' && (
        <AdminSettings settings={settings} onSaveSettings={onSaveSettings} />
      )}

      {subTab === 'leads' && (
        <>
          <section className="rounded-2xl border border-[#E1E5EC] bg-white p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="relative md:col-span-4">
                <Calendar
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B778C]"
                  aria-hidden="true"
                />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  aria-label="Filter inquiries by date"
                  className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-[#F4F5F7]/70 pl-9 pr-3 text-xs font-semibold text-[#0E1726] tabular-nums focus:border-[#0E1E33] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="relative md:col-span-6">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B778C]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ID, name, or mobile…"
                  aria-label="Search admin inquiries"
                  className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-[#F4F5F7]/70 pl-10 pr-3.5 text-sm text-[#0E1726] placeholder:text-[#8A96A8] focus:border-[#0E1E33] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={() => {
                    setDateFilter('');
                    setSearchQuery('');
                  }}
                  disabled={!hasFilters}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D4DAE4] bg-white px-3 text-xs font-semibold text-[#526071] hover:border-[#C99543] hover:text-[#0E1E33] disabled:opacity-45 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {distinctDates.length > 0 && (
              <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    dateFilter === ''
                      ? 'border-[#0E1E33] bg-[#0E1E33] text-white'
                      : 'border-[#E1E5EC] bg-[#F4F5F7] text-[#526071] hover:border-[#C99543]'
                  }`}
                >
                  All Dates
                </button>
                {distinctDates.slice(0, 10).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDateFilter(d)}
                    className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[11px] font-semibold tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                      dateFilter === d
                        ? 'border-[#0E1E33] bg-[#0E1E33] text-white'
                        : 'border-[#E1E5EC] bg-[#F4F5F7] text-[#526071] hover:border-[#C99543]'
                    }`}
                  >
                    {formatDisplayDate(d)}
                  </button>
                ))}
              </div>
            )}
            {leads.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF0F4] pt-3">
                <span className="text-[11px] text-[#6B778C] tabular-nums">
                  Showing {filteredLeads.length} of {leads.length} inquiries
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteAllConfirmText('');
                    setShowDeleteAllModal(true);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#B42318]/30 bg-[#FEF3F2] px-3 text-[11px] font-semibold text-[#B42318] transition-colors hover:bg-[#FEE4E2] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete All ({leads.length})</span>
                </button>
              </div>
            )}
          </section>

          {filteredLeads.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4DAE4] bg-white px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F8F1E4] text-[#0E1E33]">
                <Inbox className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-4 text-2xl font-bold text-[#0E1E33]">
                No inquiries for this selection
              </h3>
              <p className="mt-1 text-xs text-[#526071]">
                Select another date or clear filters to browse all records.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden overflow-hidden rounded-2xl border border-[#E1E5EC] bg-white lg:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E1E5EC] bg-[#F4F5F7] text-[11px] font-semibold text-[#526071]">
                      <tr>
                        <th className="px-4 py-3.5">ID</th>
                        <th className="px-4 py-3.5">Date</th>
                        <th className="px-4 py-3.5">Customer</th>
                        <th className="px-4 py-3.5">Mobile No.</th>
                        <th className="px-4 py-3.5">Interest &amp; Budget</th>
                        <th className="px-4 py-3.5">Stage / Staff</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF0F4]">
                      {filteredLeads.map((lead) => (
                        <tr
                          key={lead.ID || `${lead['Full Name']}-${lead['Mobile No']}`}
                          className="transition-colors hover:bg-[#F4F5F7]/65"
                        >
                          <td className="px-4 py-3.5 font-semibold text-[#0E1E33] tabular-nums whitespace-nowrap">
                            {lead.ID}
                          </td>
                          <td className="px-4 py-3.5 text-[#273447] tabular-nums whitespace-nowrap">
                            {formatDisplayDate(lead.Date)}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-[#0E1726]">
                              {lead['Full Name'] || '—'}
                            </div>
                            {lead['CP Name'] && (
                              <div className="text-[11px] text-[#6B778C]">
                                CP: {lead['CP Name']}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-[#0E1726] tabular-nums whitespace-nowrap">
                            {lead['Mobile No'] || '—'}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-[#0E1726]">
                              {lead['Interested In'] || '—'}
                            </div>
                            <div className="text-[11px] text-[#6B778C] tabular-nums">
                              {lead['Preferred Budget'] || 'Budget N/A'}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-[#0E1E33]">
                              {lead.Stage || 'New'}
                            </div>
                            <div className="text-[11px] text-[#6B778C]">
                              {lead['Assigned To'] || 'Unassigned'}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setSlipLead(lead)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E1E5EC] bg-white text-[#526071] hover:border-[#C99543] hover:text-[#0E1E33] cursor-pointer"
                                aria-label={`Print slip for ${lead['Full Name']}`}
                                title="View / Print Slip"
                              >
                                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingLead(lead)}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C99543]/60 bg-[#F8F1E4] px-3 py-1.5 text-xs font-semibold text-[#0E1E33] transition-colors hover:bg-[#EFE2CB] whitespace-nowrap cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Edit Details</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(lead)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#B42318]/25 bg-[#FEF3F2] text-[#B42318] transition-colors hover:bg-[#FEE4E2] cursor-pointer"
                                aria-label={`Delete inquiry ${lead.ID} for ${lead['Full Name']}`}
                                title="Delete Inquiry"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile & Tablet Row Cards */}
              <div className="space-y-3 lg:hidden">
                {filteredLeads.map((lead) => (
                  <div
                    key={lead.ID || `${lead['Full Name']}-${lead['Mobile No']}`}
                    className="flex flex-col gap-3 rounded-2xl border border-[#E1E5EC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#526071]">
                        <span className="font-semibold text-[#0E1E33] tabular-nums">
                          {lead.ID}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatDisplayDate(lead.Date)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#0E1E33]">
                          {lead.Stage || 'New'}
                        </span>
                      </div>
                      <h3 className="font-display mt-1 truncate text-xl font-bold text-[#0E1726]">
                        {lead['Full Name'] || 'Unnamed Lead'}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#526071] tabular-nums">
                        {lead['Mobile No'] || '—'}
                        {lead['Interested In'] ? ` · ${lead['Interested In']}` : ''}
                        {lead['Assigned To'] ? ` · ${lead['Assigned To']}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSlipLead(lead)}
                        className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#E1E5EC] bg-[#F4F5F7] text-[#526071] hover:border-[#C99543] hover:text-[#0E1E33] cursor-pointer"
                        aria-label={`Print slip for ${lead['Full Name']}`}
                      >
                        <Printer className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingLead(lead)}
                        className="inline-flex min-h-[44px] flex-1 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#C99543]/60 bg-[#F8F1E4] px-4 py-2 text-xs font-semibold text-[#0E1E33] hover:bg-[#EFE2CB] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit Details</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(lead)}
                        className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#B42318]/25 bg-[#FEF3F2] text-[#B42318] hover:bg-[#FEE4E2] cursor-pointer"
                        aria-label={`Delete inquiry ${lead.ID} for ${lead['Full Name']}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {editingLead && (
        <EditLeadModal
          lead={editingLead}
          staffMembers={settings.staffMembers}
          onClose={() => setEditingLead(null)}
          onSave={onUpdateLead}
          onRequestDelete={(lead) => setDeleteTarget(lead)}
        />
      )}

      {slipLead && (
        <CustomerSlipModal lead={slipLead} onClose={() => setSlipLead(null)} />
      )}

      {showReportModal && (
        <ShareReportModal
          leads={leads}
          settings={settings}
          initialDate={reportInitialDate}
          initialMode="day"
          onClose={() => setShowReportModal(false)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#091524]/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-lead-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E1E5EC] bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEF3F2] text-[#B42318]">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3
              id="delete-lead-title"
              className="font-display mt-4 text-center text-2xl font-bold text-[#0E1E33]"
            >
              Delete Inquiry?
            </h3>
            <p className="mt-2 text-center text-xs leading-relaxed text-[#526071]">
              Are you sure you want to remove{' '}
              <strong className="text-[#0E1726]">
                {deleteTarget['Full Name'] || 'this inquiry'}
              </strong>{' '}
              (<span className="tabular-nums font-semibold">{deleteTarget.ID}</span> ·{' '}
              <span className="tabular-nums">{deleteTarget['Mobile No']}</span>)?
            </p>
            <p className="mt-1.5 text-center text-[11px] text-[#6B778C]">
              Date: {formatDisplayDate(deleteTarget.Date)}
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="min-h-[44px] rounded-xl border border-[#D4DAE4] bg-white px-4 text-xs font-semibold text-[#526071] hover:border-[#0E1E33] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#B42318] px-4 text-xs font-semibold text-white hover:bg-[#912018] disabled:opacity-70 cursor-pointer"
              >
                {deleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Deleting…</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete ALL Confirmation Dialog */}
      {showDeleteAllModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#091524]/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-all-leads-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E1E5EC] bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEF3F2] text-[#B42318]">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3
              id="delete-all-leads-title"
              className="font-display mt-4 text-center text-2xl font-bold text-[#0E1E33]"
            >
              Delete All {leads.length} Inquiries?
            </h3>
            <p className="mt-2 text-center text-xs leading-relaxed text-[#526071]">
              This permanently removes all <strong>{leads.length}</strong> current inquiries across every device so they will not reappear when you reopen the app.
            </p>

            <div className="mt-4">
              <label
                htmlFor="confirm-delete-all-input"
                className="mb-1.5 block text-center text-[11px] font-semibold text-[#273447]"
              >
                Type <strong>DELETE</strong> to confirm
              </label>
              <input
                id="confirm-delete-all-input"
                type="text"
                value={deleteAllConfirmText}
                onChange={(e) => setDeleteAllConfirmText(e.target.value)}
                placeholder="DELETE"
                autoComplete="off"
                className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-[#F4F5F7] px-3 text-center text-sm font-bold tracking-widest text-[#0E1726] uppercase focus:border-[#B42318] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteAllModal(false);
                  setDeleteAllConfirmText('');
                }}
                disabled={deletingAll}
                className="min-h-[44px] rounded-xl border border-[#D4DAE4] bg-white px-4 text-xs font-semibold text-[#526071] hover:border-[#0E1E33] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteAll()}
                disabled={
                  deletingAll ||
                  deleteAllConfirmText.trim().toUpperCase() !== 'DELETE'
                }
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#B42318] px-4 text-xs font-semibold text-white hover:bg-[#912018] disabled:opacity-45 cursor-pointer"
              >
                {deletingAll ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Deleting…</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete All</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
