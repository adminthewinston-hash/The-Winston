import { STAGE_OPTIONS, type AppSettings, type Lead, type LeadDraft, type LeadStage } from '../types';
import { mergeLeadMeta, saveBestTimeForPhone, saveLeadMetaPatch } from './settingsStore';

export const SHEETS_API_URL =
  'https://script.google.com/macros/s/AKfycbwPQpbIs-6x69ySdN6mSHtsDAdFZl7UhxwzYnw2Hjnww8oRUP2C35dYTtfZXXEunZQv0g/exec';

const CACHE_KEY = 'winston_leads_cache_v1';
const DELETED_KEY = 'winston_deleted_ids_v1';

// Inquiries cleared by Admin on 2026-12-26 (excluded globally because the Apps Script backend does not support action: "delete")
const CLEARED_LEGACY_LEAD_IDS = [
  'WIN-525018',
  'WIN-804175',
  'WIN-704472',
  'WIN-367020',
  'WIN-479471',
  'WIN-552253',
  'WIN-225941',
  'WIN-296287',
] as const;

export function normalizeLeadId(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 64);
}

export function loadDeletedIds(): Set<string> {
  const set = new Set<string>(CLEARED_LEGACY_LEAD_IDS);
  try {
    const raw = localStorage.getItem(DELETED_KEY);
    if (!raw) return set;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return set;
    for (const item of parsed) {
      const norm = normalizeLeadId(item);
      if (norm) set.add(norm);
    }
    return set;
  } catch {
    return set;
  }
}

