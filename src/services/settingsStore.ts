import type {
  ActivityEntry,
  AppSettings,
  Lead,
  LeadStage,
  StaffAccount,
  StaffLoginRecord,
} from '../types';

export const SETTINGS_STORAGE_KEY = 'winston_app_settings_v1';
const SETTINGS_KEY = SETTINGS_STORAGE_KEY;
const META_KEY = 'winston_lead_meta_v1';
const ACTIVITY_KEY = 'winston_lead_activity_v1';
export const LOGIN_HISTORY_STORAGE_KEY = 'winston_staff_login_history_v1';
const OWNER_PHONE_LEGACY_KEY = 'winston_owner_whatsapp';

export const DEFAULT_SETTINGS: AppSettings = {
  adminPin: '1234',
  ownerWhatsapp: '',
  brochureUrl: '',
  floorPlanUrl: '',
  locationPinUrl: '',
  whatsappTemplate:
    'Namaste {name}, thank you for visiting {project} at Ambli-Billionaire Street Corner and showing interest{interest}. Our team would be delighted to share floor plans, availability, and assist you further. When would be a convenient time to speak?',
  staffMembers: [],
  staffAccounts: [],
};

export interface LeadMetaPatch {
  Stage?: LeadStage;
  'Next Follow Up'?: string;
  'Assigned To'?: string;
  'Best Time to Reach'?: string;
}

const BEST_TIME_BY_PHONE_KEY = 'winston_best_time_by_phone_v1';

