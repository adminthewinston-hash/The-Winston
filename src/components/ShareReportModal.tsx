import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  MessageCircle,
  Copy,
  Check,
  Download,
  Share2,
  Calendar,
} from 'lucide-react';
import { STAGE_OPTIONS, type AppSettings, type Lead } from '../types';
import {
  formatDisplayDate,
  getTodayISO,
  splitMultiValue,
} from '../services/sheetsApi';

interface ShareReportModalProps {
  leads: Lead[];
  settings: AppSettings;
  initialDate?: string;
  onClose: () => void;
}

type ReportMode = 'day' | 'month';

function formatMonthLabel(ym: string): string {
  if (!/^\d{4}-\d{2}$/.test(ym)) return ym || 'All';
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const ShareReportModal: React.FC<ShareReportModalProps> = ({
  leads,
  settings,
  initialDate,
  onClose,
}) => {
  const defaultDay = initialDate || getTodayISO();
  const [mode, setMode] = useState<ReportMode>('day');
  const [selectedDay, setSelectedDay] = useState<string>(defaultDay);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    defaultDay.slice(0, 7)
  );
  const [ownerPhone, setOwnerPhone] = useState<string>(settings.ownerWhatsapp || '');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const periodLeads = useMemo(() => {
    if (mode === 'day') {
      return leads.filter((l) => l.Date === selectedDay);
    }
    return leads.filter((l) => (l.Date || '').startsWith(selectedMonth));
  }, [leads, mode, selectedDay, selectedMonth]);

  const periodLabel = useMemo(() => {
    return mode === 'day'
      ? formatDisplayDate(selectedDay)
      : formatMonthLabel(selectedMonth);
  }, [mode, selectedDay, selectedMonth]);

  const stats = useMemo(() => {
    let calledBack = 0;
    let noAnswer = 0;
    let pending = 0;
    let shopCount = 0;
    let officeCount = 0;
    let personalCount = 0;
    let investmentCount = 0;
    let cpCount = 0;
    const sourceMap = new Map<string, number>();
    const cpMap = new Map<string, number>();
    const stageMap = new Map<string, number>();
    const staffMap = new Map<string, number>();

    for (const s of STAGE_OPTIONS) stageMap.set(s, 0);

    for (const lead of periodLeads) {
      if (lead['Called Back']) calledBack += 1;
      else if (lead['No Answer']) noAnswer += 1;
      else pending += 1;

      const stage = lead.Stage || 'New';
      stageMap.set(stage, (stageMap.get(stage) || 0) + 1);

      const interests = splitMultiValue(lead['Interested In']).map((s) =>
        s.toLowerCase()
      );
      if (interests.some((i) => i.includes('shop'))) shopCount += 1;
      if (interests.some((i) => i.includes('office'))) officeCount += 1;

      const purpose = (lead.Purpose || '').toLowerCase();
      if (purpose.includes('personal')) personalCount += 1;
      if (purpose.includes('invest')) investmentCount += 1;

      if (lead['CP Name'] || lead['CP Firm'] || lead['CP Contact']) {
        cpCount += 1;
        const cpLabel = lead['CP Firm'] || lead['CP Name'];
        if (cpLabel) cpMap.set(cpLabel, (cpMap.get(cpLabel) || 0) + 1);
      }

      if (lead['Assigned To']) {
        staffMap.set(
          lead['Assigned To'],
          (staffMap.get(lead['Assigned To']) || 0) + 1
        );
      }

      for (const src of splitMultiValue(lead.Source)) {
        sourceMap.set(src, (sourceMap.get(src) || 0) + 1);
      }
    }

    return {
      total: periodLeads.length,
      calledBack,
      noAnswer,
      pending,
      shopCount,
      officeCount,
      personalCount,
      investmentCount,
      cpCount,
      topSources: Array.from(sourceMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5),
      topCps: Array.from(cpMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5),
      stageBreakdown: STAGE_OPTIONS.map((s) => [s, stageMap.get(s) || 0] as const).filter(
        ([, cnt]) => cnt > 0
      ),
      staffBreakdown: Array.from(staffMap.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [periodLeads]);

  const reportText = useMemo(() => {
    const title = mode === 'day' ? 'Daily Inquiry Report' : 'Monthly Inquiry Report';
    const lines: string[] = [
      `THE WINSTON by Anjaney`,
      `${title} — ${periodLabel}`,
      `Ambli-Billionaire Street Corner`,
      `────────────────────────`,
      `Total Inquiries: ${stats.total}`,
      `• Called Back: ${stats.calledBack}`,
      `• No Answer: ${stats.noAnswer}`,
      `• Pending Call: ${stats.pending}`,
      ``,
      `Interest Breakdown:`,
      `• Shop: ${stats.shopCount} | Office: ${stats.officeCount}`,
      `• Personal Use: ${stats.personalCount} | Investment: ${stats.investmentCount}`,
      `• Channel Partner Leads: ${stats.cpCount}`,
    ];

    if (stats.stageBreakdown.length > 0) {
      lines.push(``);
      lines.push(`Pipeline Stages:`);
      lines.push(stats.stageBreakdown.map(([s, c]) => `• ${s}: ${c}`).join('\n'));
    }

    if (stats.topCps.length > 0) {
      lines.push(``);
      lines.push(`Top Channel Partners:`);
      for (const [name, cnt] of stats.topCps) {
        lines.push(`• ${name}: ${cnt}`);
      }
    }

    if (stats.staffBreakdown.length > 0) {
      lines.push(``);
      lines.push(`Team Handling:`);
      for (const [name, cnt] of stats.staffBreakdown) {
        lines.push(`• ${name}: ${cnt}`);
      }
    }

    if (stats.topSources.length > 0) {
      lines.push(``);
      lines.push(`Sources:`);
      for (const [src, cnt] of stats.topSources) {
        lines.push(`• ${src}: ${cnt}`);
      }
    }

    if (periodLeads.length > 0) {
      lines.push(``);
      lines.push(`Inquiry Highlights (${Math.min(periodLeads.length, 15)} of ${periodLeads.length}):`);
      periodLeads.slice(0, 15).forEach((lead, idx) => {
        const status = lead['Called Back']
          ? 'Called Back'
          : lead['No Answer']
            ? 'No Answer'
            : 'Pending';
        const parts = [
          lead.Stage || 'New',
          lead['Interested In'] || '',
          lead['Preferred Budget'] || '',
          status,
        ].filter(Boolean);
        lines.push(
          `${idx + 1}. ${lead['Full Name'] || 'Unnamed'} (${lead['Mobile No'] || 'N/A'}) — ${parts.join(' | ')}`
        );
        if (lead['Follow Up Notes']) {
          lines.push(`   Note: ${lead['Follow Up Notes']}`);
        }
      });
      if (periodLeads.length > 15) {
        lines.push(`…and ${periodLeads.length - 15} more inquiries in the CSV report.`);
      }
    } else {
      lines.push(``);
      lines.push(`No inquiries recorded for this ${mode === 'day' ? 'date' : 'month'}.`);
    }

    return lines.join('\n');
  }, [mode, periodLabel, stats, periodLeads]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const area = document.createElement('textarea');
      area.value = reportText;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const whatsappShareUrl = useMemo(() => {
    const digits = ownerPhone.replace(/\D/g, '');
    const phone = digits.length === 10 ? `91${digits}` : digits;
    return `https://wa.me/${phone}?text=${encodeURIComponent(reportText)}`;
  }, [ownerPhone, reportText]);

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `THE WINSTON — ${mode === 'day' ? 'Daily' : 'Monthly'} Report (${periodLabel})`,
          text: reportText,
        });
      } catch {
        // User cancelled
      }
    } else {
      await handleCopy();
    }
  };

  const handleDownloadCsv = () => {
    const headers = [
      'ID',
      'Date',
      'Full Name',
      'Mobile No',
      'Email',
      'Address',
      'Interested In',
      'Preferred Budget',
      'Preferred Plot Size',
      'Planning To Buy',
      'Purpose',
      'Source',
      'Other Source',
      'CP Name',
      'CP Contact',
      'CP Firm',
      'Stage',
      'Next Follow Up',
      'Assigned To',
      'Status',
      'Follow Up Notes',
      'Last Updated',
    ];
    const rows = periodLeads.map((l) => {
      const status = l['Called Back']
        ? 'Called Back'
        : l['No Answer']
          ? 'No Answer'
          : 'Pending Call';
      return [
        l.ID,
        l.Date,
        l['Full Name'],
        l['Mobile No'],
        l.Email,
        l.Address,
        l['Interested In'],
        l['Preferred Budget'],
        l['Preferred Plot Size'],
        l['Planning To Buy'],
        l.Purpose,
        l.Source,
        l['Other Source'],
        l['CP Name'],
        l['CP Contact'],
        l['CP Firm'],
        l.Stage || 'New',
        l['Next Follow Up'] || '',
        l['Assigned To'] || '',
        status,
        l['Follow Up Notes'],
        l['Last Updated'],
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const suffix = mode === 'day' ? selectedDay : selectedMonth;
    link.href = url;
    link.download = `The_Winston_Report_${suffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#091524]/65 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-report-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#E1E5EC] bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#C99543]/30 bg-[#0E1E33] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wide text-[#E0B46C]">
              Executive Summary
            </p>
            <h3
              id="share-report-title"
              className="font-display truncate text-2xl font-bold text-white"
            >
              Share Report to Owner
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:border-[#C99543] hover:text-[#E0B46C] cursor-pointer"
            aria-label="Close report modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#273447]">
                Report Period
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#E1E5EC] bg-[#F4F5F7] p-1">
                <button
                  type="button"
                  onClick={() => setMode('day')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'day'
                      ? 'bg-[#0E1E33] text-white shadow-sm'
                      : 'text-[#526071] hover:text-[#0E1E33]'
                  }`}
                >
                  Day-Wise
                </button>
                <button
                  type="button"
                  onClick={() => setMode('month')}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'month'
                      ? 'bg-[#0E1E33] text-white shadow-sm'
                      : 'text-[#526071] hover:text-[#0E1E33]'
                  }`}
                >
                  Month-Wise
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="report-date-picker"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#273447]"
              >
                <Calendar className="h-3.5 w-3.5 text-[#C99543]" aria-hidden="true" />
                {mode === 'day' ? 'Select Date' : 'Select Month'}
              </label>
              {mode === 'day' ? (
                <input
                  id="report-date-picker"
                  type="date"
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#D4DAE4] bg-white px-3 text-sm font-semibold text-[#0E1726] tabular-nums focus:border-[#0E1E33] focus:outline-none"
                />
              ) : (
                <input
                  id="report-date-picker"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#D4DAE4] bg-white px-3 text-sm font-semibold text-[#0E1726] tabular-nums focus:border-[#0E1E33] focus:outline-none"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E1E5EC] bg-[#F4F5F7]/70 p-3">
              <p className="text-[11px] font-medium text-[#526071]">Total</p>
              <p className="font-display mt-0.5 text-2xl font-bold text-[#0E1E33] tabular-nums">
                {stats.total}
              </p>
            </div>
            <div className="rounded-xl border border-[#E1E5EC] bg-[#EDF7F3] p-3">
              <p className="text-[11px] font-medium text-[#0F6A4A]">Called Back</p>
              <p className="font-display mt-0.5 text-2xl font-bold text-[#0F6A4A] tabular-nums">
                {stats.calledBack}
              </p>
            </div>
            <div className="rounded-xl border border-[#E1E5EC] bg-[#FDF4EA] p-3">
              <p className="text-[11px] font-medium text-[#A3580D]">No Answer</p>
              <p className="font-display mt-0.5 text-2xl font-bold text-[#A3580D] tabular-nums">
                {stats.noAnswer}
              </p>
            </div>
            <div className="rounded-xl border border-[#E1E5EC] bg-[#F8F1E4] p-3">
              <p className="text-[11px] font-medium text-[#0E1E33]">Pending</p>
              <p className="font-display mt-0.5 text-2xl font-bold text-[#0E1E33] tabular-nums">
                {stats.pending}
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="owner-whatsapp"
              className="mb-1.5 block text-xs font-semibold text-[#273447]"
            >
              Owner WhatsApp Number (configure default in Admin → Settings)
            </label>
            <input
              id="owner-whatsapp"
              type="tel"
              inputMode="tel"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              placeholder="Leave blank to pick contact in WhatsApp, or e.g. 98250 12345"
              className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-white px-3.5 text-sm text-[#0E1726] placeholder:text-[#8A96A8] tabular-nums focus:border-[#0E1E33] focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#273447]">
                Report Preview ({periodLabel})
              </span>
              <span className="text-[11px] text-[#6B778C] tabular-nums">
                {stats.total} {stats.total === 1 ? 'record' : 'records'}
              </span>
            </div>
            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#E1E5EC] bg-[#F4F5F7] p-4 font-sans text-xs leading-relaxed text-[#0E1726]">
              {reportText}
            </pre>
          </div>
        </div>

        <div className="border-t border-[#E1E5EC] bg-[#F4F5F7] px-5 py-4 pb-safe sm:px-6">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0F6A4A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0B5138] cursor-pointer sm:col-span-2"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Send on WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0E1E33] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#091524] cursor-pointer"
            >
              <Share2 className="h-4 w-4 shrink-0 text-[#E0B46C]" aria-hidden="true" />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#C99543]/70 bg-[#F8F1E4] px-3 text-xs font-semibold text-[#0E1E33] transition-colors hover:bg-[#EFE2CB] cursor-pointer"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>CSV</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="mt-2.5 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D4DAE4] bg-white px-4 text-xs font-semibold text-[#273447] transition-colors hover:border-[#C99543] hover:text-[#0E1E33] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#0F6A4A]" aria-hidden="true" />
                <span className="text-[#0F6A4A]">Report Copied to Clipboard</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Report Text</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
