import React, { useEffect, useState } from 'react';
import { X, Save, Loader2, Check, History, Trash2 } from 'lucide-react';
import {
  BEST_TIME_OPTIONS,
  INTEREST_OPTIONS,
  PURPOSE_OPTIONS,
  SOURCE_OPTIONS,
  STAGE_OPTIONS,
  TIMELINE_OPTIONS,
  type Lead,
  type LeadStage,
} from '../types';
import {
  formatTimestamp,
  joinMultiValue,
  splitMultiValue,
} from '../services/sheetsApi';
import { getLeadActivity } from '../services/settingsStore';

interface EditLeadModalProps {
  lead: Lead;
  staffMembers: string[];
  onClose: () => void;
  onSave: (
    leadId: string,
    updatedFields: Partial<Lead>,
    activityNote?: string
  ) => Promise<void>;
  onRequestDelete?: (lead: Lead) => void;
}

const inputCls =
  'w-full min-h-[42px] rounded-xl border border-[#D4DAE4] bg-white px-3 py-2 text-sm text-[#0E1726] focus:border-[#0E1E33] focus:outline-none focus:ring-2 focus:ring-[#C99543]/25';

const labelCls = 'mb-1 block text-xs font-semibold text-[#273447]';

export const EditLeadModal: React.FC<EditLeadModalProps> = ({
  lead,
  staffMembers,
  onClose,
  onSave,
  onRequestDelete,
}) => {
  const [date, setDate] = useState(lead.Date || '');
  const [fullName, setFullName] = useState(lead['Full Name'] || '');
  const [mobileNo, setMobileNo] = useState(lead['Mobile No'] || '');
  const [email, setEmail] = useState(lead.Email || '');
  const [address, setAddress] = useState(lead.Address || '');
  const [interestedIn, setInterestedIn] = useState<string[]>(
    splitMultiValue(lead['Interested In'])
  );
  const [preferredBudget, setPreferredBudget] = useState(
    lead['Preferred Budget'] || ''
  );
  const [preferredPlotSize, setPreferredPlotSize] = useState(
    lead['Preferred Plot Size'] || ''
  );
  const [planningToBuy, setPlanningToBuy] = useState(
    lead['Planning To Buy'] || ''
  );
  const [purpose, setPurpose] = useState(lead.Purpose || '');
  const [bestTimeToReach, setBestTimeToReach] = useState(
    lead['Best Time to Reach'] || ''
  );
  const [sources, setSources] = useState<string[]>(splitMultiValue(lead.Source));
  const [otherSource, setOtherSource] = useState(lead['Other Source'] || '');
  const [cpName, setCpName] = useState(lead['CP Name'] || '');
  const [cpContact, setCpContact] = useState(lead['CP Contact'] || '');
  const [cpFirm, setCpFirm] = useState(lead['CP Firm'] || '');
  const [stage, setStage] = useState<LeadStage>(lead.Stage || 'New');
  const [nextFollowUp, setNextFollowUp] = useState(lead['Next Follow Up'] || '');
  const [assignedTo, setAssignedTo] = useState(lead['Assigned To'] || '');
  const [followUpNotes, setFollowUpNotes] = useState(
    lead['Follow Up Notes'] || ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activity = getLeadActivity(lead.ID);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const toggleMulti = (
    list: string[],
    value: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter(
      list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim()) {
      setError('Full Name is required.');
      return;
    }
    if (!mobileNo.trim()) {
      setError('Mobile No. is required.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        lead.ID,
        {
          Date: date,
          'Full Name': fullName.trim(),
          'Mobile No': mobileNo.trim(),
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
          Stage: stage,
          'Next Follow Up': nextFollowUp,
          'Assigned To': assignedTo,
          'Follow Up Notes': followUpNotes.trim(),
        },
        'Details edited by Admin'
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save changes right now.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#091524]/65 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-lead-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#E1E5EC] bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#C99543]/30 bg-[#0E1E33] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#E0B46C] tabular-nums">
              Record {lead.ID}
            </p>
            <h3
              id="edit-lead-title"
              className="font-display truncate text-2xl font-bold text-white"
            >
              Edit Inquiry Details
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:border-[#C99543] hover:text-[#E0B46C] cursor-pointer"
            aria-label="Close edit modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
          noValidate
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            {error && (
              <div
                className="rounded-xl border border-[#B42318]/25 bg-[#FEF3F2] px-4 py-2.5 text-xs font-medium text-[#912018]"
                role="alert"
              >
                {error}
              </div>
            )}

            {/* Pipeline CRM Fields */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E1E5EC] bg-[#F4F5F7]/70 p-4 sm:grid-cols-3">
              <div>
                <label htmlFor="edit-stage" className={labelCls}>
                  Pipeline Stage
                </label>
                <select
                  id="edit-stage"
                  value={stage}
                  onChange={(e) => setStage(e.target.value as LeadStage)}
                  className={inputCls}
                >
                  {STAGE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edit-reminder" className={labelCls}>
                  Next Follow-Up
                </label>
                <input
                  id="edit-reminder"
                  type="date"
                  value={nextFollowUp}
                  onChange={(e) => setNextFollowUp(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="edit-staff" className={labelCls}>
                  Handled By
                </label>
                <select
                  id="edit-staff"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Unassigned</option>
                  {staffMembers.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-date" className={labelCls}>
                  Date
                </label>
                <input
                  id="edit-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="edit-name" className={labelCls}>
                  Full Name *
                </label>
                <input
                  id="edit-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="edit-mobile" className={labelCls}>
                  Mobile No. *
                </label>
                <input
                  id="edit-mobile"
                  type="tel"
                  value={mobileNo}
                  onChange={(e) => setMobileNo(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="edit-email" className={labelCls}>
                  Email
                </label>
                <input
                  id="edit-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="edit-address" className={labelCls}>
                  Address
                </label>
                <input
                  id="edit-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[#EDF0F4] pt-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <span className={labelCls}>Interested In</span>
                <div className="grid grid-cols-2 gap-2.5">
                  {INTEREST_OPTIONS.map((opt) => {
                    const active = interestedIn.includes(opt);
                    return (
                      <label
                        key={opt}
                        className={`flex min-h-[40px] cursor-pointer items-center justify-between rounded-xl border px-3 text-xs font-semibold ${
                          active
                            ? 'border-[#0E1E33] bg-[#0E1E33]/[0.06] text-[#0E1E33]'
                            : 'border-[#D4DAE4] text-[#273447]'
                        }`}
                      >
                        <span>{opt}</span>
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={active}
                          onChange={() =>
                            toggleMulti(interestedIn, opt, setInterestedIn)
                          }
                        />
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            active
                              ? 'border-[#0E1E33] bg-[#0E1E33] text-[#E0B46C]'
                              : 'border-[#BAC3D1] bg-white'
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="edit-budget" className={labelCls}>
                  Preferred Budget
                </label>
                <input
                  id="edit-budget"
                  type="text"
                  value={preferredBudget}
                  onChange={(e) => setPreferredBudget(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="edit-size" className={labelCls}>
                  Plot / Carpet Size
                </label>
                <input
                  id="edit-size"
                  type="text"
                  value={preferredPlotSize}
                  onChange={(e) => setPreferredPlotSize(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>

              <div>
                <label htmlFor="edit-timeline" className={labelCls}>
                  Planning To Buy
                </label>
                <select
                  id="edit-timeline"
                  value={planningToBuy}
                  onChange={(e) => setPlanningToBuy(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select timeline</option>
                  {TIMELINE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="edit-purpose" className={labelCls}>
                  Purpose
                </label>
                <select
                  id="edit-purpose"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select purpose</option>
                  {PURPOSE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="edit-best-time" className={labelCls}>
                  Best Time to Call Back
                </label>
                <select
                  id="edit-best-time"
                  value={bestTimeToReach}
                  onChange={(e) => setBestTimeToReach(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Any / Not specified</option>
                  {BEST_TIME_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3 border-t border-[#EDF0F4] pt-4">
              <span className={labelCls}>Source of Inquiry</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {SOURCE_OPTIONS.map((opt) => {
                  const active = sources.includes(opt);
                  return (
                    <label
                      key={opt}
                      className={`flex min-h-[38px] cursor-pointer items-center justify-between rounded-lg border px-2.5 text-xs font-semibold ${
                        active
                          ? 'border-[#0E1E33] bg-[#0E1E33]/[0.06] text-[#0E1E33]'
                          : 'border-[#D4DAE4] text-[#273447]'
                      }`}
                    >
                      <span className="truncate">{opt}</span>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={active}
                        onChange={() => toggleMulti(sources, opt, setSources)}
                      />
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          active
                            ? 'border-[#0E1E33] bg-[#0E1E33] text-[#E0B46C]'
                            : 'border-[#BAC3D1] bg-white'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                      </span>
                    </label>
                  );
                })}
              </div>
              <div>
                <label htmlFor="edit-other-source" className={labelCls}>
                  Other Source Details
                </label>
                <input
                  id="edit-other-source"
                  type="text"
                  value={otherSource}
                  onChange={(e) => setOtherSource(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[#EDF0F4] pt-4 sm:grid-cols-3">
              <div>
                <label htmlFor="edit-cp-name" className={labelCls}>
                  CP Name
                </label>
                <input
                  id="edit-cp-name"
                  type="text"
                  value={cpName}
                  onChange={(e) => setCpName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="edit-cp-contact" className={labelCls}>
                  CP Contact
                </label>
                <input
                  id="edit-cp-contact"
                  type="tel"
                  value={cpContact}
                  onChange={(e) => setCpContact(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="edit-cp-firm" className={labelCls}>
                  CP Firm
                </label>
                <input
                  id="edit-cp-firm"
                  type="text"
                  value={cpFirm}
                  onChange={(e) => setCpFirm(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="border-t border-[#EDF0F4] pt-4">
              <label htmlFor="edit-notes" className={labelCls}>
                Follow-Up Notes
              </label>
              <textarea
                id="edit-notes"
                rows={3}
                value={followUpNotes}
                onChange={(e) => setFollowUpNotes(e.target.value)}
                className={`${inputCls} min-h-[82px] resize-y`}
              />
            </div>

            {/* Activity History */}
            {activity.length > 0 && (
              <div className="border-t border-[#EDF0F4] pt-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#273447]">
                  <History className="h-3.5 w-3.5 text-[#C99543]" aria-hidden="true" />
                  Activity History
                </p>
                <ul className="space-y-1.5 rounded-xl border border-[#E1E5EC] bg-[#F4F5F7] p-3 text-xs">
                  {activity.slice(0, 8).map((entry) => (
                    <li key={entry.id} className="flex items-start justify-between gap-2">
                      <span className="text-[#0E1726]">
                        {entry.action}
                        {entry.actor ? ` (${entry.actor})` : ''}
                      </span>
                      <span className="shrink-0 text-[11px] text-[#6B778C] tabular-nums">
                        {formatTimestamp(entry.timestamp)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E1E5EC] bg-[#F4F5F7] px-5 py-3.5 pb-safe sm:px-6">
            {onRequestDelete ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestDelete(lead);
                }}
                disabled={saving}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#B42318]/30 bg-[#FEF3F2] px-4 text-xs font-semibold text-[#B42318] transition-colors hover:bg-[#FEE4E2] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="min-h-[44px] rounded-xl border border-[#D4DAE4] bg-white px-5 text-xs font-semibold text-[#526071] hover:border-[#C99543] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0E1E33] px-6 text-xs font-semibold text-white hover:bg-[#091524] disabled:opacity-70 cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#E0B46C]" aria-hidden="true" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 text-[#E0B46C]" aria-hidden="true" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
