import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AppSettings,
  StaffAccount,
  StaffLoginRecord,
  StaffRole,
} from '../types';
import {
  ADMIN_EMAIL,
  db,
  detectDeviceLabel,
  handleFirestoreError,
  OperationType,
  sha256Hex,
} from './firebase';

function tsToIso(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const fn = (value as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') {
      try {
        return fn.call(value).toISOString();
      } catch {
        return new Date().toISOString();
      }
    }
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function clamp(str: string, max: number): string {
  return (str || '').trim().slice(0, max);
}

export function sanitizeLoginId(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 40);
}

export function normalizePhone10Strict(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return '';
}

function normalizeEmail(raw?: string): string {
  return (raw || '').trim().toLowerCase().slice(0, 120);
}

async function openStaffLoginSession(
  user: User,
  loginId: string,
  accData: Record<string, unknown>
): Promise<{ account: StaffAccount; session: StaffLoginRecord }> {
  const boundUid = String(accData.boundUid || '');
  if (boundUid && boundUid !== user.uid) {
    throw new Error(
      'This account is already linked to another Google account. Ask Admin to unlink it.'
    );
  }

  if (!boundUid) {
    const claimBatch = writeBatch(db);
    claimBatch.update(doc(db, 'staffAccounts', loginId), {
      boundUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    claimBatch.update(doc(db, 'staffDirectory', loginId), {
      boundUid: user.uid,
      updatedAt: serverTimestamp(),
    });
    try {
      await claimBatch.commit();
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `staffAccounts/${loginId}`
      );
    }
  }

  let phone = '';
  try {
    const dirSnap = await getDoc(doc(db, 'staffDirectory', loginId));
    if (dirSnap.exists()) {
      phone = String((dirSnap.data() as { phone?: unknown }).phone || '');
    }
  } catch {
    phone = '';
  }

  // Close any prior active session owned by this Google UID for this loginId
  try {
    const priorQuery = query(
      collection(db, 'loginSessions'),
      where('userUid', '==', user.uid),
      where('isActive', '==', true),
      limit(20)
    );
    const priorSnap = await getDocs(priorQuery);
    if (!priorSnap.empty) {
      const closeBatch = writeBatch(db);
      priorSnap.forEach((d) => {
        if (String(d.data().loginId || '') === loginId) {
          closeBatch.update(doc(db, 'loginSessions', d.id), {
            isActive: false,
            loggedOutAt: serverTimestamp(),
          });
        }
      });
      await closeBatch.commit();
    }
  } catch {
    // Non-fatal cleanup
  }

  const sessionId = `s-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const deviceLabel = detectDeviceLabel();
  const name = clamp(String(accData.name || loginId), 80);
  const role: StaffRole = accData.role === 'Sales' ? 'Sales' : 'Marketing';
  const email = clamp(String(accData.email || user.email || ''), 120);

  try {
    await setDoc(doc(db, 'loginSessions', sessionId), {
      id: sessionId,
      accountId: loginId,
      loginId,
      name,
      phone: clamp(phone, 24),
      role,
      userUid: user.uid,
      deviceLabel,
      isActive: true,
      loggedInAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `loginSessions/${sessionId}`
    );
  }

  return {
    account: {
      id: loginId,
      loginId,
      name,
      phone,
      email,
      role,
      pin: '',
      boundUid: user.uid,
      active: true,
      createdAt: tsToIso(accData.createdAt),
    },
    session: {
      id: sessionId,
      accountId: loginId,
      loginId,
      name,
      phone,
      role,
      userUid: user.uid,
      deviceLabel,
      isActive: true,
      loggedInAt: new Date().toISOString(),
    },
  };
}

export async function isCloudAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if ((user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    // Non-admins receive permission denied or doc does not exist
    void path;
    return false;
  }
}

export function subscribeAdminTeamData(callbacks: {
  onAccounts: (accounts: StaffAccount[]) => void;
  onSessions: (sessions: StaffLoginRecord[]) => void;
  onError?: (err: Error) => void;
}): () => void {
  const accountsMap = new Map<string, Record<string, unknown>>();
  const directoryMap = new Map<string, Record<string, unknown>>();
  const secretsMap = new Map<string, string>();

  const emitAccounts = () => {
    const merged: StaffAccount[] = [];
    for (const [loginId, acc] of accountsMap.entries()) {
      const dir = directoryMap.get(loginId) || {};
      merged.push({
        id: loginId,
        loginId,
        name: String(acc.name || dir.name || loginId),
        role: (acc.role === 'Sales' ? 'Sales' : 'Marketing') as StaffRole,
        phone: String(dir.phone || ''),
        email: String(dir.email || acc.email || ''),
        pin: secretsMap.get(loginId) || '',
        boundUid: String(acc.boundUid || ''),
        active: acc.active !== false,
        createdAt: tsToIso(acc.createdAt),
      });
    }
    merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    callbacks.onAccounts(merged);
  };

  const reportError = (err: unknown, path: string) => {
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch (wrapped) {
      if (callbacks.onError && wrapped instanceof Error) {
        callbacks.onError(wrapped);
      }
    }
  };

  const unsubAccounts = onSnapshot(
    query(collection(db, 'staffAccounts'), limit(100)),
    (snap) => {
      accountsMap.clear();
      snap.forEach((d) => {
        accountsMap.set(d.id, d.data() as Record<string, unknown>);
      });
      emitAccounts();
    },
    (err) => reportError(err, 'staffAccounts')
  );

  const unsubDirectory = onSnapshot(
    query(collection(db, 'staffDirectory'), limit(100)),
    (snap) => {
      directoryMap.clear();
      snap.forEach((d) => {
        directoryMap.set(d.id, d.data() as Record<string, unknown>);
      });
      emitAccounts();
    },
    (err) => reportError(err, 'staffDirectory')
  );

  const unsubSecrets = onSnapshot(
    query(collection(db, 'staffSecrets'), limit(100)),
    (snap) => {
      secretsMap.clear();
      snap.forEach((d) => {
        const data = d.data() as { pin?: unknown };
        if (typeof data.pin === 'string') {
          secretsMap.set(d.id, data.pin);
        }
      });
      emitAccounts();
    },
    (err) => reportError(err, 'staffSecrets')
  );

  const unsubSessions = onSnapshot(
    query(
      collection(db, 'loginSessions'),
      orderBy('loggedInAt', 'desc'),
      limit(60)
    ),
    (snap) => {
      const list: StaffLoginRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        list.push({
          id: d.id,
          accountId: String(data.accountId || data.loginId || ''),
          loginId: String(data.loginId || ''),
          name: String(data.name || ''),
          phone: String(data.phone || ''),
          role: (data.role === 'Sales' ? 'Sales' : 'Marketing') as StaffRole,
          userUid: String(data.userUid || ''),
          deviceLabel: String(data.deviceLabel || 'Web'),
          isActive: data.isActive === true,
          loggedInAt: tsToIso(data.loggedInAt),
          loggedOutAt: data.loggedOutAt ? tsToIso(data.loggedOutAt) : undefined,
        });
      });
      callbacks.onSessions(list);
    },
    (err) => reportError(err, 'loginSessions')
  );

  return () => {
    unsubAccounts();
    unsubDirectory();
    unsubSecrets();
    unsubSessions();
  };
}

export async function createCloudStaffAccount(
  adminUid: string,
  input: {
    name: string;
    phone: string;
    email?: string;
    role: StaffRole;
    loginId: string;
    pin: string;
  }
): Promise<StaffAccount> {
  const loginId = sanitizeLoginId(input.loginId);
  if (loginId.length < 3) {
    throw new Error('Login ID must be at least 3 letters, numbers, _ or -.');
  }
  const pin = input.pin.replace(/\D/g, '').slice(0, 8);
  if (!/^\d{4,8}$/.test(pin)) {
    throw new Error('PIN must be 4 to 8 digits.');
  }
  const name = clamp(input.name, 80);
  const phone = clamp(input.phone, 24);
  const email = clamp(input.email || '', 120).toLowerCase();
  const pinHash = await sha256Hex(`${loginId}:${pin}`);

  const accountRef = doc(db, 'staffAccounts', loginId);
  const existing = await getDoc(accountRef);
  if (existing.exists()) {
    throw new Error(`Login ID "${loginId}" already exists.`);
  }

  const batch = writeBatch(db);
  batch.set(accountRef, {
    id: loginId,
    loginId,
    name,
    role: input.role,
    email,
    pinHash,
    boundUid: '',
    active: true,
    createdByUid: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'staffDirectory', loginId), {
    id: loginId,
    loginId,
    name,
    phone,
    role: input.role,
    email,
    boundUid: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'staffSecrets', loginId), {
    loginId,
    pin,
    updatedAt: serverTimestamp(),
  });

  const phone10 = normalizePhone10Strict(phone);
  if (phone10) {
    batch.set(doc(db, 'staffByPhone', phone10), {
      phone10,
      loginId,
      updatedAt: serverTimestamp(),
    });
  }

  if (email) {
    const emailHash = await sha256Hex(email);
    batch.set(doc(db, 'staffByEmail', emailHash), {
      emailHash,
      email,
      loginId,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `staffAccounts/${loginId}`);
  }

  return {
    id: loginId,
    loginId,
    name,
    phone,
    email,
    role: input.role,
    pin,
    boundUid: '',
    active: true,
    createdAt: new Date().toISOString(),
  };
}

export async function updateCloudStaffPhone(
  loginId: string,
  phone: string,
  sessions: StaffLoginRecord[],
  oldPhone?: string
): Promise<void> {
  const cleanId = sanitizeLoginId(loginId);
  const cleanPhone = clamp(phone, 24);
  const batch = writeBatch(db);

  batch.update(doc(db, 'staffDirectory', cleanId), {
    phone: cleanPhone,
    updatedAt: serverTimestamp(),
  });

  const oldPhone10 = normalizePhone10Strict(oldPhone || '');
  const newPhone10 = normalizePhone10Strict(cleanPhone);
  if (oldPhone10 && oldPhone10 !== newPhone10) {
    batch.delete(doc(db, 'staffByPhone', oldPhone10));
  }
  if (newPhone10) {
    batch.set(doc(db, 'staffByPhone', newPhone10), {
      phone10: newPhone10,
      loginId: cleanId,
      updatedAt: serverTimestamp(),
    });
  }

  for (const rec of sessions) {
    if (rec.loginId === cleanId && rec.isActive) {
      batch.update(doc(db, 'loginSessions', rec.id), {
        phone: cleanPhone,
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `staffDirectory/${cleanId}`
    );
  }
}

export async function updateCloudStaffEmail(
  loginId: string,
  email: string,
  oldEmail?: string
): Promise<void> {
  const cleanId = sanitizeLoginId(loginId);
  const cleanEmail = normalizeEmail(email);
  const prevEmail = normalizeEmail(oldEmail);
  const batch = writeBatch(db);

  batch.update(doc(db, 'staffAccounts', cleanId), {
    email: cleanEmail,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'staffDirectory', cleanId), {
    email: cleanEmail,
    updatedAt: serverTimestamp(),
  });

  if (prevEmail && prevEmail !== cleanEmail) {
    const oldHash = await sha256Hex(prevEmail);
    batch.delete(doc(db, 'staffByEmail', oldHash));
  }
  if (cleanEmail) {
    const newHash = await sha256Hex(cleanEmail);
    batch.set(doc(db, 'staffByEmail', newHash), {
      emailHash: newHash,
      email: cleanEmail,
      loginId: cleanId,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `staffAccounts/${cleanId}`
    );
  }
}

export async function unlinkCloudStaffDevice(
  loginId: string,
  sessions: StaffLoginRecord[]
): Promise<void> {
  const cleanId = sanitizeLoginId(loginId);
  const batch = writeBatch(db);

  batch.update(doc(db, 'staffAccounts', cleanId), {
    boundUid: '',
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'staffDirectory', cleanId), {
    boundUid: '',
    updatedAt: serverTimestamp(),
  });

  for (const rec of sessions) {
    if (rec.loginId === cleanId && rec.isActive) {
      batch.update(doc(db, 'loginSessions', rec.id), {
        isActive: false,
        loggedOutAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `staffAccounts/${cleanId}`
    );
  }
}

export async function removeCloudStaffAccount(
  loginId: string,
  sessions: StaffLoginRecord[],
  account?: StaffAccount
): Promise<void> {
  const cleanId = sanitizeLoginId(loginId);
  const batch = writeBatch(db);

  for (const rec of sessions) {
    if (rec.loginId === cleanId && rec.isActive) {
      batch.update(doc(db, 'loginSessions', rec.id), {
        isActive: false,
        loggedOutAt: serverTimestamp(),
      });
    }
  }

  batch.delete(doc(db, 'staffAccounts', cleanId));
  batch.delete(doc(db, 'staffDirectory', cleanId));
  batch.delete(doc(db, 'staffSecrets', cleanId));

  const phone10 = normalizePhone10Strict(account?.phone || '');
  if (phone10) {
    batch.delete(doc(db, 'staffByPhone', phone10));
  }
  const cleanEmail = normalizeEmail(account?.email);
  if (cleanEmail) {
    const emailHash = await sha256Hex(cleanEmail);
    batch.delete(doc(db, 'staffByEmail', emailHash));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `staffAccounts/${cleanId}`
    );
  }
}

export async function forceLogoutCloudStaff(
  loginId: string,
  sessions: StaffLoginRecord[]
): Promise<void> {
  const cleanId = sanitizeLoginId(loginId);
  const targets = sessions.filter((r) => r.loginId === cleanId && r.isActive);
  if (targets.length === 0) return;

  const batch = writeBatch(db);
  for (const rec of targets) {
    batch.update(doc(db, 'loginSessions', rec.id), {
      isActive: false,
      loggedOutAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'loginSessions');
  }
}

export async function clearEndedCloudLoginSessions(
  sessions: StaffLoginRecord[]
): Promise<void> {
  const ended = sessions.filter((r) => !r.isActive);
  if (ended.length === 0) return;

  const batch = writeBatch(db);
  for (const rec of ended.slice(0, 50)) {
    batch.delete(doc(db, 'loginSessions', rec.id));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'loginSessions');
  }
}

export async function staffLoginWithGoogleEmail(
  user: User
): Promise<{ account: StaffAccount; session: StaffLoginRecord } | null> {
  if (!user.emailVerified || !user.email) return null;
  const email = normalizeEmail(user.email);
  const emailHash = await sha256Hex(email);

  let loginId = '';
  try {
    const idxSnap = await getDoc(doc(db, 'staffByEmail', emailHash));
    if (!idxSnap.exists()) return null;
    loginId = sanitizeLoginId(String(idxSnap.data().loginId || ''));
  } catch {
    return null;
  }

  if (!loginId) return null;

  let accData: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(doc(db, 'staffAccounts', loginId));
    if (!snap.exists()) return null;
    accData = snap.data() as Record<string, unknown>;
  } catch {
    return null;
  }

  if (accData.active === false) {
    throw new Error('Your access has been deactivated by Admin.');
  }

  return openStaffLoginSession(user, loginId, accData);
}

export async function staffLoginWithPin(
  user: User,
  rawIdentifier: string,
  rawPin: string
): Promise<{ account: StaffAccount; session: StaffLoginRecord }> {
  if (!user.emailVerified) {
    throw new Error('Your Google account email must be verified to sign in.');
  }

  const trimmed = (rawIdentifier || '').trim();
  const pin = rawPin.replace(/\D/g, '').trim();
  if (!trimmed || !pin) {
    throw new Error('Enter your Mobile No. (or Login ID) and PIN.');
  }

  // If the identifier looks like a phone number (no letters, >=10 digits), resolve via staffByPhone
  let loginId = '';
  const hasLetters = /[a-zA-Z]/.test(trimmed);
  const phone10 = !hasLetters ? normalizePhone10Strict(trimmed) : '';

  if (phone10) {
    try {
      const idxSnap = await getDoc(doc(db, 'staffByPhone', phone10));
      if (!idxSnap.exists()) {
        throw new Error(
          'No team account found for this mobile number. Check the number or ask Admin.'
        );
      }
      loginId = sanitizeLoginId(String(idxSnap.data().loginId || ''));
    } catch (error) {
      if (error instanceof Error && error.message.includes('No team account')) {
        throw error;
      }
      throw new Error(
        'No team account found for this mobile number. Check the number or try your Login ID.'
      );
    }
  } else {
    loginId = sanitizeLoginId(trimmed);
  }

  if (!loginId) {
    throw new Error('Enter a valid 10-digit Mobile No. or Login ID.');
  }

  let accData: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(doc(db, 'staffAccounts', loginId));
    if (!snap.exists()) {
      throw new Error(
        'Invalid Mobile No. / Login ID or PIN. Contact Admin if your access was removed.'
      );
    }
    accData = snap.data() as Record<string, unknown>;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Invalid Mobile')) {
      throw error;
    }
    throw new Error(
      'Unable to access this account. Check your Mobile No./ID or ask Admin if it is linked to another Google account.'
    );
  }

  if (accData.active === false) {
    throw new Error('Your access has been deactivated by Admin.');
  }

  const expectedHash = await sha256Hex(`${loginId}:${pin}`);
  if (String(accData.pinHash || '') !== expectedHash) {
    throw new Error('Incorrect PIN. Please try again.');
  }

  return openStaffLoginSession(user, loginId, accData);
}

export async function staffLogoutSession(sessionId: string): Promise<void> {
  if (!sessionId) return;
  try {
    await updateDoc(doc(db, 'loginSessions', sessionId), {
      isActive: false,
      loggedOutAt: serverTimestamp(),
    });
  } catch {
    // Session may already be closed/deleted by Admin
  }
}

export function subscribeStaffSessionRevocation(
  loginId: string,
  sessionId: string,
  onRevoked: (reason: string) => void
): () => void {
  let triggered = false;
  const revoke = (reason: string) => {
    if (triggered) return;
    triggered = true;
    onRevoked(reason);
  };

  const unsubSession = onSnapshot(
    doc(db, 'loginSessions', sessionId),
    (snap) => {
      if (!snap.exists()) {
        revoke('Your session has ended.');
        return;
      }
      const data = snap.data() as { isActive?: boolean };
      if (data.isActive === false) {
        revoke('Admin signed out your session.');
      }
    },
    () => {
      revoke('Your session was revoked.');
    }
  );

  const unsubAccount = onSnapshot(
    doc(db, 'staffAccounts', loginId),
    (snap) => {
      if (!snap.exists()) {
        revoke('Your access was removed by Admin.');
        return;
      }
      const data = snap.data() as { active?: boolean; boundUid?: string };
      if (data.active === false) {
        revoke('Your account was deactivated by Admin.');
      }
    },
    () => {
      revoke('Your access was removed or unlinked by Admin.');
    }
  );

  return () => {
    unsubSession();
    unsubAccount();
  };
}

export async function loadCloudPortalSettings(
  isAdmin: boolean
): Promise<Partial<AppSettings>> {
  const patch: Partial<AppSettings> = {};
  try {
    const pubSnap = await getDoc(doc(db, 'portalPublic', 'config'));
    if (pubSnap.exists()) {
      const d = pubSnap.data() as Record<string, unknown>;
      if (typeof d.brochureUrl === 'string') patch.brochureUrl = d.brochureUrl;
      if (typeof d.floorPlanUrl === 'string') patch.floorPlanUrl = d.floorPlanUrl;
      if (typeof d.locationPinUrl === 'string')
        patch.locationPinUrl = d.locationPinUrl;
      if (typeof d.whatsappTemplate === 'string')
        patch.whatsappTemplate = d.whatsappTemplate;
    }
  } catch {
    // Public config may not be created yet
  }

  if (isAdmin) {
    try {
      const privSnap = await getDoc(doc(db, 'portalPrivate', 'admin'));
      if (privSnap.exists()) {
        const d = privSnap.data() as Record<string, unknown>;
        if (typeof d.adminPin === 'string' && /^\d{4,8}$/.test(d.adminPin)) {
          patch.adminPin = d.adminPin;
        }
        if (typeof d.ownerWhatsapp === 'string') {
          patch.ownerWhatsapp = d.ownerWhatsapp;
        }
      }
    } catch {
      // Private config may not be created yet
    }
  }

  return patch;
}

export async function saveCloudPortalSettings(
  adminUid: string,
  settings: AppSettings
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'portalPublic', 'config'), {
    brochureUrl: clamp(settings.brochureUrl, 500),
    floorPlanUrl: clamp(settings.floorPlanUrl, 500),
    locationPinUrl: clamp(settings.locationPinUrl, 500),
    whatsappTemplate: clamp(settings.whatsappTemplate, 1000),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'portalPrivate', 'admin'), {
    adminPin: /^\d{4,8}$/.test(settings.adminPin) ? settings.adminPin : '1234',
    ownerWhatsapp: clamp(settings.ownerWhatsapp, 24),
    updatedByUid: adminUid,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portalPublic/config');
  }
}

export function sanitizeLeadDocId(raw: string): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 64);
}

export function subscribeDeletedLeadIds(
  isAdmin: boolean,
  onChange: (ids: Set<string>) => void
): () => void {
  if (isAdmin) {
    return onSnapshot(
      query(collection(db, 'deletedLeads'), limit(500)),
      (snap) => {
        const next = new Set<string>();
        snap.forEach((d) => {
          const clean = sanitizeLeadDocId(d.id);
          if (clean) next.add(clean);
        });
        onChange(next);
      },
      (err) => {
        console.error('Failed to listen to deletedLeads:', err);
      }
    );
  }

  return onSnapshot(
    doc(db, 'portalDeleted', 'ids'),
    (snap) => {
      const next = new Set<string>();
      if (snap.exists()) {
        const data = snap.data() as { ids?: unknown };
        if (Array.isArray(data.ids)) {
          for (const item of data.ids) {
            const clean = sanitizeLeadDocId(String(item ?? ''));
            if (clean) next.add(clean);
          }
        }
      }
      onChange(next);
    },
    (err) => {
      console.error('Failed to listen to portalDeleted/ids:', err);
    }
  );
}

export async function markLeadDeletedInCloud(
  adminUid: string,
  rawLeadId: string,
  existingIds: Iterable<string>
): Promise<string> {
  const leadId = sanitizeLeadDocId(rawLeadId);
  if (!leadId) {
    throw new Error('Invalid inquiry ID.');
  }

  const mergedSet = new Set<string>();
  for (const item of existingIds) {
    const clean = sanitizeLeadDocId(item);
    if (clean) mergedSet.add(clean);
  }
  mergedSet.add(leadId);
  // Keep latest 500 IDs in the single-doc lookup list (deletedLeads holds all tombstones)
  const boundedList = Array.from(mergedSet).slice(-500);

  const batch = writeBatch(db);
  batch.set(doc(db, 'deletedLeads', leadId), {
    id: leadId,
    deletedByUid: adminUid,
    deletedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'portalDeleted', 'ids'), {
    ids: boundedList,
    updatedByUid: adminUid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `deletedLeads/${leadId}`);
  }
  return leadId;
}

export async function syncLocalDeletedIdsToCloud(
  adminUid: string,
  localIds: Iterable<string>,
  cloudIds: Set<string>
): Promise<void> {
  const missing: string[] = [];
  const merged = new Set<string>(cloudIds);
  for (const item of localIds) {
    const clean = sanitizeLeadDocId(item);
    if (clean && !merged.has(clean)) {
      missing.push(clean);
      merged.add(clean);
    }
  }
  if (missing.length === 0) return;

  const batch = writeBatch(db);
  for (const id of missing.slice(0, 100)) {
    batch.set(doc(db, 'deletedLeads', id), {
      id,
      deletedByUid: adminUid,
      deletedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'portalDeleted', 'ids'), {
    ids: Array.from(merged).slice(-500),
    updatedByUid: adminUid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    console.error('Failed to backfill local deleted IDs to cloud:', error);
  }
}

export async function markManyLeadsDeletedInCloud(
  adminUid: string,
  rawLeadIds: string[],
  existingIds: Iterable<string>
): Promise<string[]> {
  const mergedSet = new Set<string>();
  for (const item of existingIds) {
    const clean = sanitizeLeadDocId(item);
    if (clean) mergedSet.add(clean);
  }

  const targetIds: string[] = [];
  for (const raw of rawLeadIds) {
    const clean = sanitizeLeadDocId(raw);
    if (clean && !targetIds.includes(clean)) {
      targetIds.push(clean);
      mergedSet.add(clean);
    }
  }
  if (targetIds.length === 0) return [];

  const boundedList = Array.from(mergedSet).slice(-500);
  const chunkSize = 400;

  for (let i = 0; i < targetIds.length; i += chunkSize) {
    const chunk = targetIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.set(doc(db, 'deletedLeads', id), {
        id,
        deletedByUid: adminUid,
        deletedAt: serverTimestamp(),
      });
    }
    if (i + chunkSize >= targetIds.length) {
      batch.set(doc(db, 'portalDeleted', 'ids'), {
        ids: boundedList,
        updatedByUid: adminUid,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'deletedLeads');
    }
  }

  return targetIds;
}


