import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Copy,
  Check,
  MessageCircle,
  Share2,
  Users,
  ClipboardList,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

type ShareLinkType = 'portal' | 'walkin';

interface ShareAppModalProps {
  onClose: () => void;
  defaultType?: ShareLinkType;
}

export const ShareAppModal: React.FC<ShareAppModalProps> = ({
  onClose,
  defaultType = 'portal',
}) => {
  const [linkType, setLinkType] = useState<ShareLinkType>(defaultType);
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : '';

  const shareUrl = useMemo(() => {
    if (!origin) return '';
    return linkType === 'walkin' ? `${origin}/?mode=walkin` : origin;
  }, [origin, linkType]);

  const shareMessage = useMemo(() => {
    if (linkType === 'walkin') {
      return [
        'THE WINSTON by Anjaney — Customer Inquiry Form',
        'Please fill out your property requirement details here:',
        shareUrl,
      ]
        .filter(Boolean)
        .join('\n');
    }
    return [
      'THE WINSTON by Anjaney — Inquiry Portal',
      'Open this link in Chrome or Safari to access the portal:',
      shareUrl,
    ]
      .filter(Boolean)
      .join('\n');
  }, [linkType, shareUrl]);

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const area = document.createElement('textarea');
      area.value = shareUrl;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({
        title:
          linkType === 'walkin'
            ? 'THE WINSTON — Customer Inquiry Form'
            : 'THE WINSTON by Anjaney Portal',
        text: shareMessage,
        url: shareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const modal = (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#091524]/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-app-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-3xl border border-[#E1E5EC] bg-white p-5 pb-safe shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[#EDF0F4] pb-3.5">
          <div>
            <h3
              id="share-app-title"
              className="font-display text-2xl font-bold text-[#0E1E33]"
            >
              Share App Link
            </h3>
            <p className="text-xs text-[#526071]">
              Send the portal link to your team or the walk-in form to visitors.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E1E5EC] bg-[#F4F5F7] text-[#526071] hover:border-[#0E1E33] hover:text-[#0E1E33] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Link Type Switcher */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-[#E1E5EC] bg-[#F4F5F7] p-1">
          <button
            type="button"
            onClick={() => {
              setLinkType('portal');
              setCopied(false);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              linkType === 'portal'
                ? 'bg-[#0E1E33] text-white shadow-sm'
                : 'text-[#526071] hover:text-[#0E1E33]'
            }`}
          >
            <Users
              className={`h-3.5 w-3.5 ${linkType === 'portal' ? 'text-[#E0B46C]' : ''}`}
              aria-hidden="true"
            />
            <span>Team Portal</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLinkType('walkin');
              setCopied(false);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              linkType === 'walkin'
                ? 'bg-[#0E1E33] text-white shadow-sm'
                : 'text-[#526071] hover:text-[#0E1E33]'
            }`}
          >
            <ClipboardList
              className={`h-3.5 w-3.5 ${linkType === 'walkin' ? 'text-[#E0B46C]' : ''}`}
              aria-hidden="true"
            />
            <span>Visitor Form</span>
          </button>
        </div>

        {/* QR Code */}
        {shareUrl && (
          <div className="mt-5 flex flex-col items-center">
            <div className="rounded-2xl border border-[#C99543]/40 bg-white p-3.5 shadow-sm">
              <QRCodeSVG
                value={shareUrl}
                size={156}
                fgColor="#0E1E33"
                bgColor="#FFFFFF"
                level="M"
              />
            </div>
            <p className="mt-2 text-[11px] font-medium text-[#6B778C]">
              {linkType === 'walkin'
                ? 'Scan to open customer inquiry form only'
                : 'Scan to open THE WINSTON portal in Chrome / Safari'}
            </p>
          </div>
        )}

        {/* URL Box */}
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#D4DAE4] bg-[#F4F5F7] p-1.5 pl-3">
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#0E1726]">
            {shareUrl}
          </span>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-[#0E1E33] px-3 text-xs font-semibold text-white hover:bg-[#091524] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#E0B46C]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#E0B46C]" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        {/* Share Buttons */}
        <div className={`mt-4 grid gap-2.5 ${canNativeShare ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0F6A4A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0B533A]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Share on WhatsApp</span>
          </a>

          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#C99543]/60 bg-[#F8F1E4] px-4 text-xs font-semibold text-[#0E1E33] transition-colors hover:bg-[#EFE2CB] cursor-pointer"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>More Options</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modal, document.body);
};
