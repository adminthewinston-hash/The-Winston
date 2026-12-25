import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  MessageCircle,
  Copy,
  Check,
  Download,
  Share2,
  Calendar,
  FileText,
  Mail,
  UserCheck,
} from 'lucide-react';
import { STAGE_OPTIONS, type AppSettings, type Lead } from '../types';
import {
  formatDisplayDate,
  getTodayISO,
  splitMultiValue,
} from '../services/sheetsApi';
import {
  downloadPdfBlob,
  generateInquiryReportPdf,
} from '../services/pdfReport';

interface ShareReportModalProps {
  leads: Lead[];
  settings: AppSettings;
  initialDate?: string;
  initialMode?: ReportMode;
  onClose: () => void;
}

type ReportMode = 'day' | 'range' | 'month';

function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const dt = /^\d{4}-\d{2}-\d{2}$/.test(baseIso)
    ? new Date(`${baseIso}T00:00:00`)
    : new Date();
  dt.setDate(dt.getDate() + deltaDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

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
  initialMode = 'day',
  onClose,
}) => {
  const defaultDay = initialDate || getTodayISO();
  const todayIso = useMemo(() => getTodayISO(), []);
  const yesterdayIso = useMemo(() => shiftIsoDate(todayIso, -1), [todayIso]);

  const [mode, setMode] = useState<ReportMode>(initialMode);
  const [selectedDay, setSelectedDay] = useState<string>(defaultDay);
  const [fromDate, setFromDate] = useState<string>(shiftIsoDate(defaultDay, -6));
  const [toDate, setToDate] = useState<string>(defaultDay);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    defaultDay.slice(0, 7)
  );
  const [recipientKey, setRecipientKey] = useState<string>('owner');
  const [recipientName, setRecipientName] = useState<string>('Owner');
  const [recipientPhone, setRecipientPhone] = useState<string>(
    settings.ownerWhatsapp || ''
  );
  const [recipientEmail, setRecipientEmail] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [pdfBusy, setPdfBusy] = useState<'share' | 'download' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const showTransientStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const handleRecipientChange = (value: string) => {
    setRecipientKey(value);
    if (value === 'owner') {
      setRecipientName('Owner');
      setRecipientPhone(settings.ownerWhatsapp || '');
      setRecipientEmail('');
      return;
    }
    if (value === 'custom') {
      setRecipientName('');
      setRecipientPhone('');
      setRecipientEmail('');
      return;
    }
    if (value.startsWith('staff:')) {
      const id = value.slice('staff:'.length);
      const staff = settings.staffAccounts.find((a) => a.id === id);
      if (staff) {
        setRecipientName(staff.name);
        setRecipientPhone(staff.phone || '');
        setRecipientEmail(staff.email || '');
      }
    }
  };

  const dateCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const lead of leads) {
      if (lead.Date) {
        map.set(lead.Date, (map.get(lead.Date) || 0) + 1);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 10);
  }, [leads]);

  const normalizedRange = useMemo(() => {
    if (fromDate && toDate && fromDate > toDate) {
      return { start: toDate, end: fromDate };
    }
    return { start: fromDate, end: toDate };
  }, [fromDate, toDate]);

  const periodLeads = useMemo(() => {
    if (mode === 'day') {
      return leads.filter((l) => l.Date === selectedDay);
    }
    if (mode === 'range') {
      const { start, end } = normalizedRange;
      return leads.filter((l) => {
        const d = l.Date || '';
        if (!d) return false;
        if (start && d < start) return false;
        if (end && d > end) return false;
        return true;
      });
    }
    return leads.filter((l) => (l.Date || '').startsWith(selectedMonth));
  }, [leads, mode, selectedDay, normalizedRange, selectedMonth]);

  const periodLabel = useMemo(() => {
    if (mode === 'day') return formatDisplayDate(selectedDay);
    if (mode === 'range') {
      const { start, end } = normalizedRange;
      if (start && end && start === end) return formatDisplayDate(start);
      if (start && end) {
        return `${formatDisplayDate(start)} – ${formatDisplayDate(end)}`;
      }
      if (start) return `From ${formatDisplayDate(start)}`;
      if (end) return `Up to ${formatDisplayDate(end)}`;
      return 'All Dates';
    }
    return formatMonthLabel(selectedMonth);
  }, [mode, selectedDay, normalizedRange, selectedMonth]);

  const periodSlug = useMemo(() => {
    if (mode === 'day') return selectedDay;
    if (mode === 'range') {
      const { start, end } = normalizedRange;
      if (start && end) return `${start}_to_${end}`;
      return start || end || 'all_dates';
    }
    return selectedMonth;
  }, [mode, selectedDay, normalizedRange, selectedMonth]);

  const reportTitleWord =
    mode === 'day' ? 'Daily' : mode === 'range' ? 'Date-Wise' : 'Monthly';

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
      topSources: Array.from(sourceMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
      topCps: Array.from(cpMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
      stageBreakdown: STAGE_OPTIONS.map((s) => [s, stageMap.get(s) || 0] as const).filter(
        ([, cnt]) => cnt > 0
      ),
      staffBreakdown: Array.from(staffMap.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [periodLeads]);

  const reportText = useMemo(() => {
    const title = `${reportTitleWord} Inquiry Report`;
    const lines: string[] = [
      `THE WINSTON by Anjaney`,
      `${title} — ${periodLabel}`,
      `Ambli-Billionaire Street Corner`,
      ...(recipientName.trim() ? [`Prepared for: ${recipientName.trim()}`] : []),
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
      lines.push(
        `Inquiry Highlights (${Math.min(periodLeads.length, 15)} of ${periodLeads.length}):`
      );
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
          lead['Best Time to Reach'] ? `Call: ${lead['Best Time to Reach']}` : '',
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
        lines.push(
          `…and ${periodLeads.length - 15} more inquiries in the attached PDF / CSV report.`
        );
      }
    } else {
      lines.push(``);
      lines.push(
        `No inquiries recorded for this ${
          mode === 'day' ? 'date' : mode === 'range' ? 'date range' : 'month'
        }.`
      );
    }

    return lines.join('\n');
  }, [mode, reportTitleWord, periodLabel, recipientName, stats, periodLeads]);

  const buildPdf = () =>
    generateInquiryReportPdf({
      leads: periodLeads,
      mode,
      periodLabel,
      periodSlug,
      stats,
      recipientName: recipientName.trim() || undefined,
    });

  const handleDownloadPdf = () => {
    setPdfBusy('download');
    try {
      const { blob, filename } = buildPdf();
      downloadPdfBlob(blob, filename);
      showTransientStatus(`PDF downloaded: ${filename}`);
    } catch {
      showTransientStatus('Could not generate PDF. Please try again.');
    } finally {
      setPdfBusy(null);
    }
  };

  const handleSharePdf = async () => {
    setPdfBusy('share');
    try {
      const { blob, file, filename } = buildPdf();
      const title = `THE WINSTON — ${reportTitleWord} Inquiry Report (${periodLabel})`;
      const shareNav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };

      if (
        typeof navigator !== 'undefined' &&
        typeof shareNav.share === 'function' &&
        typeof shareNav.canShare === 'function' &&
        shareNav.canShare({ files: [file] })
      ) {
        try {
          await shareNav.share({
            title,
            text: `${title}${recipientName.trim() ? ` for ${recipientName.trim()}` : ''} (${stats.total} inquiries).`,
            files: [file],
          });
          showTransientStatus(`Shared PDF: ${filename}`);
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
        }
      }

      // Desktop / unsupported browser fallback: save PDF so user can attach it
      downloadPdfBlob(blob, filename);
      showTransientStatus(
        'PDF downloaded. Attach it in WhatsApp or Email using the buttons below.'
      );
    } catch {
      showTransientStatus('Could not generate PDF. Please try again.');
    } finally {
      setPdfBusy(null);
    }
  };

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
    const digits = recipientPhone.replace(/\D/g, '');
    const phone = digits.length === 10 ? `91${digits}` : digits;
    return `https://wa.me/${phone}?text=${encodeURIComponent(reportText)}`;
  }, [recipientPhone, reportText]);

  const emailShareUrl = useMemo(() => {
    const to = recipientEmail.trim();
    const subject = `THE WINSTON — ${reportTitleWord} Customer Inquiry Report (${periodLabel})`;
    const body = `${reportText}\n\n(Note: Attach the downloaded PDF report before sending.)`;
    return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [recipientEmail, reportTitleWord, periodLabel, reportText]);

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
      'Best Time to Reach',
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
        l['Best Time to Reach'] || '',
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
    link.href = url;
    link.download = `The_Winston_Report_${periodSlug}.csv`;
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
              Executive PDF &amp; Summary
            </p>
            <h3
              id="share-report-title"
              className="font-display truncate text-2xl font-bold text-white"
            >
              Send Daily / Monthly PDF Report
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
          {/* Date-Wise Period Selection */}
          <div className="space-y-3 rounded-2xl border border-[#E1E5EC] bg-[#F8F9FB] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#0E1E33]">
                <Calendar className="h-4 w-4 text-[#C99543]" aria-hidden="true" />
                <span>Select Date-Wise Report</span>
              </span>
              <span className="text-[11px] font-semibold text-[#526071] tabular-nums">
                {periodLabel}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#E1E5EC] bg-white p-1">
              <button
                type="button"
                onClick={() => setMode('day')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'day'
                    ? 'bg-[#0E1E33] text-white shadow-sm'
                    : 'text-[#526071] hover:text-[#0E1E33]'
                }`}
              >
                Single Date
              </button>
              <button
                type="button"
                onClick={() => setMode('range')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'range'
                    ? 'bg-[#0E1E33] text-white shadow-sm'
                    : 'text-[#526071] hover:text-[#0E1E33]'
                }`}
              >
                Date Range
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

            {mode === 'day' && (
              <div className="space-y-2.5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label htmlFor="report-date-picker" className="sr-only">
                    Select Date
                  </label>
                  <input
                    id="report-date-picker"
                    type="date"
                    value={selectedDay}
                    onChange={(e) => setSelectedDay(e.target.value)}
                    className="min-h-[44px] flex-1 rounded-xl border border-[#D4DAE4] bg-white px-3 text-sm font-semibold text-[#0E1726] tabular-nums focus:border-[#0E1E33] focus:outline-none"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedDay(todayIso)}
                      className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                        selectedDay === todayIso
                          ? 'border-[#0E1E33] bg-[#0E1E33] text-white'
                          : 'border-[#D4DAE4] bg-white text-[#273447] hover:border-[#C99543]'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDay(yesterdayIso)}
                      className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                        selectedDay === yesterdayIso
                          ? 'border-[#0E1E33] bg-[#0E1E33] text-white'
                          : 'border-[#D4DAE4] bg-white text-[#273447] hover:border-[#C99543]'
                      }`}
                    >
                      Yesterday
                    </button>
                  </div>
                </div>

                {dateCounts.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[#6B778C]">
                      Dates with leads:
                    </span>
                    {dateCounts.map(([dt, cnt]) => (
                      <button
                        key={dt}
                        type="button"
                        onClick={() => setSelectedDay(dt)}
                        className={`min-h-[30px] shrink-0 rounded-lg border px-2.5 text-[11px] font-semibold tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                          selectedDay === dt
                            ? 'border-[#0E1E33] bg-[#0E1E33] text-white'
                            : 'border-[#E1E5EC] bg-white text-[#526071] hover:border-[#C99543]'
                        }`}
                      >
                        {formatDisplayDate(dt)} ({cnt})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {mode === 'range' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="report-from-date"
                      className="mb-1 block text-[11px] font-semibold text-[#526071]"
                    >
                      From Date
                    </label>
                    <input
                      id="report-from-date"
                      type="date"
                      value={fromDate}
                      max={toDate || undefined}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-white px-3 text-sm font-semibold text-[#0E1726] tabular-nums focus:border-[#0E1E33] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="report-to-date"
                      className="mb-1 block text-[11px] font-semibold text-[#526071]"
                    >
                      To Date
                    </label>
                    <input
                      id="report-to-date"
                      type="date"
                      value={toDate}
                      min={fromDate || undefined}
                      onChange={(e) => setToDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-white px-3 text-sm font-semibold text-[#0E1726] tabular-nums focus:border-[#0E1E33] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFromDate(shiftIsoDate(todayIso, -6));
                      setToDate(todayIso);
                    }}
                    className="min-h-[32px] rounded-lg border border-[#D4DAE4] bg-white px-2.5 text-[11px] font-semibold text-[#273447] hover:border-[#C99543] cursor-pointer"
                  >
                    Last 7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFromDate(shiftIsoDate(todayIso, -29));
                      setToDate(todayIso);
                    }}
                    className="min-h-[32px] rounded-lg border border-[#D4DAE4] bg-white px-2.5 text-[11px] font-semibold text-[#273447] hover:border-[#C99543] cursor-pointer"
                  >
                    Last 30 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFromDate(`${todayIso.slice(0, 7)}-01`);
                      setToDate(todayIso);
                    }}
                    className="min-h-[32px] rounded-lg border border-[#D4DAE4] bg-white px-2.5 text-[11px] font-semibold text-[#273447] hover:border-[#C99543] cursor-pointer"
                  >
                    This Month
                  </button>
                </div>
              </div>
            )}

            {mode === 'month' && (
              <div>
                <label htmlFor="report-month-picker" className="sr-only">
                  Select Month
                </label>
                <input
                  id="report-month-picker"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-white px-3 text-sm font-semibold text-[#0E1726] tabular-nums focus:border-[#0E1E33] focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* KPI Strip */}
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

          {/* Concerned Person / Recipient Picker */}
          <section className="space-y-3 rounded-2xl border border-[#E1E5EC] bg-[#F8F9FB] p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0E1E33]">
              <UserCheck className="h-4 w-4 text-[#C99543]" aria-hidden="true" />
              <span>Send to Concerned Person</span>
            </div>

            <div>
              <label htmlFor="recipient-select" className="sr-only">
                Choose Recipient
              </label>
              <select
                id="recipient-select"
                value={recipientKey}
                onChange={(e) => handleRecipientChange(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4DAE4] bg-white px-3 text-sm font-medium text-[#0E1726] focus:border-[#0E1E33] focus:outline-none"
              >
                <option value="owner">
                  Owner{settings.ownerWhatsapp ? ` (${settings.ownerWhatsapp})` : ''}
                </option>
                {settings.staffAccounts.map((staff) => (
                  <option key={staff.id} value={`staff:${staff.id}`}>
                    {staff.name} — {staff.role}
                    {staff.phone ? ` (${staff.phone})` : ''}
                  </option>
                ))}
                <option value="custom">Custom Person (Enter details below)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="recipient-name"
                  className="mb-1 block text-[11px] font-semibold text-[#526071]"
                >
                  Name (shown on PDF)
                </label>
                <input
                  id="recipient-name"
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="e.g. Sales Head"
                  className="min-h-[42px] w-full rounded-xl border border-[#D4DAE4] bg-white px-3 text-xs text-[#0E1726] placeholder:text-[#8A96A8] focus:border-[#0E1E33] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="recipient-whatsapp"
                  className="mb-1 block text-[11px] font-semibold text-[#526071]"
                >
                  WhatsApp Number
                </label>
                <input
                  id="recipient-whatsapp"
                  type="tel"
                  inputMode="tel"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="e.g. 98250 12345"
                  className="min-h-[42px] w-full rounded-xl border border-[#D4DAE4] bg-white px-3 text-xs text-[#0E1726] placeholder:text-[#8A96A8] tabular-nums focus:border-[#0E1E33] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="recipient-email"
                  className="mb-1 block text-[11px] font-semibold text-[#526071]"
                >
                  Email ID (optional)
                </label>
                <input
                  id="recipient-email"
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="min-h-[42px] w-full rounded-xl border border-[#D4DAE4] bg-white px-3 text-xs text-[#0E1726] placeholder:text-[#8A96A8] focus:border-[#0E1E33] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Report Text Preview */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#273447]">
                Report Preview ({periodLabel})
              </span>
              <span className="text-[11px] text-[#6B778C] tabular-nums">
                {stats.total} {stats.total === 1 ? 'record' : 'records'}
              </span>
            </div>
            <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#E1E5EC] bg-[#F4F5F7] p-4 font-sans text-xs leading-relaxed text-[#0E1726]">
              {reportText}
            </pre>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="space-y-2.5 border-t border-[#E1E5EC] bg-[#F4F5F7] px-5 py-4 pb-safe sm:px-6">
          {statusMessage && (
            <p
              className="rounded-xl border border-[#C99543]/40 bg-[#F8F1E4] px-3 py-2 text-center text-[11px] font-semibold text-[#0E1E33]"
              role="status"
            >
              {statusMessage}
            </p>
          )}

          {/* Primary PDF Controls */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void handleSharePdf()}
              disabled={pdfBusy !== null}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0E1E33] px-4 text-xs font-semibold text-white ring-1 ring-[#C99543]/50 transition-colors hover:bg-[#091524] disabled:opacity-65 cursor-pointer"
            >
              <Share2 className="h-4 w-4 shrink-0 text-[#E0B46C]" aria-hidden="true" />
              <span>
                {pdfBusy === 'share' ? 'Preparing PDF…' : `Share ${reportTitleWord} PDF`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={pdfBusy !== null}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#C99543]/80 bg-[#F8F1E4] px-4 text-xs font-semibold text-[#0E1E33] transition-colors hover:bg-[#EFE2CB] disabled:opacity-65 cursor-pointer"
            >
              <FileText className="h-4 w-4 shrink-0 text-[#8F631F]" aria-hidden="true" />
              <span>{pdfBusy === 'download' ? 'Generating…' : 'Download PDF'}</span>
            </button>
          </div>

          {/* Direct Channels & Export */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#0F6A4A] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#0B5138] cursor-pointer"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>

            <a
              href={emailShareUrl}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D4DAE4] bg-white px-3 text-xs font-semibold text-[#0E1E33] transition-colors hover:border-[#C99543] cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#C99543]" aria-hidden="true" />
              <span>Email</span>
            </a>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D4DAE4] bg-white px-3 text-xs font-semibold text-[#273447] transition-colors hover:border-[#C99543] hover:text-[#0E1E33] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D4DAE4] bg-white px-3 text-xs font-semibold text-[#273447] transition-colors hover:border-[#C99543] hover:text-[#0E1E33] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0F6A4A]" aria-hidden="true" />
                  <span className="text-[#0F6A4A]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <p className="text-center text-[10px] text-[#6B778C]">
            Tip: On mobile, <strong>Share PDF</strong> attaches the PDF directly in WhatsApp or Mail. On desktop, download the PDF and attach it.
          </p>
        </div>
      </div>
    </div>
  );
};
