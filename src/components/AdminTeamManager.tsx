import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  Trash2,
  Eye,
  EyeOff,
  Copy,
  Check,
  ShieldAlert,
  Users,
  MessageCircle,
  Phone,
  LogOut,
  Clock,
  Pencil,
  X,
  History,
  Smartphone,
  Unlink,
  Loader2,
  Mail,
} from 'lucide-react';
import type { StaffAccount, StaffLoginRecord, StaffRole } from '../types';
import { formatTimestamp, getTodayISO, normalizePhone10 } from '../services/sheetsApi';

interface AdminTeamManagerProps {
  accounts: StaffAccount[];
  loginHistory: StaffLoginRecord[];
  onAddAccount: (account: Omit<StaffAccount, 'id' | 'createdAt'>) => Promise<void>;
  onRemoveAccount: (accountId: string) => Promise<void>;
  onUpdatePhone: (accountId: string, phone: string) => Promise<void>;
  onUpdateEmail: (accountId: string, email: string) => Promise<void>;
  onUnlinkDevice: (accountId: string) => Promise<void>;
  onForceLogout: (accountId: string) => Promise<void>;
  onClearEndedHistory: () => Promise<void>;
}

const inputCls =
  'w-full min-h-[44px] rounded-xl border border-[#D4DAE4] bg-white px-3.5 py-2 text-sm text-[#0E1726] placeholder:text-[#8A96A8] focus:border-[#0E1E33] focus:outline-none focus:ring-2 focus:ring-[#C99543]/25';

const labelCls = 'mb-1.5 block text-xs font-semibold text-[#273447]';

