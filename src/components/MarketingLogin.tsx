import React, { useState } from 'react';
import { Lock, LogIn, ShieldCheck, Loader2 } from 'lucide-react';
import type { User } from 'firebase/auth';

interface MarketingLoginProps {
  authReady: boolean;
  firebaseUser: User | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onStaffPinLogin: (loginId: string, pin: string) => Promise<void>;
  onGoToAdmin: () => void;
}

export const MarketingLogin: React.FC<MarketingLoginProps> = ({
  authReady,
  firebaseUser,
  onGoogleSignIn,
  onGoogleSignOut,
  onStaffPinLogin,
  onGoToAdmin,
}) => {
  const [loginId, setLoginId] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleGoogleConnect = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanId = loginId.trim().toLowerCase();
    const cleanPin = pin.trim();

    if (!cleanId || !cleanPin) {
      setError('Enter both your Login ID and PIN.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onStaffPinLogin(cleanId, cleanPin);
      setLoginId('');
      setPin('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Invalid Login ID or PIN. Contact Admin if your access was removed.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-6 sm:py-12">
      <div className="rounded-2xl border border-[#E1E5EC] bg-white p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0E1E33] text-[#E0B46C] ring-1 ring-[#C99543]/50">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>

        <h2 className="font-display mt-5 text-3xl font-bold text-[#0E1E33]">
          Marketing &amp; Sales Login
        </h2>
        <p className="mt-1.5 text-xs text-[#526071]">
          Sign in with the Login ID and PIN created by Admin to view submitted inquiry forms across devices.
        </p>

        {!authReady ? (
          <div className="mt-8 flex items-center justify-center gap-2 text-xs font-medium text-[#526071]">
            <Loader2 className="h-4 w-4 animate-spin text-[#C99543]" aria-hidden="true" />
            <span>Connecting…</span>
          </div>
        ) : !firebaseUser ? (
          <div className="mt-6 space-y-4">
            <button
              type="button"
              onClick={() => void handleGoogleConnect()}
              disabled={isSubmitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#0E1E33] px-5 text-sm font-semibold text-white ring-1 ring-[#C99543]/40 transition-colors hover:bg-[#091524] disabled:opacity-65 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#E0B46C]" aria-hidden="true" />
              ) : (
                <LogIn className="h-4 w-4 text-[#E0B46C]" aria-hidden="true" />
              )}
              <span>Continue with Google</span>
            </button>

            <p className="text-[11px] leading-relaxed text-[#6B778C]">
              Step 1 verifies your device securely. Next, enter the Login ID &amp; PIN given by Admin.
            </p>

            {error && (
              <p className="text-xs font-semibold text-[#B42318]" role="alert">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={onGoToAdmin}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 text-xs font-semibold text-[#0E1E33] hover:text-[#C99543] cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Are you Admin? Open Admin Panel</span>
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4 text-left">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E1E5EC] bg-[#F4F5F7] px-3.5 py-2.5 text-[11px]">
              <span className="truncate font-medium text-[#273447]">
                Google: <strong className="text-[#0E1E33]">{firebaseUser.email}</strong>
              </span>
              <button
                type="button"
                onClick={() => void onGoogleSignOut()}
                className="shrink-0 font-semibold text-[#0E1E33] underline hover:text-[#C99543] cursor-pointer"
              >
                Switch
              </button>
            </div>

            <div>
              <label
                htmlFor="mkt-login-id"
                className="mb-1.5 block text-xs font-semibold text-[#273447]"
              >
                Login ID
              </label>
              <input
                id="mkt-login-id"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                value={loginId}
                onChange={(e) => {
                  setLoginId(e.target.value);
                  setError(null);
                }}
                placeholder="Enter your Login ID"
                className="min-h-[48px] w-full rounded-xl border border-[#D4DAE4] bg-[#F4F5F7] px-3.5 text-sm font-medium text-[#0E1726] placeholder:text-[#8A96A8] focus:border-[#0E1E33] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="mkt-login-pin"
                className="mb-1.5 block text-xs font-semibold text-[#273447]"
              >
                PIN
              </label>
              <input
                id="mkt-login-pin"
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setError(null);
                }}
                placeholder="Enter your PIN"
                autoComplete="off"
                className="min-h-[48px] w-full rounded-xl border border-[#D4DAE4] bg-[#F4F5F7] px-3.5 text-center text-lg font-bold tracking-[0.3em] text-[#0E1726] placeholder:text-sm placeholder:font-medium placeholder:tracking-normal placeholder:text-[#8A96A8] focus:border-[#0E1E33] focus:bg-white focus:outline-none tabular-nums"
              />
            </div>

            {error && (
              <p className="text-center text-xs font-semibold text-[#B42318]" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0E1E33] px-5 text-sm font-semibold text-white ring-1 ring-[#C99543]/40 transition-colors hover:bg-[#091524] disabled:opacity-65 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#E0B46C]" aria-hidden="true" />
              ) : (
                <LogIn className="h-4 w-4 text-[#E0B46C]" aria-hidden="true" />
              )}
              <span>{isSubmitting ? 'Signing In…' : 'Sign In to Follow-Up'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
