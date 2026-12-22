import React, { useState } from 'react';
import { Save, Plus, Trash2, Check, KeyRound, Link2, Users } from 'lucide-react';
import type { AppSettings } from '../types';

interface AdminSettingsProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => void;
}

const inputCls =
  'w-full min-h-[44px] rounded-xl border border-[#D4DAE4] bg-white px-3.5 py-2 text-sm text-[#0E1726] placeholder:text-[#8A96A8] focus:border-[#0E1E33] focus:outline-none focus:ring-2 focus:ring-[#C99543]/25';

const labelCls = 'mb-1.5 block text-xs font-semibold text-[#273447]';

export const AdminSettings: React.FC<AdminSettingsProps> = ({
  settings,
  onSaveSettings,
}) => {
  const [ownerWhatsapp, setOwnerWhatsapp] = useState(settings.ownerWhatsapp);
  const [brochureUrl, setBrochureUrl] = useState(settings.brochureUrl);
  const [floorPlanUrl, setFloorPlanUrl] = useState(settings.floorPlanUrl);
  const [locationPinUrl, setLocationPinUrl] = useState(settings.locationPinUrl);
  const [whatsappTemplate, setWhatsappTemplate] = useState(
    settings.whatsappTemplate
  );
  const [staffMembers, setStaffMembers] = useState<string[]>(
    settings.staffMembers
  );
  const [newStaff, setNewStaff] = useState('');
  const [savedFlash, setSavedFlash] = useState(false);

  // PIN change fields
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinFeedback, setPinFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...settings,
      ownerWhatsapp: ownerWhatsapp.trim(),
      brochureUrl: brochureUrl.trim(),
      floorPlanUrl: floorPlanUrl.trim(),
      locationPinUrl: locationPinUrl.trim(),
      whatsappTemplate: whatsappTemplate.trim(),
      staffMembers:
        staffMembers.length > 0 ? staffMembers : ['Sales Desk'],
    });
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 2000);
  };

  const handleAddStaff = () => {
    const trimmed = newStaff.trim();
    if (!trimmed) return;
    if (staffMembers.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setNewStaff('');
      return;
    }
    const next = [...staffMembers, trimmed];
    setStaffMembers(next);
    setNewStaff('');
  };

  const handleRemoveStaff = (name: string) => {
    if (staffMembers.length <= 1) return;
    setStaffMembers(staffMembers.filter((m) => m !== name));
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    setPinFeedback(null);
    if (currentPin.trim() !== settings.adminPin) {
      setPinFeedback({ type: 'error', text: 'Current PIN is incorrect.' });
      return;
    }
    if (!/^\d{4,8}$/.test(newPin.trim())) {
      setPinFeedback({
        type: 'error',
        text: 'New PIN must be 4 to 8 digits.',
      });
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setPinFeedback({ type: 'error', text: 'New PINs do not match.' });
      return;
    }
    onSaveSettings({
      ...settings,
      adminPin: newPin.trim(),
    });
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPinFeedback({
      type: 'success',
      text: 'Admin PIN updated successfully on this device.',
    });
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSaveGeneral} className="space-y-6">
        {/* Brochure & Quick Share Links */}
        <section className="rounded-2xl border border-[#E1E5EC] bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#EDF0F4] pb-3">
            <Link2 className="h-5 w-5 text-[#C99543]" aria-hidden="true" />
            <div>
              <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
                Project Sharing Assets
              </h3>
              <p className="text-xs text-[#526071]">
                Links used by one-tap Brochure, Floor Plan, and Location buttons on lead cards.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-brochure" className={labelCls}>
                PDF Brochure URL
              </label>
              <input
                id="set-brochure"
                type="url"
                value={brochureUrl}
                onChange={(e) => setBrochureUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="set-floorplan" className={labelCls}>
                Floor Plan Link
              </label>
              <input
                id="set-floorplan"
                type="url"
                value={floorPlanUrl}
                onChange={(e) => setFloorPlanUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="set-location" className={labelCls}>
                Google Maps Location Pin URL
              </label>
              <input
                id="set-location"
                type="url"
                value={locationPinUrl}
                onChange={(e) => setLocationPinUrl(e.target.value)}
                placeholder="https://maps.app.goo.gl/..."
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="set-owner-wa" className={labelCls}>
                Owner WhatsApp Number (for Reports)
              </label>
              <input
                id="set-owner-wa"
                type="tel"
                value={ownerWhatsapp}
                onChange={(e) => setOwnerWhatsapp(e.target.value)}
                placeholder="e.g. 98250 12345"
                className={`${inputCls} tabular-nums`}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="set-wa-template" className={labelCls}>
                Default WhatsApp Greeting Template
              </label>
              <textarea
                id="set-wa-template"
                rows={3}
                value={whatsappTemplate}
                onChange={(e) => setWhatsappTemplate(e.target.value)}
                className={`${inputCls} min-h-[86px] resize-y`}
              />
              <p className="mt-1 text-[11px] text-[#6B778C]">
                Available placeholders: <code>{'{name}'}</code>,{' '}
                <code>{'{project}'}</code>, <code>{'{interest}'}</code>
              </p>
            </div>
          </div>
        </section>

        {/* Staff Team Management */}
        <section className="rounded-2xl border border-[#E1E5EC] bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#EDF0F4] pb-3">
            <Users className="h-5 w-5 text-[#0E1E33]" aria-hidden="true" />
            <div>
              <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
                Marketing Team Staff
              </h3>
              <p className="text-xs text-[#526071]">
                Used in the &ldquo;Handled By&rdquo; selector and Staff Performance report.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={newStaff}
              onChange={(e) => setNewStaff(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddStaff();
                }
              }}
              placeholder="Add executive name (e.g. Rohan Mehta)"
              className={`${inputCls} flex-1`}
            />
            <button
              type="button"
              onClick={handleAddStaff}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#C99543]/70 bg-[#F8F1E4] px-5 text-xs font-semibold text-[#0E1E33] hover:bg-[#EFE2CB] cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Staff</span>
            </button>
          </div>

          <ul className="mt-4 divide-y divide-[#EDF0F4] rounded-xl border border-[#E1E5EC]">
            {staffMembers.map((name) => (
              <li
                key={name}
                className="flex items-center justify-between px-4 py-2.5 text-sm font-medium text-[#0E1726]"
              >
                <span>{name}</span>
                <button
                  type="button"
                  disabled={staffMembers.length <= 1}
                  onClick={() => handleRemoveStaff(name)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B778C] hover:bg-[#FEF3F2] hover:text-[#B42318] disabled:opacity-30 cursor-pointer"
                  aria-label={`Remove ${name}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0E1E33] px-7 text-xs font-semibold text-white hover:bg-[#091524] cursor-pointer"
          >
            {savedFlash ? (
              <>
                <Check className="h-4 w-4 text-[#E0B46C]" aria-hidden="true" />
                <span>Settings Saved</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4 text-[#E0B46C]" aria-hidden="true" />
                <span>Save Settings</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Change Admin PIN */}
      <form
        onSubmit={handleChangePin}
        className="rounded-2xl border border-[#E1E5EC] bg-white p-5 sm:p-6"
      >
        <div className="mb-4 flex items-center gap-2.5 border-b border-[#EDF0F4] pb-3">
          <KeyRound className="h-5 w-5 text-[#C99543]" aria-hidden="true" />
          <div>
            <h3 className="font-display text-2xl font-bold text-[#0E1E33]">
              Change Admin PIN
            </h3>
            <p className="text-xs text-[#526071]">
              Update the PIN required to unlock Admin Mode on this device.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="pin-current" className={labelCls}>
              Current PIN
            </label>
            <input
              id="pin-current"
              type="password"
              inputMode="numeric"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              placeholder="Current PIN"
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="pin-new" className={labelCls}>
              New PIN (4–8 digits)
            </label>
            <input
              id="pin-new"
              type="password"
              inputMode="numeric"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="New PIN"
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="pin-confirm" className={labelCls}>
              Confirm New PIN
            </label>
            <input
              id="pin-confirm"
              type="password"
              inputMode="numeric"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="Confirm PIN"
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>

        {pinFeedback && (
          <p
            className={`mt-3 text-xs font-semibold ${
              pinFeedback.type === 'success' ? 'text-[#0F6A4A]' : 'text-[#B42318]'
            }`}
            role="alert"
          >
            {pinFeedback.text}
          </p>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#C99543]/70 bg-[#F8F1E4] px-6 text-xs font-semibold text-[#0E1E33] hover:bg-[#EFE2CB] cursor-pointer"
          >
            Update PIN
          </button>
        </div>
      </form>
    </div>
  );
};
