/**
 * Security Rule Verification Scenarios ("Dirty Dozen" Reference Suite)
 * Matches security_spec.md and firestore.rules invariants.
 */
export const dirtyDozenRuleCases = [
  { name: 'Admin spoof with email_verified: false', collection: 'bookings', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Public PII list on customers', collection: 'customers', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'Guest self-confirmed booking status', collection: 'bookings', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Guest forged verifiedDownPayment > 0', collection: 'bookings', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection on booking create', collection: 'bookings', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Orphan booking pointing to missing dressId', collection: 'bookings', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Orphan availabilityBlock without booking', collection: 'availabilityBlocks', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Backdated createdAt timestamp', collection: 'bookings', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized document ID (>128 chars)', collection: 'bookings', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin dress price tampering', collection: 'dresses', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin verified payment creation', collection: 'payments', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Privilege escalation in admins collection', collection: 'admins', op: 'create', expected: 'PERMISSION_DENIED' }
];
