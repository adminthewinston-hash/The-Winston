import React, { useMemo, useState, useEffect } from 'react';
import {
  Phone,
  MessageCircle,
  Search,
  RotateCcw,
  Save,
  Loader2,
  Check,
  Calendar,
  Filter,
  Inbox,
  FileText,
  MapPin,
  LayoutGrid,
  Printer,
  History,
  ChevronDown,
  ChevronUp,
  Bell,
} from 'lucide-react';
import {
  STAGE_OPTIONS,
  type AppSettings,
  type FollowUpStatusFilter,
  type Lead,
  type LeadStage,
} from '../types';
import {
  buildAssetShareUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  formatDisplayDate,
  formatTimestamp,
  getTodayISO,
} from '../services/sheetsApi';
import { getLeadActivity } from '../services/settingsStore';
import { CustomerSlipModal } from './CustomerSlipModal';
import { ShareReportModal } from './ShareReportModal';

interface FollowUpDashboardProps {
  leads: Lead[];
  isLoading: boolean;
  settings: AppSettings;
  initialSearchQuery?: string;
  onClearInitialSearch?: () => void;
  onUpdateLead: (
    leadId: string,
    updatedFields: Partial<Lead>,
    activityNote?: string
  ) => Promise<void>;
}

const STATUS_OPTIONS: FollowUpStatusFilter[] = [
  'All Statuses',
  'Due Today',
  'Overdue',
  'Pending Call',
  'Called Back',
  'No Answer',
  ...STAGE_OPTIONS,
];

function getStageTextColor(stage: LeadStage): string {
  switch (stage) {
    case 'Booked':
      return 'text-[#0F6A4A]';
    case 'Negotiation':
      return 'text-[#A3580D]';
    case 'Site Visit Scheduled':
      return 'text-[#1D4ED8]';
    case 'Closed':
      return 'text-[#6B778C]';
    default:
      return 'text-[#0E1E33]';
  }
}

interface LeadCardProps {
  lead: Lead;
  settings: AppSettings;
  onUpdateLead: (
    leadId: string,
    updatedFields: Partial<Lead>,
    activityNote?: string
  ) => Promise<void>;
  onPrintSlip: (lead: Lead) => void;
}

