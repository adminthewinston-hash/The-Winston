import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Loader2,
  ArrowRight,
  Volume2,
  VolumeX,
  Pause,
  Play,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
  Printer,
} from 'lucide-react';
import {
  BEST_TIME_OPTIONS,
  INTEREST_OPTIONS,
  PURPOSE_OPTIONS,
  SOURCE_OPTIONS,
  TIMELINE_OPTIONS,
  type Lead,
  type LeadDraft,
} from '../types';
import {
  formatDisplayDate,
  getTodayISO,
  joinMultiValue,
  normalizePhone10,
} from '../services/sheetsApi';
import { WinstonEmblem } from './WinstonEmblem';
import { CustomerSlipModal } from './CustomerSlipModal';

interface InquiryFormProps {
  existingLeads: Lead[];
  staffMembers: string[];
  isWalkInMode?: boolean;
  onSubmitInquiry: (draft: LeadDraft) => Promise<void>;
  onOpenExistingLead?: (lead: Lead) => void;
}

const BRAND_VIDEO_URL =
  '/assets/aistudio/WhatsApp_Video_2026-12-18_at_8.52.43_AM_a26072e8.mp4';

const inputBase =
  'w-full min-h-[46px] rounded-xl border border-[#D4DAE4] bg-white px-3.5 py-2.5 text-sm text-[#0E1726] placeholder:text-[#8A96A8] transition-colors hover:border-[#C99543]/70 focus:border-[#0E1E33] focus:outline-none focus:ring-2 focus:ring-[#C99543]/25';

const labelBase = 'mb-1.5 block text-xs font-semibold text-[#273447]';

