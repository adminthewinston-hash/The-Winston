import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Lead } from '../types';
import { formatDisplayDate } from './sheetsApi';

export interface ReportPdfStats {
  total: number;
  calledBack: number;
  noAnswer: number;
  pending: number;
  shopCount: number;
  officeCount: number;
  personalCount: number;
  investmentCount: number;
  cpCount: number;
  topSources: Array<[string, number]>;
  topCps: Array<[string, number]>;
  stageBreakdown: ReadonlyArray<readonly [string, number]>;
  staffBreakdown: Array<[string, number]>;
}

export interface GenerateInquiryReportPdfInput {
  leads: Lead[];
  mode: 'day' | 'range' | 'month';
  periodLabel: string;
  periodSlug: string;
  stats: ReportPdfStats;
  recipientName?: string;
}

export interface GeneratedPdfResult {
  blob: Blob;
  file: File;
  filename: string;
}

const NAVY: [number, number, number] = [14, 30, 51];
const GOLD: [number, number, number] = [201, 149, 67];
const GOLD_LIGHT: [number, number, number] = [224, 180, 108];
const CREAM: [number, number, number] = [248, 241, 228];
const SURFACE: [number, number, number] = [244, 245, 247];
const BORDER: [number, number, number] = [225, 229, 236];
const INK: [number, number, number] = [14, 23, 38];
const SLATE: [number, number, number] = [82, 96, 113];
const EMERALD: [number, number, number] = [15, 106, 74];
const EMERALD_BG: [number, number, number] = [237, 247, 243];
const AMBER: [number, number, number] = [163, 88, 13];
const AMBER_BG: [number, number, number] = [253, 244, 234];

/** Normalize characters outside standard PDF Helvetica WinAnsi encoding. */
function pdfText(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  return raw
    .replace(/[\u2013\u2014\u2015]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '|')
    .replace(/\u2026/g, '...')
    .replace(/\u20B9/g, 'Rs. ')
    .replace(/\u00A0/g, ' ');
}

function leadStatusLabel(lead: Partial<Lead>): string {
  if (lead['Called Back']) return 'Called Back';
  if (lead['No Answer']) return 'No Answer';
  return 'Pending Call';
}

function safeFileSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

function buildResult(doc: jsPDF, filename: string): GeneratedPdfResult {
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });
  return { blob, file, filename };
}

