import React, { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Printer, Download, Copy, Check, ExternalLink } from 'lucide-react';
import { WinstonEmblem } from './WinstonEmblem';

export const AdminQrStandee: React.FC = () => {
  const qrWrapRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);

  const walkInUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?mode=walkin`
      : '?mode=walkin';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(walkInUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const area = document.createElement('textarea');
      area.value = walkInUrl;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadQr = () => {
    const canvas = qrWrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'The_Winston_WalkIn_QR.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Printable QR Standee Card */}
      <div className="lg:col-span-7">
        <div className="print-only-card mx-auto max-w-md overflow-hidden rounded-3xl border border-[#C99543]/60 bg-white text-center shadow-lg">
          <div className="bg-[#0E1E33] px-6 py-7 text-white">
            <WinstonEmblem
              className="mx-auto h-10 w-14"
              primaryColor="#FAF8F5"
              accentColor="#E0B46C"
            />
            <h3 className="font-display mt-3 text-3xl font-bold tracking-[0.08em]">
              THE WINSTON
            </h3>
            <p className="mt-1 text-[11px] font-medium tracking-[0.14em] text-[#E0B46C]">
              Ambli-Billionaire Street Corner • By Anjaney
            </p>
          </div>

          <div className="px-6 py-8">
            <p className="text-xs font-semibold tracking-wide text-[#526071]">
              Welcome to our Sales Lounge
            </p>
            <h4 className="font-display mt-1 text-2xl font-bold text-[#0E1E33]">
              Scan to Register Your Inquiry
            </h4>

            <div
              ref={qrWrapRef}
              className="mx-auto mt-6 inline-flex items-center justify-center rounded-2xl border border-[#E1E5EC] bg-white p-4 shadow-sm"
            >
              <QRCodeCanvas
                value={walkInUrl}
                size={210}
                level="H"
                fgColor="#0E1E33"
                bgColor="#FFFFFF"
                includeMargin={false}
              />
            </div>

            <p className="mt-5 text-[11px] text-[#6B778C]">
              Point your phone camera at the QR code to fill your inquiry form directly — no app download required.
            </p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="no-print space-y-4 lg:col-span-5">
        <div className="rounded-2xl border border-[#E1E5EC] bg-white p-5">
          <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
            Walk-In QR Form Link
          </h3>
          <p className="mt-1 text-xs text-[#526071]">
            Opening this link shows visitors only the inquiry form — Follow-Up and Admin tabs stay completely hidden.
          </p>

          <div className="mt-4 break-all rounded-xl border border-[#E1E5EC] bg-[#F4F5F7] p-3 text-xs font-medium text-[#0E1726]">
            {walkInUrl}
          </div>

          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0E1E33] px-4 text-xs font-semibold text-white hover:bg-[#091524] cursor-pointer"
            >
              <Printer className="h-4 w-4 text-[#E0B46C]" aria-hidden="true" />
              <span>Print Reception Standee</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadQr}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#C99543]/70 bg-[#F8F1E4] px-4 text-xs font-semibold text-[#0E1E33] hover:bg-[#EFE2CB] cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download QR PNG</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4DAE4] bg-white px-4 text-xs font-semibold text-[#273447] hover:border-[#C99543] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#0F6A4A]" aria-hidden="true" />
                  <span className="text-[#0F6A4A]">Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy Walk-In Link</span>
                </>
              )}
            </button>

            <a
              href={walkInUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4DAE4] bg-white px-4 text-xs font-semibold text-[#273447] hover:border-[#0E1E33]"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>Preview Visitor Form</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
