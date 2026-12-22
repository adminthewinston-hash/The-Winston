# Security Specification — THE WINSTON by Anjaney

## 1. Data Invariants
1. Only a verified administrator (`request.auth.token.email == 'admin.thewinston@gmail.com' && request.auth.token.email_verified == true`, or listed in `/admins/{uid}`) may create, list, or delete staff accounts, read/write raw PINs (`/staffSecrets`), or edit portal settings.
2. Staff phone numbers and emails are isolated in `/staffDirectory/{loginId}` and readable only by Admins or the staff member whose Google UID matches `boundUid`.
3. Staff raw PINs live exclusively in `/staffSecrets/{loginId}`, accessible only to Admins.
4. A `/loginSessions/{sessionId}` document may only be created if the referenced `/staffAccounts/{loginId}` exists, is `active == true`, and has `boundUid == request.auth.uid`.
5. `loginSessions` list queries are strictly restricted to Admins OR rows where `resource.data.userUid == request.auth.uid`.
6. Once `isActive` becomes `false`, a non-admin cannot reactivate a closed login session (terminal state locking).
7. All timestamps (`createdAt`, `updatedAt`, `loggedInAt`, `loggedOutAt`, `addedAt`) must equal `request.time`.
8. Document IDs match strict regex patterns (`^[a-z0-9_-]+$` for `loginId`, `^[a-zA-Z0-9_-]+$` for UIDs/sessionIds) and bounded lengths.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read of `/staffAccounts/rohan01`** -> DENIED (`request.auth == null`).
2. **Unverified email spoofing `admin.thewinston@gmail.com`** (`email_verified: false`) -> DENIED.
3. **Non-admin `list` on `/staffAccounts`** -> DENIED (no blanket list).
4. **Non-admin `get` or `list` on `/staffSecrets/rohan01`** -> DENIED (admin-only PIN vault).
5. **Non-admin `get` on another user's `/staffDirectory/other01`** -> DENIED (PII isolation).
6. **Shadow field injection on `/loginSessions` create** (`{ ..., isAdmin: true }`) -> DENIED (`hasOnly` rejects extra keys).
7. **Forged `userUid` on `/loginSessions` create** (`userUid != request.auth.uid`) -> DENIED.
8. **Session creation for removed/inactive staff account** (`active == false` or missing) -> DENIED (`get()` parent gate).
9. **Client-spoofed `loggedInAt` timestamp** (past/future timestamp instead of `request.time`) -> DENIED.
10. **Reactivating a force-signed-out session** (`existing.isActive == false` -> `incoming.isActive == true` by non-admin) -> DENIED.
11. **Oversized ID poisoning** (`sessionId` > 80 chars or invalid characters) -> DENIED (`isValidId`).
12. **Non-admin updating `/portalPrivate/admin` (`adminPin`)** -> DENIED.
