import type { ActivityEntry, AppSettings, Lead, LeadStage } from '../types';

const SETTINGS_KEY = 'winston_app_settings_v1';
const META_KEY = 'winston_lead_meta_v1';
const ACTIVITY_KEY = 'winston_lead_activity_v1';
const OWNER_PHONE_LEGACY_KEY = 'winston_owner_whatsapp';

export const DEFAULT_SETTINGS: AppSettings = {
  adminPin: '1234',
  ownerWhatsapp: '',
  brochureUrl: '',
  floorPlanUrl: '',
  locationPinUrl: '',
  whatsappTemplate:
    'Namaste {name}, thank you for visiting {project} at Ambli-Billionaire Street Corner and showing interest{interest}. Our team would be delighted to share floor plans, availability, and assist you further. When would be a convenient time to speak?',
  staffMembers: ['Sales Desk'],
};

export interface LeadMetaPatch {
  Stage?: LeadStage;
  'Next Follow Up'?: string;
  'Assigned To'?: string;
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const legacyOwner = localStorage.getItem(OWNER_PHONE_LEGACY_KEY) || '';
    if (!raw) {
      return { ...DEFAULT_SETTINGS, ownerWhatsapp: legacyOwner };
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      ownerWhatsapp: parsed.ownerWhatsapp ?? legacyOwner,
      adminPin:
        typeof parsed.adminPin === 'string' && parsed.adminPin.trim()
          ? parsed.adminPin.trim()
          : DEFAULT_SETTINGS.adminPin,
      staffMembers:
        Array.isArray(parsed.staffMembers) && parsed.staffMembers.length > 0
          ? parsed.staffMembers.filter((s) => typeof s === 'string' && s.trim())
          : DEFAULT_SETTINGS.staffMembers,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    if (settings.ownerWhatsapp.trim()) {
      localStorage.setItem(OWNER_PHONE_LEGACY_KEY, settings.ownerWhatsapp.trim());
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
  return leads.map((lead) => {
    const local = map[lead.ID];
    return {
      ...lead,
      Stage: lead.Stage || local?.Stage || 'New',
      'Next Follow Up': lead['Next Follow Up'] || local?.['Next Follow Up'] || '',
      'Assigned To': lead['Assigned To'] || local?.['Assigned To'] || '',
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