export const InquiryForm: React.FC<InquiryFormProps> = ({
  existingLeads,
  staffMembers,
  isWalkInMode = false,
  onSubmitInquiry,
  onOpenExistingLead,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);

  const [date, setDate] = useState<string>(getTodayISO());
  const [fullName, setFullName] = useState('');
  const [mobileNo, setMobileNo] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [interestedIn, setInterestedIn] = useState<string[]>([]);
  const [preferredBudget, setPreferredBudget] = useState('');
  const [preferredPlotSize, setPreferredPlotSize] = useState('');
  const [planningToBuy, setPlanningToBuy] = useState('');
  const [purpose, setPurpose] = useState('');
  const [bestTimeToReach, setBestTimeToReach] = useState('');
  const [sources, setSources] = useState<string[]>(
    isWalkInMode ? ['Walk-In'] : []
  );
  const [otherSource, setOtherSource] = useState('');
  const [cpName, setCpName] = useState('');
  const [cpContact, setCpContact] = useState('');
  const [cpFirm, setCpFirm] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedSlip, setSubmittedSlip] = useState<LeadDraft | null>(null);
  const [showSlipModal, setShowSlipModal] = useState(false);

  const duplicateLead = useMemo(() => {
    if (isWalkInMode) return null;
    const normalized = normalizePhone10(mobileNo);
    if (normalized.length < 10) return null;
    return (
      existingLeads.find((l) => normalizePhone10(l['Mobile No']) === normalized) ||
      null
    );
  }, [existingLeads, mobileNo, isWalkInMode]);

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const toggleMulti = (
    list: string[],
    value: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter(
      list.includes(value)
        ? list.filter((item) => item !== value)
        : [...list, value]
    );
  };

  const resetForm = () => {
    setDate(getTodayISO());
    setFullName('');
    setMobileNo('');
    setEmail('');
    setAddress('');
    setInterestedIn([]);
    setPreferredBudget('');
    setPreferredPlotSize('');
    setPlanningToBuy('');
    setPurpose('');
    setBestTimeToReach('');
    setSources(isWalkInMode ? ['Walk-In'] : []);
    setOtherSource('');
    setCpName('');
    setCpContact('');
    setCpFirm('');
    setAssignedTo('');
    setNextFollowUp('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    const trimmedMobile = mobileNo.trim();

    if (!trimmedName) {
      setError('Please enter the customer full name.');
      return;
    }
    if (!trimmedMobile || trimmedMobile.replace(/\D/g, '').length < 8) {
      setError('Please enter a valid mobile number.');
      return;
    }

    const draft: LeadDraft = {
      Date: date || getTodayISO(),
      'Full Name': trimmedName,
      'Mobile No': trimmedMobile,
      Email: email.trim(),
      Address: address.trim(),
      'Interested In': joinMultiValue(interestedIn),
      'Preferred Budget': preferredBudget.trim(),
      'Preferred Plot Size': preferredPlotSize.trim(),
      'Planning To Buy': planningToBuy,
      Purpose: purpose,
      'Best Time to Reach': bestTimeToReach,
      Source: joinMultiValue(sources),
      'Other Source': otherSource.trim(),
      'CP Name': cpName.trim(),
      'CP Contact': cpContact.trim(),
      'CP Firm': cpFirm.trim(),
      'Called Back': false,
      'No Answer': false,
      'Follow Up Notes': '',
      Stage: 'New',
      'Next Follow Up': nextFollowUp,
      'Assigned To': assignedTo,
    };

    try {
      setSubmitting(true);
      await onSubmitInquiry(draft);
      setSubmittedSlip(draft);
      resetForm();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save inquiry. Please check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Walk-In visitor confirmation screen
  if (isWalkInMode && submittedSlip) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="rounded-2xl border border-[#C99543]/50 bg-white p-7 text-center shadow-lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0E1E33] text-[#E0B46C]">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-5 text-3xl font-bold text-[#0E1E33]">
            Thank You, {submittedSlip['Full Name']}
          </h2>
          <p className="mt-2 text-sm text-[#526071]">
            Your inquiry for <strong>THE WINSTON by Anjaney</strong> has been received. Our sales executive will greet you and share complete details shortly.
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => setShowSlipModal(true)}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#C99543]/70 bg-[#F8F1E4] px-4 text-xs font-semibold text-[#0E1E33] cursor-pointer"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>View / Print Slip</span>
            </button>
            <button
              type="button"
              onClick={() => setSubmittedSlip(null)}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-[#0E1E33] px-4 text-xs font-semibold text-white cursor-pointer"
            >
              New Inquiry
            </button>
          </div>
        </div>

        {showSlipModal && (
          <CustomerSlipModal
            lead={submittedSlip}
            onClose={() => setShowSlipModal(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cinematic Architectural Brand Video Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-[#C99543]/35 bg-[#091524] shadow-md">
        <div className="relative h-52 w-full sm:h-60">
          {!videoFailed ? (
            <video
              ref={videoRef}
              src={BRAND_VIDEO_URL}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              onError={() => setVideoFailed(true)}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0E1E33] via-[#132640] to-[#091524]">
              <WinstonEmblem
                className="h-16 w-20 opacity-40"
                primaryColor="#FAF8F5"
                accentColor="#E0B46C"
              />
            </div>
          )}

          <div
            className="absolute inset-0 bg-gradient-to-t from-[#091524]/92 via-[#0E1E33]/58 to-[#091524]/35"
            aria-hidden="true"
          />

          {!videoFailed && (
            <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5 sm:right-5 sm:top-4">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause background video' : 'Play background video'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-[#091524]/60 text-white/90 backdrop-blur-sm transition-colors hover:border-[#C99543] hover:text-[#E0B46C] cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-[#091524]/60 text-white/90 backdrop-blur-sm transition-colors hover:border-[#C99543] hover:text-[#E0B46C] cursor-pointer"
              >
                {isMuted ? (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          )}

          <div className="absolute inset-0 flex flex-col justify-end p-5 sm:flex-row sm:items-end sm:justify-between sm:p-7">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-[#E0B46C]">
                Ambli-Billionaire Street Corner
              </p>
              <h2 className="font-display mt-1 text-3xl font-bold leading-tight text-white sm:text-4xl">
                {isWalkInMode ? 'Welcome — Visitor Inquiry' : 'Customer Inquiry Form'}
              </h2>
              <p className="mt-1 hidden text-xs text-[#D6DDE8] sm:block">
                The Mark of Mastery — a project by Anjaney.
              </p>
            </div>

            <div className="mt-3 flex flex-col gap-1 sm:mt-0 sm:min-w-[186px]">
              <label
                htmlFor="inquiry-date"
                className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#F4D9A7]"
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Inquiry Date
              </label>
              <input
                id="inquiry-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[42px] rounded-xl border border-[#C99543]/55 bg-white/95 px-3 py-2 text-sm font-semibold text-[#0E1726] tabular-nums shadow-sm focus:border-[#E0B46C] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div
          className="rounded-xl border border-[#B42318]/25 bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-[#912018]"
          role="alert"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-7">
            {/* 01. Personal Details */}
            <fieldset className="rounded-2xl border border-[#E1E5EC] bg-white p-5 sm:p-6">
              <legend className="sr-only">Personal Details</legend>
              <div className="mb-5 border-b border-[#EDF0F4] pb-3">
                <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
                  01. Personal Details
                </h3>
                <p className="mt-0.5 text-xs text-[#526071]">
                  Primary contact information for follow-up communication.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="full-name" className={labelBase}>
                    Full Name <span className="text-[#C99543]">*</span>
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rajeshwar Patel"
                    className={inputBase}
                    autoComplete="name"
                  />
                </div>

                <div>
                  <label htmlFor="mobile-no" className={labelBase}>
                    Mobile No. <span className="text-[#C99543]">*</span>
                  </label>
                  <input
                    id="mobile-no"
                    type="tel"
                    inputMode="tel"
                    required
                    value={mobileNo}
                    onChange={(e) => setMobileNo(e.target.value)}
                    placeholder="e.g. 98250 12345"
                    className={`${inputBase} tabular-nums`}
                    autoComplete="tel"
                  />
                </div>

                <div>
                  <label htmlFor="email-address" className={labelBase}>
                    E-Mail Address
                  </label>
                  <input
                    id="email-address"
                    type="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className={inputBase}
                    autoComplete="email"
                  />
                </div>

                {/* Duplicate Mobile Warning */}
                {duplicateLead && (
                  <div
                    className="sm:col-span-2 rounded-xl border border-[#D97724]/50 bg-[#FDF4EA] p-4"
                    role="alert"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#A3580D]"
                          aria-hidden="true"
                        />
                        <div className="text-xs text-[#6A3808]">
                          <p className="font-bold">
                            Existing inquiry found for this mobile number
                          </p>
                          <p className="mt-1 tabular-nums">
                            <strong>{duplicateLead['Full Name']}</strong> ·{' '}
                            {duplicateLead.ID} · {formatDisplayDate(duplicateLead.Date)}
                            {duplicateLead.Stage ? ` · Stage: ${duplicateLead.Stage}` : ''}
                          </p>
                          {duplicateLead['Follow Up Notes'] && (
                            <p className="mt-1 italic text-[#7A430B]">
                              Note: &ldquo;{duplicateLead['Follow Up Notes']}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>
                      {onOpenExistingLead && (
                        <button
                          type="button"
                          onClick={() => onOpenExistingLead(duplicateLead)}
                          className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0E1E33] px-3 text-xs font-semibold text-white hover:bg-[#091524] cursor-pointer"
                        >
                          <span>View Lead</span>
                          <ExternalLink className="h-3.5 w-3.5 text-[#E0B46C]" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label htmlFor="address" className={labelBase}>
                    Address
                  </label>
                  <textarea
                    id="address"
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Residential or business address"
                    className={`${inputBase} min-h-[76px] resize-y`}
                  />
                </div>
              </div>
            </fieldset>

            {/* 02. Property Requirement */}
            <fieldset className="rounded-2xl border border-[#E1E5EC] bg-white p-5 sm:p-6">
              <legend className="sr-only">Property Requirement</legend>
              <div className="mb-5 border-b border-[#EDF0F4] pb-3">
                <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
                  02. Property Requirement
                </h3>
                <p className="mt-0.5 text-xs text-[#526071]">
                  Select preferred commercial unit type, budget, and carpet area.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <span className={labelBase}>Interested In</span>
                  <div className="grid grid-cols-2 gap-3">
                    {INTEREST_OPTIONS.map((option) => {
                      const checked = interestedIn.includes(option);
                      return (
                        <label
                          key={option}
                          className={`flex min-h-[48px] cursor-pointer items-center justify-between rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                            checked
                              ? 'border-[#0E1E33] bg-[#0E1E33]/[0.05] text-[#0E1E33]'
                              : 'border-[#D4DAE4] bg-[#F4F5F7]/60 text-[#273447] hover:border-[#C99543]'
                          }`}
                        >
                          <span>{option}</span>
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={checked}
                            onChange={() =>
                              toggleMulti(interestedIn, option, setInterestedIn)
                            }
                          />
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                              checked
                                ? 'border-[#0E1E33] bg-[#0E1E33] text-[#E0B46C]'
                                : 'border-[#BAC3D1] bg-white'
                            }`}
                            aria-hidden="true"
                          >
                            {checked && <Check className="h-3.5 w-3.5" />}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="preferred-budget" className={labelBase}>
                      Preferred Budget
                    </label>
                    <input
                      id="preferred-budget"
                      type="text"
                      value={preferredBudget}
                      onChange={(e) => setPreferredBudget(e.target.value)}
                      placeholder="e.g. ₹75L – ₹1.2 Cr"
                      className={`${inputBase} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="preferred-size" className={labelBase}>
                      Preferred Plot / Carpet Size
                    </label>
                    <input
                      id="preferred-size"
                      type="text"
                      value={preferredPlotSize}
                      onChange={(e) => setPreferredPlotSize(e.target.value)}
                      placeholder="e.g. 600 – 1200 sq.ft."
                      className={`${inputBase} tabular-nums`}
                    />
                  </div>
                </div>
              </div>
            </fieldset>
          </div>

          {/* Right Column */}
          <div className="space-y-6 lg:col-span-5">
            {/* 03. Timeline & Purpose */}
            <fieldset className="rounded-2xl border border-[#E1E5EC] bg-white p-5 sm:p-6">
              <legend className="sr-only">Timeline &amp; Purpose</legend>
              <div className="mb-5 border-b border-[#EDF0F4] pb-3">
                <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
                  03. Timeline &amp; Purpose
                </h3>
                <p className="mt-0.5 text-xs text-[#526071]">
                  Expected purchase window and buying intent.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <span className={labelBase}>How Soon Planning To Buy</span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {TIMELINE_OPTIONS.map((option) => {
                      const selected = planningToBuy === option;
                      return (
                        <label
                          key={option}
                          className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                            selected
                              ? 'border-[#0E1E33] bg-[#0E1E33]/[0.05] text-[#0E1E33]'
                              : 'border-[#D4DAE4] bg-white text-[#273447] hover:border-[#C99543]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="planningToBuy"
                            value={option}
                            checked={selected}
                            onChange={() => setPlanningToBuy(option)}
                            className="h-4 w-4 accent-[#0E1E33]"
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className={labelBase}>Purpose of Purchase</span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {PURPOSE_OPTIONS.map((option) => {
                      const selected = purpose === option;
                      return (
                        <label
                          key={option}
                          className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                            selected
                              ? 'border-[#0E1E33] bg-[#0E1E33]/[0.05] text-[#0E1E33]'
                              : 'border-[#D4DAE4] bg-white text-[#273447] hover:border-[#C99543]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="purpose"
                            value={option}
                            checked={selected}
                            onChange={() => setPurpose(option)}
                            className="h-4 w-4 accent-[#0E1E33]"
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className={labelBase}>Best Time to Call Back / Reach You</span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {BEST_TIME_OPTIONS.map((option) => {
                      const selected = bestTimeToReach === option;
                      return (
                        <label
                          key={option}
                          className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                            selected
                              ? 'border-[#0E1E33] bg-[#0E1E33]/[0.05] text-[#0E1E33]'
                              : 'border-[#D4DAE4] bg-white text-[#273447] hover:border-[#C99543]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="bestTimeToReach"
                            value={option}
                            checked={selected}
                            onChange={() => setBestTimeToReach(option)}
                            className="h-4 w-4 accent-[#0E1E33]"
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </fieldset>

            {/* 04. Source of Inquiry */}
            <fieldset className="rounded-2xl border border-[#E1E5EC] bg-white p-5 sm:p-6">
              <legend className="sr-only">Source of Inquiry</legend>
              <div className="mb-5 border-b border-[#EDF0F4] pb-3">
                <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
                  04. Source of Inquiry
                </h3>
                <p className="mt-0.5 text-xs text-[#526071]">
                  Select all channels where you learned about The Winston.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {SOURCE_OPTIONS.map((option) => {
                  const checked = sources.includes(option);
                  return (
                    <label
                      key={option}
                      className={`flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                        checked
                          ? 'border-[#0E1E33] bg-[#0E1E33]/[0.05] text-[#0E1E33]'
                          : 'border-[#D4DAE4] bg-white text-[#273447] hover:border-[#C99543]'
                      }`}
                    >
                      <span className="truncate">{option}</span>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() => toggleMulti(sources, option, setSources)}
                      />
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? 'border-[#0E1E33] bg-[#0E1E33] text-[#E0B46C]'
                            : 'border-[#BAC3D1] bg-white'
                        }`}
                        aria-hidden="true"
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="mt-4">
                <label htmlFor="other-source" className={labelBase}>
                  If Other, specify details
                </label>
                <input
                  id="other-source"
                  type="text"
                  value={otherSource}
                  onChange={(e) => setOtherSource(e.target.value)}
                  placeholder="Optional reference or campaign detail"
                  className={inputBase}
                />
              </div>
            </fieldset>
          </div>
        </div>

        {/* 05. Channel Partner Details */}
        <fieldset className="rounded-2xl border border-[#E1E5EC] bg-white p-5 sm:p-6">
          <legend className="sr-only">Channel Partner Details</legend>
          <div className="mb-5 border-b border-[#EDF0F4] pb-3">
            <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
              05. Channel Partner Details
            </h3>
            <p className="mt-0.5 text-xs text-[#526071]">
              Complete if this inquiry was introduced through a broker or partner firm.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="cp-name" className={labelBase}>
                Partner Name
              </label>
              <input
                id="cp-name"
                type="text"
                value={cpName}
                onChange={(e) => setCpName(e.target.value)}
                placeholder="Agent full name"
                className={inputBase}
              />
            </div>

            <div>
              <label htmlFor="cp-contact" className={labelBase}>
                Partner Contact No.
              </label>
              <input
                id="cp-contact"
                type="tel"
                inputMode="tel"
                value={cpContact}
                onChange={(e) => setCpContact(e.target.value)}
                placeholder="Partner mobile"
                className={`${inputBase} tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="cp-firm" className={labelBase}>
                Firm Name
              </label>
              <input
                id="cp-firm"
                type="text"
                value={cpFirm}
                onChange={(e) => setCpFirm(e.target.value)}
                placeholder="Advisory / brokerage firm"
                className={inputBase}
              />
            </div>
          </div>
        </fieldset>

        {/* 06. Internal Assignment (Hidden in public Walk-In QR mode) */}
        {!isWalkInMode && (
          <fieldset className="rounded-2xl border border-[#E1E5EC] bg-white p-5 sm:p-6">
            <legend className="sr-only">Staff Assignment &amp; Reminder</legend>
            <div className="mb-5 border-b border-[#EDF0F4] pb-3">
              <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
                06. Assignment &amp; Next Follow-Up
              </h3>
              <p className="mt-0.5 text-xs text-[#526071]">
                Optional — assign a marketing executive and schedule a reminder date.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="assigned-to" className={labelBase}>
                  Handled By
                </label>
                <select
                  id="assigned-to"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  className={inputBase}
                >
                  <option value="">Unassigned</option>
                  {staffMembers.map((member) => (
                    <option key={member} value={member}>
                      {member}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="next-follow-up" className={labelBase}>
                  Next Follow-Up Reminder Date
                </label>
                <input
                  id="next-follow-up"
                  type="date"
                  value={nextFollowUp}
                  onChange={(e) => setNextFollowUp(e.target.value)}
                  className={`${inputBase} tabular-nums`}
                />
              </div>
            </div>
          </fieldset>
        )}

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={resetForm}
            disabled={submitting}
            className="min-h-[48px] rounded-xl border border-[#D4DAE4] bg-white px-6 py-3 text-sm font-semibold text-[#526071] transition-colors hover:border-[#C99543] hover:text-[#0E1E33] disabled:opacity-60 cursor-pointer"
          >
            Clear Form
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0E1E33] px-8 py-3 text-sm font-semibold text-white shadow-sm ring-1 ring-[#C99543]/40 transition-all hover:bg-[#091524] active:scale-[0.99] disabled:opacity-70 cursor-pointer sm:min-w-[240px]"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#E0B46C]" aria-hidden="true" />
                <span>Saving Inquiry…</span>
              </>
            ) : (
              <>
                <span>Submit Inquiry</span>
                <ArrowRight className="h-4 w-4 text-[#E0B46C]" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