function getWhatsAppDigits(rawPhone?: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export const AdminTeamManager: React.FC<AdminTeamManagerProps> = ({
  accounts,
  loginHistory,
  onAddAccount,
  onRemoveAccount,
  onUpdatePhone,
  onUpdateEmail,
  onUnlinkDevice,
  onForceLogout,
  onClearEndedHistory,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffRole>('Marketing');
  const [loginId, setLoginId] = useState('');
  const [pin, setPin] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealedPins, setRevealedPins] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<StaffAccount | null>(null);
  const [editingPhoneId, setEditingPhoneId] = useState<string | null>(null);
  const [editingPhoneValue, setEditingPhoneValue] = useState('');
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null);
  const [editingEmailValue, setEditingEmailValue] = useState('');

  // Active logged-in sessions (only for accounts that still exist)
  const activeSessions = useMemo(() => {
    const accountMap = new Map(accounts.map((a) => [a.id, a]));
    const seenAccounts = new Set<string>();
    const list: StaffLoginRecord[] = [];
    for (const rec of loginHistory) {
      if (!rec.isActive) continue;
      if (seenAccounts.has(rec.accountId)) continue;
      const account = accountMap.get(rec.accountId);
      if (!account) continue;
      seenAccounts.add(rec.accountId);
      list.push({
        ...rec,
        name: account.name,
        phone: (account.phone || rec.phone || '').trim(),
        role: account.role,
        loginId: account.loginId,
      });
    }
    return list;
  }, [loginHistory, accounts]);

  const activeAccountIds = useMemo(
    () => new Set(activeSessions.map((s) => s.accountId)),
    [activeSessions]
  );

  const loginsTodayCount = useMemo(() => {
    const today = getTodayISO();
    return loginHistory.filter((rec) => {
      const dt = new Date(rec.loggedInAt);
      if (Number.isNaN(dt.getTime())) return false;
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(dt.getDate()).padStart(2, '0')}`;
      return iso === today;
    }).length;
  }, [loginHistory]);

  const hasEndedHistory = useMemo(
    () => loginHistory.some((r) => !r.isActive),
    [loginHistory]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanLogin = loginId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');
    const cleanPin = pin.trim();

    if (!cleanName) {
      setError('Enter the team member’s full name.');
      return;
    }
    if (normalizePhone10(cleanPhone).length < 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid Google email address or leave it blank.');
      return;
    }
    if (!cleanLogin || cleanLogin.length < 3) {
      setError('Login ID must be at least 3 letters, numbers, _ or -.');
      return;
    }
    if (accounts.some((a) => a.loginId.toLowerCase() === cleanLogin)) {
      setError(`Login ID "${cleanLogin}" is already in use. Choose another ID.`);
      return;
    }
    if (!/^\d{4,8}$/.test(cleanPin)) {
      setError('PIN must be 4 to 8 digits.');
      return;
    }

    setIsCreating(true);
    try {
      await onAddAccount({
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        role,
        loginId: cleanLogin,
        pin: cleanPin,
      });

      setName('');
      setPhone('');
      setEmail('');
      setLoginId('');
      setPin('');
      setRole('Marketing');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create staff login.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const toggleReveal = (id: string) => {
    setRevealedPins((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const startEditPhone = (acc: StaffAccount) => {
    setEditingPhoneId(acc.id);
    setEditingPhoneValue(acc.phone || '');
  };

  const saveEditPhone = async (accountId: string) => {
    const cleaned = editingPhoneValue.trim();
    if (cleaned && normalizePhone10(cleaned).length < 10) {
      return;
    }
    await onUpdatePhone(accountId, cleaned);
    setEditingPhoneId(null);
    setEditingPhoneValue('');
  };

  const startEditEmail = (acc: StaffAccount) => {
    setEditingEmailId(acc.id);
    setEditingEmailValue(acc.email || '');
  };

  const saveEditEmail = async (accountId: string) => {
    const cleaned = editingEmailValue.trim().toLowerCase();
    if (cleaned && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      return;
    }
    await onUpdateEmail(accountId, cleaned);
    setEditingEmailId(null);
    setEditingEmailValue('');
  };

  const getShareText = (acc: StaffAccount) => {
    const portalUrl =
      typeof window !== 'undefined' ? window.location.origin : '';
    return [
      `THE WINSTON by Anjaney — Staff Login`,
      `Name: ${acc.name} (${acc.role})`,
      acc.phone ? `Mobile: ${acc.phone}` : '',
      acc.email ? `Gmail: ${acc.email}` : '',
      `Login ID: ${acc.loginId}`,
      `PIN: ${acc.pin}`,
      portalUrl ? `Portal: ${portalUrl}` : '',
      ``,
      `Sign in on the Follow-Up tab using your Mobile No. + PIN${acc.email ? ' or 1-tap Gmail ID' : ''}.`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const getWhatsAppShareUrl = (acc: StaffAccount) => {
    const waDigits = getWhatsAppDigits(acc.phone);
    const text = encodeURIComponent(getShareText(acc));
    return waDigits
      ? `https://wa.me/${waDigits}?text=${text}`
      : `https://wa.me/?text=${text}`;
  };

  const handleCopyCredentials = async (acc: StaffAccount) => {
    const text = getShareText(acc);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopiedId(acc.id);
    window.setTimeout(
      () => setCopiedId((prev) => (prev === acc.id ? null : prev)),
      2000
    );
  };

  return (
    <div className="space-y-6">
      {/* Live Login Summary KPIs */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-[#526071]">
              Logged In Now
            </p>
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                activeSessions.length > 0 ? 'bg-[#0F6A4A]' : 'bg-[#CBD2DC]'
              }`}
              aria-hidden="true"
            />
          </div>
          <p
            className={`font-display mt-1 text-3xl font-bold tabular-nums sm:text-4xl ${
              activeSessions.length > 0 ? 'text-[#0F6A4A]' : 'text-[#0E1E33]'
            }`}
          >
            {activeSessions.length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#526071]">Total Team</p>
          <p className="font-display mt-1 text-3xl font-bold text-[#0E1E33] tabular-nums sm:text-4xl">
            {accounts.length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#526071]">
            Logins Today
          </p>
          <p className="font-display mt-1 text-3xl font-bold text-[#0E1E33] tabular-nums sm:text-4xl">
            {loginsTodayCount}
          </p>
        </div>
      </div>

      {/* Currently Logged In Section */}
      <section className="overflow-hidden rounded-2xl border border-[#E1E5EC] bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-[#EDF0F4] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                activeSessions.length > 0
                  ? 'bg-[#EDF7F3] text-[#0F6A4A]'
                  : 'bg-[#F4F5F7] text-[#6B778C]'
              }`}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
                Currently Logged In ({activeSessions.length})
              </h3>
              <p className="text-xs text-[#526071]">
                Live list of Marketing &amp; Sales members signed in right now.
              </p>
            </div>
          </div>
        </div>

        {activeSessions.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-xs font-semibold text-[#273447]">
              No team members are currently logged in.
            </p>
            <p className="mt-1 text-[11px] text-[#6B778C]">
              When a staff member signs in on the Follow-Up tab, their name, mobile number, and login time appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EDF0F4]">
            {activeSessions.map((session) => {
              const waDigits = getWhatsAppDigits(session.phone);
              return (
                <div
                  key={session.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-[#0F6A4A]"
                        aria-hidden="true"
                      />
                      <span className="font-display text-xl font-bold text-[#0E1E33]">
                        {session.name}
                      </span>
                      <span className="rounded-md border border-[#E1E5EC] bg-[#F4F5F7] px-2 py-0.5 text-[11px] font-semibold text-[#273447]">
                        {session.role}
                      </span>
                      <span className="text-[11px] font-semibold text-[#0F6A4A]">
                        Active
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526071]">
                      {session.phone ? (
                        <a
                          href={`tel:${session.phone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#0E1726] tabular-nums hover:text-[#0E1E33] hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5 text-[#C99543]" aria-hidden="true" />
                          <span>{session.phone}</span>
                        </a>
                      ) : (
                        <span className="text-[#8A96A8]">No mobile saved</span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        ID:{' '}
                        <strong className="text-[#0E1E33]">
                          {session.loginId}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3 w-3 text-[#6B778C]" aria-hidden="true" />
                        <span>In: {formatTimestamp(session.loggedInAt)}</span>
                      </span>
                      {session.deviceLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Smartphone className="h-3 w-3 text-[#6B778C]" aria-hidden="true" />
                            <span>{session.deviceLabel}</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {session.phone && (
                      <a
                        href={`tel:${session.phone.replace(/\s+/g, '')}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4DAE4] bg-white px-3 text-xs font-semibold text-[#0E1E33] hover:border-[#C99543]"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Call</span>
                      </a>
                    )}
                    {waDigits && (
                      <a
                        href={`https://wa.me/${waDigits}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#0F6A4A]/30 bg-[#EDF7F3] text-[#0F6A4A] hover:bg-[#DCEFE7]"
                        aria-label={`Message ${session.name} on WhatsApp`}
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void onForceLogout(session.accountId)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#B42318]/25 bg-[#FEF3F2] px-3 text-xs font-semibold text-[#B42318] hover:bg-[#FEE4E2] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create Marketing / Sales Account */}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="rounded-2xl border border-[#E1E5EC] bg-white p-5 sm:p-6"
        noValidate
      >
        <div className="mb-4 flex items-center gap-2.5 border-b border-[#EDF0F4] pb-3">
          <UserPlus className="h-5 w-5 text-[#C99543]" aria-hidden="true" />
          <div>
            <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
              Add Marketing / Sales Person
            </h3>
            <p className="text-xs text-[#526071]">
              Only Admin can create Login IDs and PINs — synced live across all phones.
            </p>
          </div>
        </div>

        {error && (
          <div
            className="mb-4 rounded-xl border border-[#B42318]/25 bg-[#FEF3F2] px-4 py-2.5 text-xs font-medium text-[#912018]"
            role="alert"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="staff-full-name" className={labelCls}>
              Full Name <span className="text-[#C99543]">*</span>
            </label>
            <input
              id="staff-full-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rohan Mehta"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="staff-phone" className={labelCls}>
              Mobile No. <span className="text-[#C99543]">*</span>
            </label>
            <input
              id="staff-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 98765 43210"
              className={`${inputCls} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="staff-role" className={labelCls}>
              Department / Role
            </label>
            <select
              id="staff-role"
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
              className={inputCls}
            >
              <option value="Marketing">Marketing</option>
              <option value="Sales">Sales</option>
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="staff-login-id" className={labelCls}>
              Login ID <span className="text-[#C99543]">*</span>
            </label>
            <input
              id="staff-login-id"
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              value={loginId}
              onChange={(e) =>
                setLoginId(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))
              }
              placeholder="e.g. rohan01"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="staff-pin" className={labelCls}>
              Login PIN (4–8 digits) <span className="text-[#C99543]">*</span>
            </label>
            <div className="relative">
              <input
                id="staff-pin"
                type={showNewPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={8}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="e.g. 2468"
                className={`${inputCls} pr-10 tabular-nums`}
              />
              <button
                type="button"
                onClick={() => setShowNewPin((v) => !v)}
                aria-label={showNewPin ? 'Hide PIN' : 'Show PIN'}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B778C] hover:text-[#0E1E33] cursor-pointer"
              >
                {showNewPin ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="staff-email" className={labelCls}>
              Gmail ID (1-Tap Login)
            </label>
            <input
              id="staff-email"
              type="email"
              autoCapitalize="none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. rohan@gmail.com"
              className={inputCls}
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={isCreating}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0E1E33] px-6 text-xs font-semibold text-white ring-1 ring-[#C99543]/40 transition-colors hover:bg-[#091524] disabled:opacity-65 cursor-pointer"
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#E0B46C]" aria-hidden="true" />
            ) : (
              <UserPlus className="h-4 w-4 text-[#E0B46C]" aria-hidden="true" />
            )}
            <span>{isCreating ? 'Creating…' : 'Create Staff Login'}</span>
          </button>
        </div>
      </form>

      {/* Active Accounts List */}
      <section className="overflow-hidden rounded-2xl border border-[#E1E5EC] bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-[#EDF0F4] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-[#0E1E33]" aria-hidden="true" />
            <div>
              <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
                Sales &amp; Marketing Access
              </h3>
              <p className="text-xs text-[#526071] tabular-nums">
                {accounts.length} authorized{' '}
                {accounts.length === 1 ? 'account' : 'accounts'} — removing an account immediately revokes their access.
              </p>
            </div>
          </div>
        </div>

        {accounts.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F8F1E4] text-[#0E1E33]">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-semibold text-[#0E1E33]">
              No Marketing or Sales logins created yet
            </p>
            <p className="mt-1 text-xs text-[#526071]">
              Create a Login ID and PIN above so your team can sign in and view submitted inquiries.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E1E5EC] bg-[#F4F5F7] text-[11px] font-semibold text-[#526071]">
                  <tr>
                    <th className="px-5 py-3.5">Team Member</th>
                    <th className="px-4 py-3.5">Mobile No.</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Login ID</th>
                    <th className="px-4 py-3.5">PIN</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF0F4]">
                  {accounts.map((acc) => {
                    const revealed = !!revealedPins[acc.id];
                    const isLoggedIn = activeAccountIds.has(acc.id);
                    const isEditingPhone = editingPhoneId === acc.id;
                    const isEditingEmail = editingEmailId === acc.id;
                    return (
                      <tr key={acc.id} className="hover:bg-[#F4F5F7]/65">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-[#0E1726]">
                            {acc.name}
                          </div>
                          <div className="text-[11px] text-[#6B778C]">
                            {acc.role}
                          </div>
                          {isEditingEmail ? (
                            <div className="mt-1 flex items-center gap-1">
                              <input
                                type="email"
                                autoCapitalize="none"
                                value={editingEmailValue}
                                onChange={(e) => setEditingEmailValue(e.target.value)}
                                placeholder="name@gmail.com"
                                className="h-7 w-40 rounded-md border border-[#0E1E33] bg-white px-2 text-[11px] text-[#0E1726] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => void saveEditEmail(acc.id)}
                                className="inline-flex h-6 w-6 items-center justify-center rounded bg-[#0E1E33] text-white cursor-pointer"
                                aria-label="Save Gmail ID"
                              >
                                <Check className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingEmailId(null)}
                                className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#D4DAE4] text-[#526071] cursor-pointer"
                                aria-label="Cancel Gmail edit"
                              >
                                <X className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#6B778C]">
                              <span className="max-w-[160px] truncate">
                                {acc.email || 'Add Gmail ID'}
                              </span>
                              <button
                                type="button"
                                onClick={() => startEditEmail(acc)}
                                className="inline-flex h-5 w-5 items-center justify-center rounded text-[#8A96A8] hover:bg-[#EDF0F4] hover:text-[#0E1E33] cursor-pointer"
                                aria-label={`Edit Gmail ID for ${acc.name}`}
                              >
                                <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {isEditingPhone ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="tel"
                                inputMode="tel"
                                value={editingPhoneValue}
                                onChange={(e) =>
                                  setEditingPhoneValue(e.target.value)
                                }
                                placeholder="10-digit mobile"
                                className="h-8 w-32 rounded-lg border border-[#0E1E33] bg-white px-2 text-xs text-[#0E1726] tabular-nums focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => void saveEditPhone(acc.id)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#0E1E33] text-white cursor-pointer"
                                aria-label="Save mobile number"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPhoneId(null)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#D4DAE4] text-[#526071] cursor-pointer"
                                aria-label="Cancel edit"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 tabular-nums">
                              {acc.phone ? (
                                <a
                                  href={`tel:${acc.phone.replace(/\s+/g, '')}`}
                                  className="font-medium text-[#0E1726] hover:text-[#0E1E33] hover:underline"
                                >
                                  {acc.phone}
                                </a>
                              ) : (
                                <span className="text-[#8A96A8]">Add number</span>
                              )}
                              <button
                                type="button"
                                onClick={() => startEditPhone(acc)}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#6B778C] hover:bg-[#EDF0F4] hover:text-[#0E1E33] cursor-pointer"
                                aria-label={`Edit mobile number for ${acc.name}`}
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {isLoggedIn ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F6A4A]">
                              <span
                                className="h-2 w-2 rounded-full bg-[#0F6A4A]"
                                aria-hidden="true"
                              />
                              Logged In
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#6B778C]">
                              <span
                                className="h-2 w-2 rounded-full bg-[#CBD2DC]"
                                aria-hidden="true"
                              />
                              Offline
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-[#0E1E33]">
                          {acc.loginId}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="inline-flex items-center gap-1.5 tabular-nums">
                            <span className="font-semibold text-[#0E1726]">
                              {revealed ? acc.pin : '••••'}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleReveal(acc.id)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6B778C] hover:bg-[#EDF0F4] hover:text-[#0E1E33] cursor-pointer"
                              aria-label={revealed ? 'Hide PIN' : 'Show PIN'}
                            >
                              {revealed ? (
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            {acc.boundUid && (
                              <button
                                type="button"
                                onClick={() => void onUnlinkDevice(acc.id)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4DAE4] bg-white text-[#526071] hover:border-[#C99543] hover:text-[#0E1E33] cursor-pointer"
                                title="Unlink bound Google account"
                                aria-label={`Unlink Google device for ${acc.name}`}
                              >
                                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleCopyCredentials(acc)}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4DAE4] bg-white px-2.5 text-xs font-semibold text-[#273447] hover:border-[#C99543] hover:text-[#0E1E33] cursor-pointer"
                              title="Copy login credentials"
                            >
                              {copiedId === acc.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-[#0F6A4A]" aria-hidden="true" />
                                  <span className="text-[#0F6A4A]">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                            <a
                              href={getWhatsAppShareUrl(acc)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#0F6A4A]/30 bg-[#EDF7F3] text-[#0F6A4A] hover:bg-[#DCEFE7]"
                              aria-label={`Share login for ${acc.name} on WhatsApp`}
                              title="Share on WhatsApp"
                            >
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                            <button
                              type="button"
                              onClick={() => setRemoveTarget(acc)}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#B42318]/25 bg-[#FEF3F2] px-3 text-xs font-semibold text-[#B42318] hover:bg-[#FEE4E2] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-[#EDF0F4] md:hidden">
              {accounts.map((acc) => {
                const revealed = !!revealedPins[acc.id];
                const isLoggedIn = activeAccountIds.has(acc.id);
                const isEditingPhone = editingPhoneId === acc.id;
                const isEditingEmail = editingEmailId === acc.id;
                return (
                  <div key={acc.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#526071]">
                          <span>{acc.role}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            ID:{' '}
                            <strong className="text-[#0E1E33]">
                              {acc.loginId}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              isLoggedIn
                                ? 'inline-flex items-center gap-1 font-semibold text-[#0F6A4A]'
                                : 'text-[#6B778C]'
                            }
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isLoggedIn ? 'bg-[#0F6A4A]' : 'bg-[#CBD2DC]'
                              }`}
                              aria-hidden="true"
                            />
                            {isLoggedIn ? 'Logged In' : 'Offline'}
                          </span>
                        </div>
                        <h4 className="font-display mt-0.5 text-xl font-bold text-[#0E1726]">
                          {acc.name}
                        </h4>

                        {isEditingPhone ? (
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <input
                              type="tel"
                              inputMode="tel"
                              value={editingPhoneValue}
                              onChange={(e) =>
                                setEditingPhoneValue(e.target.value)
                              }
                              placeholder="10-digit mobile"
                              className="h-9 w-40 rounded-lg border border-[#0E1E33] bg-white px-2.5 text-xs text-[#0E1726] tabular-nums focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void saveEditPhone(acc.id)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0E1E33] text-white cursor-pointer"
                              aria-label="Save mobile number"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPhoneId(null)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4DAE4] text-[#526071] cursor-pointer"
                              aria-label="Cancel edit"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#526071] tabular-nums">
                            <Phone
                              className="h-3.5 w-3.5 text-[#C99543]"
                              aria-hidden="true"
                            />
                            {acc.phone ? (
                              <a
                                href={`tel:${acc.phone.replace(/\s+/g, '')}`}
                                className="font-medium text-[#0E1726]"
                              >
                                {acc.phone}
                              </a>
                            ) : (
                              <span className="text-[#8A96A8]">No mobile saved</span>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditPhone(acc)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6B778C] hover:bg-[#EDF0F4] hover:text-[#0E1E33] cursor-pointer"
                              aria-label={`Edit mobile number for ${acc.name}`}
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        )}

                        {isEditingEmail ? (
                          <div className="mt-1 flex items-center gap-1.5">
                            <input
                              type="email"
                              autoCapitalize="none"
                              value={editingEmailValue}
                              onChange={(e) => setEditingEmailValue(e.target.value)}
                              placeholder="name@gmail.com"
                              className="h-9 w-44 rounded-lg border border-[#0E1E33] bg-white px-2.5 text-xs text-[#0E1726] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void saveEditEmail(acc.id)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0E1E33] text-white cursor-pointer"
                              aria-label="Save Gmail ID"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingEmailId(null)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4DAE4] text-[#526071] cursor-pointer"
                              aria-label="Cancel Gmail edit"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#526071]">
                            <Mail
                              className="h-3.5 w-3.5 shrink-0 text-[#C99543]"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {acc.email || 'Add Gmail ID'}
                            </span>
                            <button
                              type="button"
                              onClick={() => startEditEmail(acc)}
                              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#6B778C] hover:bg-[#EDF0F4] hover:text-[#0E1E33] cursor-pointer"
                              aria-label={`Edit Gmail ID for ${acc.name}`}
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleReveal(acc.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E1E5EC] bg-[#F4F5F7] px-2.5 py-1.5 text-xs font-semibold text-[#0E1726] tabular-nums cursor-pointer"
                      >
                        <span>{revealed ? acc.pin : '••••'}</span>
                        {revealed ? (
                          <EyeOff className="h-3.5 w-3.5 text-[#6B778C]" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3.5 w-3.5 text-[#6B778C]" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyCredentials(acc)}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D4DAE4] bg-white px-3 text-xs font-semibold text-[#273447] cursor-pointer"
                      >
                        {copiedId === acc.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#0F6A4A]" aria-hidden="true" />
                            <span className="text-[#0F6A4A]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      <a
                        href={getWhatsAppShareUrl(acc)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-[40px] w-[44px] items-center justify-center rounded-xl border border-[#0F6A4A]/30 bg-[#EDF7F3] text-[#0F6A4A]"
                        aria-label={`Share ${acc.name} login on WhatsApp`}
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      </a>
                      {acc.boundUid && (
                        <button
                          type="button"
                          onClick={() => void onUnlinkDevice(acc.id)}
                          className="inline-flex h-[40px] w-[44px] items-center justify-center rounded-xl border border-[#D4DAE4] bg-white text-[#526071]"
                          aria-label={`Unlink Google device for ${acc.name}`}
                          title="Unlink Google account"
                        >
                          <Unlink className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setRemoveTarget(acc)}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#B42318]/25 bg-[#FEF3F2] px-3 text-xs font-semibold text-[#B42318] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Recent Login Activity Log */}
      <section className="overflow-hidden rounded-2xl border border-[#E1E5EC] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF0F4] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-[#0E1E33]" aria-hidden="true" />
            <div>
              <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
                Login History
              </h3>
              <p className="text-xs text-[#526071]">
                Recent sign-ins with name, mobile number, and timestamps.
              </p>
            </div>
          </div>

          {hasEndedHistory && (
            <button
              type="button"
              onClick={() => void onClearEndedHistory()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D4DAE4] bg-white px-3 text-xs font-semibold text-[#526071] hover:border-[#0E1E33] hover:text-[#0E1E33] cursor-pointer"
            >
              <span>Clear Ended</span>
            </button>
          )}
        </div>

        {loginHistory.length === 0 ? (
          <div className="px-6 py-8 text-center">
            <p className="text-xs text-[#6B778C]">
              No login activity recorded yet.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EDF0F4]">
            {loginHistory.slice(0, 30).map((rec) => (
              <div
                key={rec.id}
                className="flex flex-col gap-1.5 px-5 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-[#0E1726]">
                      {rec.name}
                    </span>
                    <span className="text-[11px] text-[#6B778C]">
                      {rec.role} · {rec.loginId}
                    </span>
                    {rec.phone && (
                      <>
                        <span aria-hidden="true" className="text-[#CBD2DC]">
                          ·
                        </span>
                        <a
                          href={`tel:${rec.phone.replace(/\s+/g, '')}`}
                          className="font-medium text-[#0E1E33] tabular-nums hover:underline"
                        >
                          {rec.phone}
                        </a>
                      </>
                    )}
                    {rec.deviceLabel && (
                      <>
                        <span aria-hidden="true" className="text-[#CBD2DC]">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#6B778C]">
                          <Smartphone className="h-3 w-3" aria-hidden="true" />
                          <span>{rec.deviceLabel}</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums">
                  <span className="text-[#526071]">
                    In: <strong className="text-[#0E1726]">{formatTimestamp(rec.loggedInAt)}</strong>
                  </span>
                  {rec.isActive ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0F6A4A]">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#0F6A4A]"
                        aria-hidden="true"
                      />
                      Active Now
                    </span>
                  ) : (
                    <span className="text-[#6B778C]">
                      Out: {rec.loggedOutAt ? formatTimestamp(rec.loggedOutAt) : '—'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirm Removal Dialog */}
      {removeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#091524]/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-staff-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E1E5EC] bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEF3F2] text-[#B42318]">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3
              id="remove-staff-title"
              className="font-display mt-4 text-center text-2xl font-bold text-[#0E1E33]"
            >
              Remove Team Member?
            </h3>
            <p className="mt-2 text-center text-xs leading-relaxed text-[#526071]">
              Remove <strong className="text-[#0E1726]">{removeTarget.name}</strong> ({removeTarget.role} · ID: <strong>{removeTarget.loginId}</strong>)? They will immediately lose access to submitted forms.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="min-h-[44px] rounded-xl border border-[#D4DAE4] bg-white px-4 text-xs font-semibold text-[#526071] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isRemoving}
                onClick={async () => {
                  setIsRemoving(true);
                  try {
                    await onRemoveAccount(removeTarget.id);
                    setRemoveTarget(null);
                  } finally {
                    setIsRemoving(false);
                  }
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#B42318] px-4 text-xs font-semibold text-white hover:bg-[#912018] disabled:opacity-70 cursor-pointer"
              >
                {isRemoving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>{isRemoving ? 'Removing…' : 'Remove Now'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