const LeadCard: React.FC<LeadCardProps> = ({
  lead,
  settings,
  onUpdateLead,
  onPrintSlip,
}) => {
  const [note, setNote] = useState(lead['Follow Up Notes'] || '');
  const [savingNote, setSavingNote] = useState(false);
  const [savingFlag, setSavingFlag] = useState<'called' | 'noAnswer' | null>(null);
  const [noteSavedFlash, setNoteSavedFlash] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    setNote(lead['Follow Up Notes'] || '');
  }, [lead['Follow Up Notes'], lead.ID]);

  const today = getTodayISO();
  const stage: LeadStage = lead.Stage || 'New';
  const nextReminder = lead['Next Follow Up'] || '';
  const isDueToday = Boolean(
    nextReminder && nextReminder === today && stage !== 'Booked' && stage !== 'Closed'
  );
  const isOverdue = Boolean(
    nextReminder && nextReminder < today && stage !== 'Booked' && stage !== 'Closed'
  );

  const statusLabel = lead['Called Back']
    ? 'Called Back'
    : lead['No Answer']
      ? 'No Answer'
      : 'Pending Call';

  const statusTextClass = lead['Called Back']
    ? 'text-[#0F6A4A]'
    : lead['No Answer']
      ? 'text-[#A3580D]'
      : 'text-[#0E1E33]';

  const handleToggle = async (field: 'Called Back' | 'No Answer') => {
    const nextValue = !lead[field];
    const flagKey = field === 'Called Back' ? 'called' : 'noAnswer';
    setSavingFlag(flagKey);
    try {
      await onUpdateLead(
        lead.ID,
        { [field]: nextValue },
        `${field} marked ${nextValue ? 'Yes' : 'No'}`
      );
    } finally {
      setSavingFlag(null);
    }
  };

  const handleSaveNote = async () => {
    setSavingNote(true);
    try {
      const trimmed = note.trim();
      await onUpdateLead(
        lead.ID,
        { 'Follow Up Notes': trimmed },
        trimmed ? `Note updated: "${trimmed.slice(0, 60)}"` : 'Note cleared'
      );
      setNoteSavedFlash(true);
      window.setTimeout(() => setNoteSavedFlash(false), 2000);
    } finally {
      setSavingNote(false);
    }
  };

  const activity = showHistory ? getLeadActivity(lead.ID) : [];
  const noteChanged = note.trim() !== (lead['Follow Up Notes'] || '').trim();
  const displaySources = [lead.Source, lead['Other Source']]
    .filter(Boolean)
    .join(' — ');

  return (
    <article
      className={`flex h-full flex-col rounded-2xl border bg-white p-5 transition-colors ${
        isOverdue
          ? 'border-[#D97724]/60'
          : isDueToday
            ? 'border-[#C99543]/80'
            : 'border-[#E1E5EC] hover:border-[#C99543]/60'
      }`}
    >
      {/* Top Meta Line */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#526071]">
            <span className="inline-flex items-center rounded bg-[#F8F1E4] px-1.5 py-0.5 font-semibold text-[#0E1E33] tabular-nums">
              {lead.ID || '—'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatDisplayDate(lead.Date)}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusTextClass}`}>{statusLabel}</span>
            {(isDueToday || isOverdue) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#A3580D]">
                  <Bell className="h-3 w-3" aria-hidden="true" />
                  {isOverdue ? 'Overdue' : 'Due Today'}
                </span>
              </>
            )}
          </div>
          <h3 className="font-display mt-1.5 truncate text-2xl font-bold leading-tight text-[#0E1726]">
            {lead['Full Name'] || 'Unnamed Lead'}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => onPrintSlip(lead)}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E1E5EC] bg-[#F4F5F7] text-[#526071] hover:border-[#C99543] hover:text-[#0E1E33] cursor-pointer"
          aria-label={`View or print slip for ${lead['Full Name']}`}
          title="View / Print Slip"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Stage, Next Follow-Up & Executive Controls */}
      <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div>
          <label
            htmlFor={`stage-${lead.ID}`}
            className="mb-1 block text-[10px] font-semibold text-[#6B778C]"
          >
            Stage
          </label>
          <select
            id={`stage-${lead.ID}`}
            value={stage}
            onChange={(e) => {
              const nextStage = e.target.value as LeadStage;
              void onUpdateLead(
                lead.ID,
                { Stage: nextStage },
                `Stage moved to ${nextStage}`
              );
            }}
            className={`min-h-[38px] w-full rounded-lg border border-[#D4DAE4] bg-[#F4F5F7]/70 px-2.5 text-xs font-semibold focus:border-[#0E1E33] focus:bg-white focus:outline-none ${getStageTextColor(stage)}`}
          >
            {STAGE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`reminder-${lead.ID}`}
            className="mb-1 block text-[10px] font-semibold text-[#6B778C]"
          >
            Next Follow-Up
          </label>
          <input
            id={`reminder-${lead.ID}`}
            type="date"
            value={nextReminder}
            onChange={(e) => {
              const nextDate = e.target.value;
              void onUpdateLead(
                lead.ID,
                { 'Next Follow Up': nextDate },
                nextDate
                  ? `Reminder set for ${formatDisplayDate(nextDate)}`
                  : 'Reminder cleared'
              );
            }}
            className="min-h-[38px] w-full rounded-lg border border-[#D4DAE4] bg-[#F4F5F7]/70 px-2 text-xs font-medium text-[#0E1726] tabular-nums focus:border-[#0E1E33] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`staff-${lead.ID}`}
            className="mb-1 block text-[10px] font-semibold text-[#6B778C]"
          >
            Handled By
          </label>
          <select
            id={`staff-${lead.ID}`}
            value={lead['Assigned To'] || ''}
            onChange={(e) => {
              const nextStaff = e.target.value;
              void onUpdateLead(
                lead.ID,
                { 'Assigned To': nextStaff },
                nextStaff ? `Assigned to ${nextStaff}` : 'Unassigned'
              );
            }}
            className="min-h-[38px] w-full rounded-lg border border-[#D4DAE4] bg-[#F4F5F7]/70 px-2.5 text-xs font-medium text-[#0E1726] focus:border-[#0E1E33] focus:bg-white focus:outline-none"
          >
            <option value="">Unassigned</option>
            {settings.staffMembers.map((member) => (
              <option key={member} value={member}>
                {member}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Key Property Summary */}
      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2 border-y border-[#EDF0F4] py-3 text-xs">
        <div>
          <dt className="text-[#6B778C]">Mobile No.</dt>
          <dd className="mt-0.5 font-semibold text-[#0E1726] tabular-nums">
            {lead['Mobile No'] || '—'}
          </dd>
        </div>
        <div>
          <dt className="text-[#6B778C]">Property Interest</dt>
          <dd className="mt-0.5 font-semibold text-[#0E1726]">
            {lead['Interested In'] || '—'}
          </dd>
        </div>
        <div>
          <dt className="text-[#6B778C]">Preferred Budget</dt>
          <dd className="mt-0.5 font-semibold text-[#0E1726] tabular-nums">
            {lead['Preferred Budget'] || '—'}
          </dd>
        </div>
        <div>
          <dt className="text-[#6B778C]">Timeline</dt>
          <dd className="mt-0.5 font-semibold text-[#0E1726]">
            {lead['Planning To Buy'] || '—'}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[#6B778C]">Source</dt>
          <dd className="mt-0.5 font-medium text-[#273447]">
            {displaySources || '—'}
            {lead['CP Name'] && (
              <span className="text-[#526071]">
                {' '}
                · CP: {lead['CP Name']}
                {lead['CP Firm'] ? ` (${lead['CP Firm']})` : ''}
              </span>
            )}
          </dd>
        </div>
        {lead['Best Time to Reach'] && (
          <div className="col-span-2">
            <dt className="text-[#6B778C]">Best Time to Call Back</dt>
            <dd className="mt-0.5 font-semibold text-[#0E1E33]">
              {lead['Best Time to Reach']}
            </dd>
          </div>
        )}
      </dl>

      {/* Primary Quick Actions: Call & WhatsApp */}
      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        <a
          href={buildTelUrl(lead['Mobile No'])}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0E1E33] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#091524]"
        >
          <Phone className="h-4 w-4 shrink-0 text-[#E0B46C]" aria-hidden="true" />
          <span>Call</span>
        </a>
        <a
          href={buildWhatsAppUrl(lead, settings)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#0F6A4A]/35 bg-[#EDF7F3] px-3 py-2 text-xs font-semibold text-[#0F6A4A] transition-colors hover:bg-[#DCEFE7]"
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>WhatsApp</span>
        </a>
      </div>

      {/* Quick Brochure / Floor Plan / Location Sharing */}
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <a
          href={buildAssetShareUrl(lead, 'Brochure', settings.brochureUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-[#E1E5EC] bg-[#F4F5F7] px-2 text-[11px] font-semibold text-[#273447] transition-colors hover:border-[#C99543] hover:text-[#0E1E33]"
        >
          <FileText className="h-3.5 w-3.5 text-[#C99543]" aria-hidden="true" />
          <span className="truncate">Brochure</span>
        </a>
        <a
          href={buildAssetShareUrl(lead, 'Floor Plan', settings.floorPlanUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-[#E1E5EC] bg-[#F4F5F7] px-2 text-[11px] font-semibold text-[#273447] transition-colors hover:border-[#C99543] hover:text-[#0E1E33]"
        >
          <LayoutGrid className="h-3.5 w-3.5 text-[#C99543]" aria-hidden="true" />
          <span className="truncate">Floor Plan</span>
        </a>
        <a
          href={buildAssetShareUrl(lead, 'Site Location', settings.locationPinUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-lg border border-[#E1E5EC] bg-[#F4F5F7] px-2 text-[11px] font-semibold text-[#273447] transition-colors hover:border-[#C99543] hover:text-[#0E1E33]"
        >
          <MapPin className="h-3.5 w-3.5 text-[#C99543]" aria-hidden="true" />
          <span className="truncate">Location</span>
        </a>
      </div>

      {/* Sync Checkboxes */}
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <label
          className={`flex min-h-[42px] cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
            lead['Called Back']
              ? 'border-[#0F6A4A]/45 bg-[#EDF7F3] text-[#0F6A4A]'
              : 'border-[#E1E5EC] bg-[#F4F5F7] text-[#273447] hover:border-[#C99543]'
          }`}
        >
          <span>Called Back</span>
          <input
            type="checkbox"
            className="sr-only"
            checked={lead['Called Back']}
            disabled={savingFlag === 'called'}
            onChange={() => handleToggle('Called Back')}
          />
          {savingFlag === 'called' ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#0E1E33]" aria-hidden="true" />
          ) : (
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                lead['Called Back']
                  ? 'border-[#0F6A4A] bg-[#0F6A4A] text-white'
                  : 'border-[#BAC3D1] bg-white'
              }`}
              aria-hidden="true"
            >
              {lead['Called Back'] && <Check className="h-3.5 w-3.5" />}
            </span>
          )}
        </label>

        <label
          className={`flex min-h-[42px] cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
            lead['No Answer']
              ? 'border-[#A3580D]/45 bg-[#FDF4EA] text-[#A3580D]'
              : 'border-[#E1E5EC] bg-[#F4F5F7] text-[#273447] hover:border-[#C99543]'
          }`}
        >
          <span>No Answer</span>
          <input
            type="checkbox"
            className="sr-only"
            checked={lead['No Answer']}
            disabled={savingFlag === 'noAnswer'}
            onChange={() => handleToggle('No Answer')}
          />
          {savingFlag === 'noAnswer' ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#0E1E33]" aria-hidden="true" />
          ) : (
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                lead['No Answer']
                  ? 'border-[#A3580D] bg-[#A3580D] text-white'
                  : 'border-[#BAC3D1] bg-white'
              }`}
              aria-hidden="true"
            >
              {lead['No Answer'] && <Check className="h-3.5 w-3.5" />}
            </span>
          )}
        </label>
      </div>

      {/* Inline Follow-Up Notes */}
      <div className="mt-3.5 flex flex-1 flex-col justify-end">
        <label
          htmlFor={`note-${lead.ID}`}
          className="mb-1 text-[11px] font-semibold text-[#526071]"
        >
          Follow-Up Notes
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={`note-${lead.ID}`}
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add call summary or next visit date…"
            className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-[#D4DAE4] bg-[#F4F5F7]/70 px-3 py-2 text-xs text-[#0E1726] placeholder:text-[#8A96A8] focus:border-[#0E1E33] focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSaveNote}
            disabled={savingNote || (!noteChanged && !noteSavedFlash)}
            className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${
              noteSavedFlash
                ? 'bg-[#0F6A4A] text-white'
                : 'border border-[#C99543]/70 bg-[#F8F1E4] text-[#0E1E33] hover:bg-[#EFE2CB]'
            }`}
          >
            {savingNote ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : noteSavedFlash ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{noteSavedFlash ? 'Saved' : 'Save Note'}</span>
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#6B778C]">
          <span className="truncate tabular-nums">
            {lead['Last Updated']
              ? `Updated: ${formatTimestamp(lead['Last Updated'])}`
              : 'Not updated yet'}
          </span>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#0E1E33] hover:text-[#C99543] cursor-pointer"
          >
            <History className="h-3 w-3" aria-hidden="true" />
            <span>History</span>
            {showHistory ? (
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
        </div>

        {showHistory && (
          <div className="mt-2 rounded-xl border border-[#E1E5EC] bg-[#F4F5F7] p-3 text-[11px]">
            {activity.length === 0 ? (
              <p className="text-[#6B778C]">No activity recorded yet for this lead.</p>
            ) : (
              <ul className="space-y-1.5">
                {activity.slice(0, 6).map((entry) => (
                  <li key={entry.id} className="flex items-start justify-between gap-2">
                    <span className="text-[#0E1726]">
                      {entry.action}
                      {entry.actor ? ` (${entry.actor})` : ''}
                    </span>
                    <span className="shrink-0 text-[#6B778C] tabular-nums">
                      {formatTimestamp(entry.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

export const FollowUpDashboard: React.FC<FollowUpDashboardProps> = ({
  leads,
  isLoading,
  settings,
  initialSearchQuery = '',
  onClearInitialSearch,
  onUpdateLead,
}) => {
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] =
    useState<FollowUpStatusFilter>('All Statuses');
  const [staffFilter, setStaffFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [slipLead, setSlipLead] = useState<Lead | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);

  useEffect(() => {
    if (initialSearchQuery) {
      setSearchQuery(initialSearchQuery);
      onClearInitialSearch?.();
    }
  }, [initialSearchQuery, onClearInitialSearch]);

  const today = getTodayISO();

  const dueCounts = useMemo(() => {
    let dueToday = 0;
    let overdue = 0;
    for (const l of leads) {
      const s = l.Stage || 'New';
      if (s === 'Booked' || s === 'Closed') continue;
      if (l['Next Follow Up'] === today) dueToday += 1;
      else if (l['Next Follow Up'] && l['Next Follow Up'] < today) overdue += 1;
    }
    return { dueToday, overdue };
  }, [leads, today]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      const leadStage: LeadStage = lead.Stage || 'New';
      if (dateFilter && lead.Date !== dateFilter) return false;
      if (staffFilter && (lead['Assigned To'] || '') !== staffFilter) return false;

      if (statusFilter === 'Due Today') {
        if (
          lead['Next Follow Up'] !== today ||
          leadStage === 'Booked' ||
          leadStage === 'Closed'
        ) {
          return false;
        }
      } else if (statusFilter === 'Overdue') {
        if (
          !lead['Next Follow Up'] ||
          lead['Next Follow Up'] >= today ||
          leadStage === 'Booked' ||
          leadStage === 'Closed'
        ) {
          return false;
        }
      } else if (statusFilter === 'Called Back') {
        if (!lead['Called Back']) return false;
      } else if (statusFilter === 'No Answer') {
        if (!lead['No Answer']) return false;
      } else if (statusFilter === 'Pending Call') {
        if (lead['Called Back'] || lead['No Answer']) return false;
      } else if (
        STAGE_OPTIONS.includes(statusFilter as LeadStage) &&
        leadStage !== statusFilter
      ) {
        return false;
      }

      if (q) {
        const nameMatch = (lead['Full Name'] || '').toLowerCase().includes(q);
        const mobileMatch = (lead['Mobile No'] || '').toLowerCase().includes(q);
        const idMatch = (lead.ID || '').toLowerCase().includes(q);
        if (!nameMatch && !mobileMatch && !idMatch) return false;
      }
      return true;
    });
  }, [leads, dateFilter, statusFilter, staffFilter, searchQuery, today]);

  const counts = useMemo(() => {
    let calledBack = 0;
    let noAnswer = 0;
    for (const lead of filteredLeads) {
      if (lead['Called Back']) calledBack += 1;
      if (lead['No Answer']) noAnswer += 1;
    }
    return {
      total: filteredLeads.length,
      calledBack,
      noAnswer,
    };
  }, [filteredLeads]);

  const hasFilters = Boolean(
    dateFilter ||
      statusFilter !== 'All Statuses' ||
      staffFilter ||
      searchQuery.trim()
  );

  const resetFilters = () => {
    setDateFilter('');
    setStatusFilter('All Statuses');
    setStaffFilter('');
    setSearchQuery('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-3xl font-bold text-[#0E1E33]">
            Marketing Follow-Up
          </h2>
          <p className="text-xs text-[#526071]">
            Manage pipeline stages, reminders, brochure sharing, and live Google Sheets sync.
          </p>
        </div>

        {/* Quick Reminder Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setStatusFilter(
                statusFilter === 'Due Today' ? 'All Statuses' : 'Due Today'
              )
            }
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors tabular-nums cursor-pointer ${
              statusFilter === 'Due Today'
                ? 'border-[#0E1E33] bg-[#0E1E33] text-white'
                : 'border-[#C99543]/60 bg-[#F8F1E4] text-[#0E1E33] hover:bg-[#EFE2CB]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Due Today ({dueCounts.dueToday})</span>
          </button>

          {dueCounts.overdue > 0 && (
            <button
              type="button"
              onClick={() =>
                setStatusFilter(
                  statusFilter === 'Overdue' ? 'All Statuses' : 'Overdue'
                )
              }
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors tabular-nums cursor-pointer ${
                statusFilter === 'Overdue'
                  ? 'border-[#A3580D] bg-[#A3580D] text-white'
                  : 'border-[#D97724]/50 bg-[#FDF4EA] text-[#A3580D] hover:bg-[#F9E6CE]'
              }`}
            >
              <span>Overdue ({dueCounts.overdue})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0E1E33] px-3 text-xs font-semibold text-white ring-1 ring-[#C99543]/50 transition-colors hover:bg-[#091524] cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[#E0B46C]" aria-hidden="true" />
            <span>Daily PDF</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <section
        className="grid grid-cols-3 gap-3 sm:gap-4"
        aria-label="Inquiry summary"
      >
        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold text-[#526071] sm:text-xs">
            Total Leads
          </p>
          <p className="font-display mt-1 text-3xl font-bold leading-none text-[#0E1E33] tabular-nums sm:text-4xl">
            {counts.total}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold text-[#526071] sm:text-xs">
            Called Back
          </p>
          <p className="font-display mt-1 text-3xl font-bold leading-none text-[#0F6A4A] tabular-nums sm:text-4xl">
            {counts.calledBack}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold text-[#526071] sm:text-xs">
            No Answer
          </p>
          <p className="font-display mt-1 text-3xl font-bold leading-none text-[#A3580D] tabular-nums sm:text-4xl">
            {counts.noAnswer}
          </p>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="rounded-2xl border border-[#E1E5EC] bg-white p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B778C]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, mobile, or ID…"
              aria-label="Search leads by name or mobile number"
              className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-[#F4F5F7]/70 pl-10 pr-3.5 text-sm text-[#0E1726] placeholder:text-[#8A96A8] focus:border-[#0E1E33] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="relative md:col-span-2">
            <Calendar
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B778C]"
              aria-hidden="true"
            />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
              className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-[#F4F5F7]/70 pl-9 pr-2 text-xs font-semibold text-[#0E1726] tabular-nums focus:border-[#0E1E33] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="relative md:col-span-2">
            <Filter
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B778C]"
              aria-hidden="true"
            />
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as FollowUpStatusFilter)
              }
              aria-label="Filter by follow-up status or stage"
              className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-[#F4F5F7]/70 pl-8 pr-2 text-xs font-semibold text-[#0E1726] focus:border-[#0E1E33] focus:bg-white focus:outline-none"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              aria-label="Filter by executive"
              className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-[#F4F5F7]/70 px-3 text-xs font-semibold text-[#0E1726] focus:border-[#0E1E33] focus:bg-white focus:outline-none"
            >
              <option value="">All Staff</option>
              {settings.staffMembers.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasFilters}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D4DAE4] bg-white px-3 text-xs font-semibold text-[#526071] transition-colors hover:border-[#C99543] hover:text-[#0E1E33] disabled:opacity-45 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </section>

      {/* Lead Cards Grid */}
      {isLoading && leads.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-80 animate-pulse rounded-2xl border border-[#E1E5EC] bg-white p-5"
            >
              <div className="h-4 w-32 rounded bg-[#E9ECF1]" />
              <div className="mt-3 h-7 w-48 rounded bg-[#E9ECF1]" />
              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="h-10 rounded bg-[#F1F3F6]" />
                <div className="h-10 rounded bg-[#F1F3F6]" />
              </div>
              <div className="mt-6 h-11 rounded-xl bg-[#F1F3F6]" />
            </div>
          ))}
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4DAE4] bg-white px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F8F1E4] text-[#0E1E33]">
            <Inbox className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="font-display mt-4 text-2xl font-bold text-[#0E1E33]">
            No matching inquiries
          </h3>
          <p className="mt-1 max-w-sm text-xs text-[#526071]">
            {hasFilters
              ? 'Try clearing your filters to see all leads.'
              : 'Submit a new customer inquiry or tap Sync to fetch the latest rows from Google Sheets.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 min-h-[42px] rounded-xl bg-[#0E1E33] px-5 text-xs font-semibold text-white hover:bg-[#091524] cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredLeads.map((lead) => (
            <LeadCard
              key={lead.ID || `${lead['Full Name']}-${lead['Mobile No']}`}
              lead={lead}
              settings={settings}
              onUpdateLead={onUpdateLead}
              onPrintSlip={setSlipLead}
            />
          ))}
        </div>
      )}

      {slipLead && (
        <CustomerSlipModal lead={slipLead} onClose={() => setSlipLead(null)} />
      )}

      {showReportModal && (
        <ShareReportModal
          leads={leads}
          settings={settings}
          initialDate={dateFilter || getTodayISO()}
          initialMode="day"
          onClose={() => setShowReportModal(false)}
        />
      )}
    </div>
  );
};