export function saveBestTimeForPhone(phone10: string, bestTime: string): void {
  if (!phone10 || !bestTime) return;
  try {
    const raw = localStorage.getItem(BEST_TIME_BY_PHONE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[phone10] = bestTime;
    localStorage.setItem(BEST_TIME_BY_PHONE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function loadBestTimeByPhoneMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(BEST_TIME_BY_PHONE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function deriveStaffMembers(accounts: StaffAccount[]): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const acc of accounts) {
    const clean = acc.name.trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      names.push(clean);
    }
  }
  return names;
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const legacyOwner = localStorage.getItem(OWNER_PHONE_LEGACY_KEY) || '';
    if (!raw) {
      return { ...DEFAULT_SETTINGS, ownerWhatsapp: legacyOwner };
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const staffAccounts: StaffAccount[] = Array.isArray(parsed.staffAccounts)
      ? parsed.staffAccounts
          .filter(
            (a): a is StaffAccount =>
              !!a &&
              typeof a.id === 'string' &&
              typeof a.name === 'string' &&
              typeof a.loginId === 'string' &&
              typeof a.pin === 'string'
          )
          .map((a) => ({
            ...a,
            phone: typeof a.phone === 'string' ? a.phone : '',
          }))
      : [];

    const derivedNames = deriveStaffMembers(staffAccounts);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      ownerWhatsapp: parsed.ownerWhatsapp ?? legacyOwner,
      adminPin:
        typeof parsed.adminPin === 'string' && parsed.adminPin.trim()
          ? parsed.adminPin.trim()
          : DEFAULT_SETTINGS.adminPin,
      staffAccounts,
      staffMembers: derivedNames,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  const normalized: AppSettings = {
    ...settings,
    staffMembers: deriveStaffMembers(settings.staffAccounts),
  };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(normalized));
    if (normalized.ownerWhatsapp.trim()) {
      localStorage.setItem(OWNER_PHONE_LEGACY_KEY, normalized.ownerWhatsapp.trim());
    } else {
      localStorage.removeItem(OWNER_PHONE_LEGACY_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadLeadMetaMap(): Record<string, LeadMetaPatch> {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLeadMetaPatch(leadId: string, patch: LeadMetaPatch): void {
  if (!leadId) return;
  try {
    const map = loadLeadMetaMap();
    map[leadId] = { ...(map[leadId] || {}), ...patch };
    localStorage.setItem(META_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function mergeLeadMeta(leads: Lead[]): Lead[] {
  const map = loadLeadMetaMap();
  const phoneMap = loadBestTimeByPhoneMap();
  return leads.map((lead) => {
    const local = map[lead.ID];
    const digits = (lead['Mobile No'] || '').replace(/\D/g, '');
    const phone10 = digits.length >= 10 ? digits.slice(-10) : '';
    return {
      ...lead,
      Stage: lead.Stage || local?.Stage || 'New',
      'Next Follow Up': lead['Next Follow Up'] || local?.['Next Follow Up'] || '',
      'Assigned To': lead['Assigned To'] || local?.['Assigned To'] || '',
      'Best Time to Reach':
        lead['Best Time to Reach'] ||
        local?.['Best Time to Reach'] ||
        (phone10 ? phoneMap[phone10] || '' : ''),
    };
  });
}

export function loadActivityMap(): Record<string, ActivityEntry[]> {
  try {
    const raw = localStorage.getItem(ACTIVITY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function appendActivity(
  leadId: string,
  action: string,
  actor?: string
): ActivityEntry[] {
  if (!leadId) return [];
  const map = loadActivityMap();
  const existing = Array.isArray(map[leadId]) ? map[leadId] : [];
  const entry: ActivityEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    action,
    actor,
  };
  const updated = [entry, ...existing].slice(0, 30);
  map[leadId] = updated;
  try {
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export function getLeadActivity(leadId: string): ActivityEntry[] {
  const map = loadActivityMap();
  return Array.isArray(map[leadId]) ? map[leadId] : [];
}

export function loadLoginHistory(): StaffLoginRecord[] {
  try {
    const raw = localStorage.getItem(LOGIN_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is StaffLoginRecord =>
        !!r &&
        typeof r.id === 'string' &&
        typeof r.accountId === 'string' &&
        typeof r.name === 'string' &&
        typeof r.loginId === 'string' &&
        typeof r.loggedInAt === 'string' &&
        typeof r.isActive === 'boolean'
    );
  } catch {
    return [];
  }
}

export function saveLoginHistory(records: StaffLoginRecord[]): void {
  try {
    localStorage.setItem(LOGIN_HISTORY_STORAGE_KEY, JSON.stringify(records.slice(0, 60)));
  } catch {
    // Ignore storage errors
  }
}

export function recordStaffLogin(account: StaffAccount): {
  record: StaffLoginRecord;
  history: StaffLoginRecord[];
} {
  const nowIso = new Date().toISOString();
  const existing = loadLoginHistory().map((r) =>
    r.accountId === account.id && r.isActive
      ? { ...r, isActive: false, loggedOutAt: nowIso }
      : r
  );
  const record: StaffLoginRecord = {
    id: `login-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    accountId: account.id,
    name: account.name,
    phone: (account.phone || '').trim(),
    role: account.role,
    loginId: account.loginId,
    loggedInAt: nowIso,
    isActive: true,
  };
  const history = [record, ...existing].slice(0, 60);
  saveLoginHistory(history);
  return { record, history };
}

export function recordStaffLogout(accountId: string): StaffLoginRecord[] {
  const nowIso = new Date().toISOString();
  const history = loadLoginHistory().map((r) =>
    r.accountId === accountId && r.isActive
      ? { ...r, isActive: false, loggedOutAt: nowIso }
      : r
  );
  saveLoginHistory(history);
  return history;
}

export function syncPhoneInLoginHistory(
  accountId: string,
  phone: string
): StaffLoginRecord[] {
  const history = loadLoginHistory().map((r) =>
    r.accountId === accountId && r.isActive ? { ...r, phone: phone.trim() } : r
  );
  saveLoginHistory(history);
  return history;
}

export function clearEndedLoginHistory(): StaffLoginRecord[] {
  const activeOnly = loadLoginHistory().filter((r) => r.isActive);
  saveLoginHistory(activeOnly);
  return activeOnly;
}