export function downloadPdfBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function generateInquiryReportPdf({
  leads,
  mode,
  periodLabel,
  periodSlug,
  stats,
  recipientName,
}: GenerateInquiryReportPdfInput): GeneratedPdfResult {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const marginX = 10;
  const contentWidth = pageWidth - marginX * 2; // 277mm

  const reportHeading =
    mode === 'day'
      ? 'DAILY CUSTOMER INQUIRY REPORT'
      : mode === 'range'
        ? 'DATE-WISE CUSTOMER INQUIRY REPORT'
        : 'MONTHLY CUSTOMER INQUIRY REPORT';
  const generatedOn = pdfText(
    new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  );

  // Header Banner
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 28, pageWidth, 1.4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(19);
  doc.text('THE WINSTON', marginX, 12.5);

  doc.setTextColor(...GOLD_LIGHT);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('by Anjaney  |  Ambli-Billionaire Street Corner', marginX, 19);

  if (recipientName && recipientName.trim()) {
    doc.setTextColor(225, 232, 240);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(`Prepared for: ${pdfText(recipientName)}`, marginX, 24.5);
  }

  // Right-side title & period metadata
  doc.setTextColor(...GOLD_LIGHT);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(reportHeading, pageWidth - marginX, 11.5, { align: 'right' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(pdfText(periodLabel), pageWidth - marginX, 18.2, { align: 'right' });

  doc.setTextColor(200, 210, 224);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Generated: ${generatedOn}`, pageWidth - marginX, 24.2, { align: 'right' });

  // KPI Strip
  const kpiY = 34;
  const kpiGap = 3;
  const kpiItems: Array<{
    label: string;
    value: string;
    bg: [number, number, number];
    fg: [number, number, number];
  }> = [
    { label: 'Total Inquiries', value: String(stats.total), bg: SURFACE, fg: NAVY },
    { label: 'Called Back', value: String(stats.calledBack), bg: EMERALD_BG, fg: EMERALD },
    { label: 'No Answer', value: String(stats.noAnswer), bg: AMBER_BG, fg: AMBER },
    { label: 'Pending Call', value: String(stats.pending), bg: CREAM, fg: NAVY },
    {
      label: 'Shop / Office',
      value: `${stats.shopCount} / ${stats.officeCount}`,
      bg: SURFACE,
      fg: INK,
    },
    { label: 'CP Leads', value: String(stats.cpCount), bg: SURFACE, fg: NAVY },
  ];
  const cardW = (contentWidth - kpiGap * (kpiItems.length - 1)) / kpiItems.length;
  const cardH = 15.5;

  kpiItems.forEach((item, idx) => {
    const x = marginX + idx * (cardW + kpiGap);
    doc.setFillColor(...item.bg);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, kpiY, cardW, cardH, 2, 2, 'FD');

    doc.setTextColor(...SLATE);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(item.label, x + 3.5, kpiY + 5.2);

    doc.setTextColor(...item.fg);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.text(item.value, x + 3.5, kpiY + 12.2);
  });

  // Compact Breakdown Strip
  let tableStartY = kpiY + cardH + 5;
  const summaryParts: string[] = [];
  if (stats.stageBreakdown.length > 0) {
    summaryParts.push(
      `Stages: ${stats.stageBreakdown.map(([s, c]) => `${pdfText(s)} (${c})`).join(', ')}`
    );
  }
  if (stats.staffBreakdown.length > 0) {
    summaryParts.push(
      `Team: ${stats.staffBreakdown
        .slice(0, 5)
        .map(([n, c]) => `${pdfText(n)} (${c})`)
        .join(', ')}`
    );
  }
  if (stats.topSources.length > 0) {
    summaryParts.push(
      `Sources: ${stats.topSources
        .slice(0, 4)
        .map(([s, c]) => `${pdfText(s)} (${c})`)
        .join(', ')}`
    );
  }

  if (summaryParts.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...SLATE);
    const wrapped = doc.splitTextToSize(summaryParts.join('   |   '), contentWidth);
    doc.text(wrapped, marginX, tableStartY + 1.5);
    tableStartY += wrapped.length * 3.5 + 2.5;
  }

  // Inquiry Table or Empty State
  if (leads.length === 0) {
    doc.setFillColor(...SURFACE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(marginX, tableStartY + 2, contentWidth, 28, 2.5, 2.5, 'FD');
    doc.setTextColor(...NAVY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(
      `No customer inquiries recorded for ${pdfText(periodLabel)}.`,
      pageWidth / 2,
      tableStartY + 14.5,
      { align: 'center' }
    );
    doc.setTextColor(...SLATE);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      'Select another date, date range, or month to include more inquiries.',
      pageWidth / 2,
      tableStartY + 21,
      { align: 'center' }
    );
  } else {
    const bodyRows = leads.map((lead) => {
      const cpInfo = [lead['CP Name'], lead['CP Firm']].filter(Boolean).join(' / ');
      const notes = [
        lead['Follow Up Notes'] ? pdfText(lead['Follow Up Notes']) : '',
        cpInfo ? `CP: ${pdfText(cpInfo)}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      return [
        pdfText(lead.ID || '-'),
        pdfText(formatDisplayDate(lead.Date) || '-'),
        pdfText(lead['Full Name'] || 'Unnamed'),
        pdfText(lead['Mobile No'] || '-'),
        pdfText(lead['Interested In'] || '-'),
        pdfText(lead['Preferred Budget'] || '-'),
        pdfText(lead['Preferred Plot Size'] || '-'),
        pdfText(lead['Planning To Buy'] || '-'),
        pdfText(lead['Best Time to Reach'] || '-'),
        pdfText(lead.Stage || 'New'),
        pdfText(lead['Assigned To'] || '-'),
        pdfText(leadStatusLabel(lead)),
        notes || '-',
      ];
    });

    autoTable(doc, {
      startY: tableStartY,
      margin: { left: marginX, right: marginX, bottom: 13 },
      head: [
        [
          'ID',
          'Date',
          'Customer',
          'Mobile',
          'Interest',
          'Budget',
          'Size',
          'Timeline',
          'Best Time',
          'Stage',
          'Assigned',
          'Status',
          'Notes / CP',
        ],
      ],
      body: bodyRows,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 6.7,
        cellPadding: { top: 2, right: 1.8, bottom: 2, left: 1.8 },
        textColor: INK,
        lineColor: BORDER,
        lineWidth: 0.2,
        overflow: 'linebreak',
        valign: 'top',
      },
      headStyles: {
        fillColor: NAVY,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 6.8,
        halign: 'left',
        lineColor: NAVY,
      },
      alternateRowStyles: {
        fillColor: [248, 249, 251],
      },
      columnStyles: {
        0: { cellWidth: 15, fontStyle: 'bold', textColor: NAVY },
        1: { cellWidth: 18 },
        2: { cellWidth: 27, fontStyle: 'bold' },
        3: { cellWidth: 20 },
        4: { cellWidth: 17 },
        5: { cellWidth: 18 },
        6: { cellWidth: 17 },
        7: { cellWidth: 19 },
        8: { cellWidth: 24 },
        9: { cellWidth: 20 },
        10: { cellWidth: 18 },
        11: { cellWidth: 19, fontStyle: 'bold' },
        12: { cellWidth: 45 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 11) {
          const val = String(data.cell.raw || '');
          if (val === 'Called Back') {
            data.cell.styles.textColor = EMERALD;
            data.cell.styles.fillColor = EMERALD_BG;
          } else if (val === 'No Answer') {
            data.cell.styles.textColor = AMBER;
            data.cell.styles.fillColor = AMBER_BG;
          } else {
            data.cell.styles.textColor = NAVY;
            data.cell.styles.fillColor = CREAM;
          }
        }
      },
    });
  }

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.35);
    doc.line(marginX, pageHeight - 9.5, pageWidth - marginX, pageHeight - 9.5);

    doc.setTextColor(...SLATE);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.text(
      'THE WINSTON by Anjaney  |  Ambli-Billionaire Street Corner  |  Customer Inquiry Report',
      marginX,
      pageHeight - 5.2
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 5.2, {
      align: 'right',
    });
  }

  const labelType =
    mode === 'day' ? 'Daily' : mode === 'range' ? 'DateRange' : 'Monthly';
  const filename = `The_Winston_${labelType}_Inquiries_${safeFileSegment(periodSlug || 'report')}.pdf`;
  return buildResult(doc, filename);
}