export function addDeletedId(id: string): void {
  const norm = normalizeLeadId(id);
  if (!norm) return;
  try {
    const set = loadDeletedIds();
    set.add(norm);
    localStorage.setItem(DELETED_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeDeletedIds(extraIds?: Iterable<string>): Set<string> {
  const set = loadDeletedIds();
  if (extraIds) {
    for (const item of extraIds) {
      const norm = normalizeLeadId(item);
      if (norm) set.add(norm);
    }
    try {
      localStorage.setItem(DELETED_KEY, JSON.stringify(Array.from(set)));
    } catch {
      // Ignore storage quota errors
    }
  }
  return set;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeDateForInput(raw: unknown): string {
  if (!raw) return '';
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const dt = new Date(str);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return str.slice(0, 10);
  }

  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return str;
}

export function formatDisplayDate(raw: unknown): string {
  const iso = normalizeDateForInput(raw);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return String(raw || '—');
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimestamp(raw: unknown): string {
  if (!raw) return '';
  const str = String(raw).trim();
  const dt = new Date(str);
  if (Number.isNaN(dt.getTime())) return str;
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function normalizePhone10(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

function toBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    return s === 'true' || s === 'yes' || s === '1' || s === 'y';
  }
  return false;
}

function toStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function toStage(val: unknown): LeadStage | undefined {
  const s = toStr(val);
  if (!s) return undefined;
  const match = STAGE_OPTIONS.find(
    (opt) => opt.toLowerCase() === s.toLowerCase()
  );
  return match;
}

function normalizeLead(item: Record<string, unknown>, fallbackIndex: number): Lead {
  const idRaw = item.ID ?? item.id ?? `ROW-${fallbackIndex + 1}`;
  return {
    ID: toStr(idRaw),
    Date: normalizeDateForInput(item.Date ?? item.date),
    'Full Name': toStr(item['Full Name'] ?? item.fullName ?? item.name),
    'Mobile No': toStr(item['Mobile No'] ?? item.mobileNo ?? item.mobile),
    Email: toStr(item.Email ?? item.email),
    Address: toStr(item.Address ?? item.address),
    'Interested In': toStr(item['Interested In'] ?? item.interestedIn),
    'Preferred Budget': toStr(item['Preferred Budget'] ?? item.preferredBudget ?? item.budget),
    'Preferred Plot Size': toStr(
      item['Preferred Plot Size'] ?? item['Plot Size'] ?? item.preferredPlotSize ?? item.plotSize
    ),
    'Planning To Buy': toStr(item['Planning To Buy'] ?? item.planningToBuy),
    Purpose: toStr(item.Purpose ?? item.purpose),
    Source: toStr(item.Source ?? item.source),
    'Other Source': toStr(item['Other Source'] ?? item.otherSource),
    'CP Name': toStr(item['CP Name'] ?? item.cpName),
    'CP Contact': toStr(item['CP Contact'] ?? item.cpContact),
    'CP Firm': toStr(item['CP Firm'] ?? item.cpFirm),
    'Called Back': toBool(item['Called Back'] ?? item.calledBack),
    'No Answer': toBool(item['No Answer'] ?? item.noAnswer),
    'Follow Up Notes': toStr(item['Follow Up Notes'] ?? item.followUpNotes ?? item.notes),
    'Last Updated': toStr(item['Last Updated'] ?? item.lastUpdated),
    Stage: toStage(item.Stage ?? item.stage),
    'Next Follow Up': normalizeDateForInput(
      item['Next Follow Up'] ?? item.nextFollowUp
    ),
    'Assigned To': toStr(item['Assigned To'] ?? item.assignedTo ?? item['Handled By']),
    'Best Time to Reach': toStr(
      item['Best Time to Reach'] ??
        item['Best Time to Call'] ??
        item['Best Call Back Time'] ??
        item.bestTimeToReach
    ),
  };
}

export function sortLeadsNewestFirst(leads: Lead[]): Lead[] {
  return [...leads]
    .map((lead, idx) => ({ lead, idx }))
    .sort((a, b) => {
      const dateA = a.lead.Date || '';
      const dateB = b.lead.Date || '';
      if (dateA !== dateB) return dateB.localeCompare(dateA);

      const numA = parseInt(a.lead.ID.replace(/\D/g, ''), 10);
      const numB = parseInt(b.lead.ID.replace(/\D/g, ''), 10);
      if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
        return numB - numA;
      }
      return b.idx - a.idx;
    })
    .map((entry) => entry.lead);
}

export function loadCachedLeads(): Lead[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const deleted = loadDeletedIds();
    return Array.isArray(parsed)
      ? mergeLeadMeta(parsed).filter((l) => !deleted.has(normalizeLeadId(l.ID)))
      : [];
  } catch {
    return [];
  }
}

export function saveCachedLeads(leads: Lead[]): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(leads));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchLeads(extraDeletedIds?: Iterable<string>): Promise<Lead[]> {
  const response = await fetch(SHEETS_API_URL, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`Unable to reach Google Sheets (HTTP ${response.status}).`);
  }

  const text = await response.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('Google Sheets returned an unexpected response format.');
  }

  const rawArray = Array.isArray(json)
    ? json
    : json && typeof json === 'object' && Array.isArray((json as { data?: unknown[] }).data)
      ? (json as { data: unknown[] }).data
      : null;

  if (!rawArray) {
    throw new Error('Expected a JSON array of inquiries from the backend.');
  }

  const deleted = mergeDeletedIds(extraDeletedIds);
  const normalized = rawArray
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object')
    .map((entry, idx) => normalizeLead(entry, idx))
    .filter(
      (lead) =>
        (lead['Full Name'] || lead['Mobile No'] || lead.ID) &&
        !deleted.has(normalizeLeadId(lead.ID))
    );

  const merged = mergeLeadMeta(normalized);
  const sorted = sortLeadsNewestFirst(merged);
  saveCachedLeads(sorted);
  return sorted;
}

