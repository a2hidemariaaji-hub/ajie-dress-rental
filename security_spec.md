# Security Specification & Threat Model — AJIÉ Dress Rental

## 1. Data Invariants
1. **Admin-Only PII Isolation**: `customers`, `bookings`, and `payments` contain personal names, mobile numbers, emails, and payment references; `get`, `list`, `update`, and `delete` on these collections are strictly restricted to verified admins (`isAdmin()`).
2. **Public Availability Without PII**: `availabilityBlocks` exposes only `dressId`, `startDate`, `endDate`, `blockType`, `holdExpiresAt`, `bookingRef`, and generic labels (`"Reserved"`, `"Temporary Hold"`, `"Maintenance"`). Customer names, phone numbers, and emails are never stored in `availabilityBlocks`.
3. **Booking Integrity on Public Submission**: A public booking creation MUST set `status == 'Pending'`, `verifiedDownPayment == 0`, `balancePaid == 0`, `depositCollected == 0`, `depositRefunded == 0`, `paymentStatus in ['Unpaid', 'Down Payment Submitted']`, reference an existing `dressId`, and use server `request.time` for `createdAt` and `updatedAt`.
4. **Atomic Pending Hold Sync**: A public `pending_hold` write to `availabilityBlocks` MUST reference a valid `bookingId` verified via `existsAfter(...)` so orphan holds cannot be created without a booking.
5. **Email Spoofing Guard**: Admin verification requires both `request.auth != null` and `request.auth.token.email_verified == true`.
6. **Inventory & Settings Protection**: Only `isAdmin()` can create, update, or delete `dresses`, `siteSettings`, and `admins`.
7. **No Sensitive Payment Secrets**: Payment records store only public payment methods, reference numbers, amounts, and optional compressed receipt thumbnails—never PINs, OTPs, CVVs, or banking passwords.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Admin Spoof (Unverified Email)**: User signs in with `email == 'a2hide.mariaaji@gmail.com'` and `email_verified: false` attempting `get /bookings/b1` -> `PERMISSION_DENIED`.
2. **Public PII Scrape**: Unauthenticated or non-admin user runs `list /customers` or `list /bookings` or `list /payments` -> `PERMISSION_DENIED`.
3. **Self-Confirmed Booking Bypass**: Guest submits `POST /bookings/b2` with `status: 'Confirmed'` -> `PERMISSION_DENIED`.
4. **Fake Verified Payment Bypass**: Guest submits `POST /bookings/b3` with `verifiedDownPayment: 2500` or `paymentStatus: 'Down Payment Verified'` -> `PERMISSION_DENIED`.
5. **Ghost Field Injection**: Guest submits `POST /bookings/b4` with an extra shadow field `isApprovedByOwner: true` -> `PERMISSION_DENIED`.
6. **Orphan Booking Reference**: Guest submits `POST /bookings/b5` referencing non-existent `dressId: 'nonexistent-dress'` -> `PERMISSION_DENIED`.
7. **Orphan Calendar Block Attack**: Guest creates `/availabilityBlocks/blk1` with `blockType: 'confirmed_booking'` or without matching `existsAfter(/bookings/...)` -> `PERMISSION_DENIED`.
8. **Timestamp Backdating Attack**: Guest submits `POST /bookings/b6` with `createdAt` set to yesterday instead of `request.time` -> `PERMISSION_DENIED`.
9. **Resource Poisoning (1MB ID / String)**: Attacker attempts `POST /bookings/aaaa...` (>128 chars) or `customerNotes` > 600 chars -> `PERMISSION_DENIED`.
10. **Non-Admin Dress Price Tampering**: Non-admin attempts `update /dresses/d1` setting `rentalPrice: 1` -> `PERMISSION_DENIED`.
11. **Non-Admin Payment Ledger Tampering**: Non-admin attempts `POST /payments/p1` with `status: 'Verified'` -> `PERMISSION_DENIED`.
12. **Privilege Escalation on Admins**: Non-admin attempts `set /admins/attackerUid` with `role: 'owner'` -> `PERMISSION_DENIED`.

## 3. Verification Note
Security rules are linted with `@firebase/eslint-plugin-security-rules` and verified against `firestore.rules.test.ts` expectations before deployment via `DeployRules`.
