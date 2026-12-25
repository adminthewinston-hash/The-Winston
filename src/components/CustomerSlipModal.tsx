import React, { useEffect } from 'react';
import { X, Printer, MessageCircle, FileText } from 'lucide-react';
import type { Lead } from '../types';
import { formatDisplayDate, buildWhatsAppPhone } from '../services/sheetsApi';
import { downloadPdfBlob, generateSingleInquiryPdf } from '../services/pdfReport';
import { WinstonEmblem } from './WinstonEmblem';

interface CustomerSlipModalProps {
  lead: Partial<Lead>;
  onClose: () => void;
}

export const CustomerSlipModal: React.FC<CustomerSlipModalProps> = ({
  lead,
  onClose,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const slipMessage = [
    `THE WINSTON by Anjaney`,
    `Ambli-Billionaire Street Corner`,
    `────────────────────────`,
    `Thank you for your inquiry, ${lead['Full Name'] || 'Valued Guest'}!`,
    lead.ID ? `Inquiry ID: ${lead.ID}` : '',
    `Date: ${formatDisplayDate(lead.Date)}`,
    lead['Interested In'] ? `Interest: ${lead['Interested In']}` : '',
    lead['Preferred Budget'] ? `Budget: ${lead['Preferred Budget']}` : '',
    lead['Preferred Plot Size'] ? `Size: ${lead['Preferred Plot Size']}` : '',
    lead['Best Time to Reach']
      ? `Best Time to Call: ${lead['Best Time to Reach']}`
      : '',
    lead['Assigned To'] ? `Executive: ${lead['Assigned To']}` : '',
    ``,
    `Our sales team will connect with you shortly.`,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappUrl = `https://wa.me/${buildWhatsAppPhone(lead['Mobile No'] || '')}?text=${encodeURIComponent(slipMessage)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#091524]/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="slip-title"
    >
      <div className="print-only-card w-full max-w-lg overflow-hidden rounded-2xl border border-[#C99543]/50 bg-white shadow-2xl">
        {/* Luxury Branded Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#C99543]/40 bg-[#0E1E33] px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <WinstonEmblem className="h-9 w-11 shrink-0" primaryColor="#FAF8F5" accentColor="#E0B46C" />
            <div>
              <h3 id="slip-title" className="font-display text-2xl font-bold tracking-[0.06em]">
                THE WINSTON
              </h3>
              <p className="text-[11px] text-[#E0B46C]">
                Ambli-Billionaire Street Corner • By Anjaney
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="no-print flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:border-[#C99543] cursor-pointer"
            aria-label="Close inquiry slip"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Slip Content */}
        <div className="space-y-4 p-6">
          <div className="flex items-baseline justify-between border-b border-[#EDF0F4] pb-3">
            <div>
              <p className="text-[11px] font-semibold text-[#526071]">
                Customer Inquiry Acknowledgement
              </p>
              <h4 className="font-display mt-0.5 text-3xl font-bold text-[#0E1E33]">
                {lead['Full Name'] || 'Visitor'}
              </h4>
            </div>
            <div className="text-right">
              {lead.ID && (
                <p className="text-xs font-bold text-[#C99543] tabular-nums">
                  {lead.ID}
                </p>
              )}
              <p className="text-xs font-semibold text-[#273447] tabular-nums">
                {formatDisplayDate(lead.Date)}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-5 gap-y-3 text-xs">
            <div>
              <dt className="text-[#6B778C]">Mobile No.</dt>
              <dd className="mt-0.5 font-semibold text-[#0E1726] tabular-nums">
                {lead['Mobile No'] || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B778C]">Email</dt>
              <dd className="mt-0.5 truncate font-medium text-[#0E1726]">
                {lead.Email || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B778C]">Interested In</dt>
              <dd className="mt-0.5 font-semibold text-[#0E1E33]">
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
              <dt className="text-[#6B778C]">Plot / Carpet Size</dt>
              <dd className="mt-0.5 font-medium text-[#0E1726] tabular-nums">
                {lead['Preferred Plot Size'] || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B778C]">Purchase Timeline</dt>
              <dd className="mt-0.5 font-medium text-[#0E1726]">
                {lead['Planning To Buy'] || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B778C]">Purpose</dt>
              <dd className="mt-0.5 font-medium text-[#0E1726]">
                {lead.Purpose || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B778C]">Source</dt>
              <dd className="mt-0.5 font-medium text-[#0E1726]">
                {lead.Source || '—'}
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
            {lead['CP Name'] && (
              <div className="col-span-2">
                <dt className="text-[#6B778C]">Channel Partner</dt>
                <dd className="mt-0.5 font-medium text-[#0E1726]">
                  {lead['CP Name']}
                  {lead['CP Firm'] ? ` (${lead['CP Firm']})` : ''}
                  {lead['CP Contact'] ? ` · ${lead['CP Contact']}` : ''}
                </dd>
              </div>
            )}
            {lead['Assigned To'] && (
              <div className="col-span-2 border-t border-[#EDF0F4] pt-2.5">
                <dt className="text-[#6B778C]">Handled By</dt>
                <dd className="mt-0.5 font-semibold text-[#0E1E33]">
                  {lead['Assigned To']}
                </dd>
              </div>
            )}
          </dl>

          <p className="border-t border-[#EDF0F4] pt-3 text-center text-[11px] text-[#6B778C]">
            The Mark of Mastery — Thank you for visiting THE WINSTON by Anjaney.
          </p>
        </div>

        {/* Actions */}
        <div className="no-print flex flex-col gap-2 border-t border-[#E1E5EC] bg-[#F4F5F7] px-6 py-4 sm:flex-row">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F6A4A] px-3 text-xs font-semibold text-white hover:bg-[#0B5138]"
          >
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={() => {
              const { blob, filename } = generateSingleInquiryPdf(lead);
              downloadPdfBlob(blob, filename);
            }}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#C99543]/70 bg-[#F8F1E4] px-3 text-xs font-semibold text-[#0E1E33] hover:bg-[#EFE2CB] cursor-pointer"
          >
            <FileText className="h-4 w-4 shrink-0 text-[#8F631F]" aria-hidden="true" />
            <span>Save PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0E1E33] px-3 text-xs font-semibold text-white hover:bg-[#091524] cursor-pointer"
          >
            <Printer className="h-4 w-4 shrink-0 text-[#E0B46C]" aria-hidden="true" />
            <span>Print</span>
          </button>
        </div>
      </div>
    </div>
  );
};