export function generateSingleInquiryPdf(lead: Partial<Lead>): GeneratedPdfResult {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;

  // Header Banner
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(0, 34, pageWidth, 1.8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.text('THE WINSTON', marginX, 16);

  doc.setTextColor(...GOLD_LIGHT);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('by Anjaney  |  Ambli-Billionaire Street Corner', marginX, 24);

  doc.setTextColor(225, 232, 240);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('CUSTOMER INQUIRY SLIP', pageWidth - marginX, 16, { align: 'right' });

  doc.setTextColor(...GOLD_LIGHT);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  if (lead.ID) {
    doc.text(pdfText(lead.ID), pageWidth - marginX, 23.5, { align: 'right' });
  }

  // Title Block
  let y = 50;
  doc.setTextColor(...SLATE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('CUSTOMER INQUIRY ACKNOWLEDGEMENT', marginX, y);

  y += 9;
  doc.setTextColor(...NAVY);
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.text(pdfText(lead['Full Name'] || 'Visitor'), marginX, y);

  doc.setTextColor(...SLATE);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Date: ${pdfText(formatDisplayDate(lead.Date) || '-')}`, pageWidth - marginX, y, {
    align: 'right',
  });

  y += 5;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.4);
  doc.line(marginX, y, pageWidth - marginX, y);

  // Detail Table
  const rows: Array<[string, string]> = [
    ['Mobile No.', pdfText(lead['Mobile No'] || '-')],
    ['Email', pdfText(lead.Email || '-')],
    ['Address', pdfText(lead.Address || '-')],
    ['Interested In', pdfText(lead['Interested In'] || '-')],
    ['Preferred Budget', pdfText(lead['Preferred Budget'] || '-')],
    ['Plot / Carpet Size', pdfText(lead['Preferred Plot Size'] || '-')],
    ['Purchase Timeline', pdfText(lead['Planning To Buy'] || '-')],
    ['Purpose', pdfText(lead.Purpose || '-')],
    ['Best Time to Call Back', pdfText(lead['Best Time to Reach'] || 'Anytime')],
    [
      'Lead Source',
      pdfText(
        [lead.Source, lead['Other Source'] ? `(${lead['Other Source']})` : '']
          .filter(Boolean)
          .join(' ') || '-'
      ),
    ],
    ['Pipeline Stage', pdfText(lead.Stage || 'New')],
    ['Follow-Up Status', pdfText(leadStatusLabel(lead))],
    ['Handled By', pdfText(lead['Assigned To'] || '-')],
  ];

  if (lead['CP Name'] || lead['CP Firm'] || lead['CP Contact']) {
    rows.push([
      'Channel Partner',
      pdfText(
        [lead['CP Name'], lead['CP Firm'], lead['CP Contact']]
          .filter(Boolean)
          .join(' | ')
      ),
    ]);
  }
  if (lead['Next Follow Up']) {
    rows.push(['Next Follow Up', pdfText(formatDisplayDate(lead['Next Follow Up']))]);
  }
  if (lead['Follow Up Notes']) {
    rows.push(['Follow-Up Notes', pdfText(lead['Follow Up Notes'])]);
  }

  autoTable(doc, {
    startY: y + 6,
    margin: { left: marginX, right: marginX },
    tableWidth: contentWidth,
    body: rows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      cellPadding: 3.8,
      lineColor: BORDER,
      lineWidth: 0.25,
      textColor: INK,
    },
    columnStyles: {
      0: { cellWidth: 56, fillColor: SURFACE, fontStyle: 'bold', textColor: NAVY },
      1: { cellWidth: contentWidth - 56 },
    },
  });

  // Footer
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.line(marginX, pageHeight - 16, pageWidth - marginX, pageHeight - 16);

  doc.setTextColor(...SLATE);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text(
    'The Mark of Mastery - Thank you for visiting THE WINSTON by Anjaney.',
    pageWidth / 2,
    pageHeight - 10,
    { align: 'center' }
  );

  const idPart = safeFileSegment(lead.ID || lead['Full Name'] || 'Customer');
  return buildResult(doc, `The_Winston_Inquiry_${idPart}.pdf`);
}