export async function addLead(draft: LeadDraft): Promise<void> {
  if (draft['Best Time to Reach']) {
    saveBestTimeForPhone(
      normalizePhone10(draft['Mobile No']),
      draft['Best Time to Reach']
    );
  }

  const nowStamp = new Date().toISOString();
  const payload = {
    action: 'add',
    ...draft,
    'Last Updated': nowStamp,
  };

  const response = await fetch(SHEETS_API_URL, {
    method: 'POST',
    redirect: 'follow',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed to save inquiry (HTTP ${response.status}).`);
  }
}

export async function updateLead(
  leadId: string,
  updatedFields: Partial<Lead>
): Promise<void> {
  // Always persist extended CRM fields locally so they remain intact even if the Sheet lacks those columns
  if (
    updatedFields.Stage !== undefined ||
    updatedFields['Next Follow Up'] !== undefined ||
    updatedFields['Assigned To'] !== undefined ||
    updatedFields['Best Time to Reach'] !== undefined
  ) {
    saveLeadMetaPatch(leadId, {
      ...(updatedFields.Stage !== undefined ? { Stage: updatedFields.Stage } : {}),
      ...(updatedFields['Next Follow Up'] !== undefined
        ? { 'Next Follow Up': updatedFields['Next Follow Up'] }
        : {}),
      ...(updatedFields['Assigned To'] !== undefined
        ? { 'Assigned To': updatedFields['Assigned To'] }
        : {}),
      ...(updatedFields['Best Time to Reach'] !== undefined
        ? { 'Best Time to Reach': updatedFields['Best Time to Reach'] }
        : {}),
    });
  }

  const payload = {
    action: 'update',
    ID: leadId,
    ...updatedFields,
    'Last Updated': new Date().toISOString(),
  };

  const response = await fetch(SHEETS_API_URL, {
    method: 'POST',
    redirect: 'follow',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed to update lead ${leadId} (HTTP ${response.status}).`);
  }
}

export async function deleteLead(leadId: string): Promise<void> {
  // Always record locally immediately; caller also persists a cloud tombstone in Firestore
  addDeletedId(leadId);

  const payload = {
    action: 'delete',
    ID: leadId,
  };

  try {
    // Deliberately omit custom Content-Type header to avoid CORS preflight with Google Apps Script
    await fetch(SHEETS_API_URL, {
      method: 'POST',
      redirect: 'follow',
      body: JSON.stringify(payload),
    });
  } catch {
    // Even if Google Sheets ignores or fails the delete request, cloud + local tombstones keep it permanently hidden
  }
}

export function buildWhatsAppPhone(mobile: string): string {
  const digits = (mobile || '').replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

export function buildWhatsAppUrl(
  lead: Lead,
  settings?: Partial<AppSettings>,
  customMessage?: string
): string {
  const phone = buildWhatsAppPhone(lead['Mobile No']);
  if (customMessage) {
    return `https://wa.me/${phone}?text=${encodeURIComponent(customMessage)}`;
  }
  const firstName = (lead['Full Name'] || 'there').trim().split(' ')[0];
  const interest = lead['Interested In'] ? ` regarding ${lead['Interested In']} spaces` : '';
  const template =
    settings?.whatsappTemplate?.trim() ||
    'Namaste {name}, thank you for visiting {project} at Ambli-Billionaire Street Corner and showing interest{interest}. Our team would be delighted to share floor plans, availability, and assist you further. When would be a convenient time to speak?';

  const message = template
    .replaceAll('{name}', firstName)
    .replaceAll('{interest}', interest)
    .replaceAll('{project}', 'THE WINSTON by Anjaney');

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildAssetShareUrl(
  lead: Lead,
  assetLabel: 'Brochure' | 'Floor Plan' | 'Site Location',
  assetUrl: string
): string {
  const firstName = (lead['Full Name'] || 'there').trim().split(' ')[0];
  const cleanUrl = assetUrl.trim();
  const intro =
    assetLabel === 'Site Location'
      ? `Namaste ${firstName}, here is the Google Maps location pin for THE WINSTON by Anjaney (Ambli-Billionaire Street Corner):`
      : `Namaste ${firstName}, please find THE WINSTON by Anjaney ${assetLabel} here:`;
  const message = cleanUrl
    ? `${intro}\n${cleanUrl}\n\nPlease let us know if we can schedule a private site walkthrough.`
    : `${intro}\n\nOur team will share the link with you shortly.`;
  return `https://wa.me/${buildWhatsAppPhone(lead['Mobile No'])}?text=${encodeURIComponent(message)}`;
}

export function buildTelUrl(mobile: string): string {
  const cleaned = (mobile || '').replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}

export function splitMultiValue(value: string): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function joinMultiValue(values: string[]): string {
  return values.filter(Boolean).join(', ');
}
