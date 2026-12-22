import React, { useState } from 'react';
import { Download, Share, MoreVertical, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const isAndroid =
    typeof navigator !== 'undefined' &&
    /android/i.test(navigator.userAgent || '');

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C99543]/60 bg-[#C99543]/15 px-2.5 py-1.5 text-xs font-semibold text-[#F4D9A7] transition-colors hover:bg-[#C99543]/25 whitespace-nowrap shrink-0 cursor-pointer sm:px-3"
        aria-label="Install app on your device"
      >
        <Download className="h-3.5 w-3.5 text-[#E0B46C]" aria-hidden="true" />
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#091524]/70 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E1E5EC] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0E1E33] text-[#E0B46C]">
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display text-2xl font-bold leading-tight text-[#0E1E33]"
                  >
                    Install THE WINSTON
                  </h3>
                  <p className="text-[11px] text-[#526071]">
                    {isIOS
                      ? 'iPhone / iPad Home Screen'
                      : isAndroid
                        ? 'Android Home Screen'
                        : 'Add to your phone or desktop'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#526071] hover:bg-[#F4F5F7] cursor-pointer"
                aria-label="Close install guide"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-[#0E1726]">
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#C99543] tabular-nums">1.</span>
                  <span>
                    Open this link in <strong>Safari</strong> and tap the{' '}
                    <Share className="mx-0.5 inline h-4 w-4 text-[#0E1E33]" />{' '}
                    <strong>Share</strong> button.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#C99543] tabular-nums">2.</span>
                  <span>
                    Scroll down and select <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#C99543] tabular-nums">3.</span>
                  <span>
                    Tap <strong>Add</strong> in the top corner to launch it full-screen like an app.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-[#0E1726]">
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#C99543] tabular-nums">1.</span>
                  <span>
                    Open this link in <strong>Chrome</strong> and tap the{' '}
                    <MoreVertical className="mx-0.5 inline h-4 w-4 text-[#0E1E33]" />{' '}
                    menu button in the top-right corner.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#C99543] tabular-nums">2.</span>
                  <span>
                    Tap <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#C99543] tabular-nums">3.</span>
                  <span>
                    Confirm <strong>Install</strong> — it will appear on your home screen with THE WINSTON icon.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#0E1E33] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#091524] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
