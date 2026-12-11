import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import {
  DEFAULT_SITE_SETTINGS,
  generateBookingRef,
  generateDocId,
  normalizeDressCategory,
  STARTER_DRESSES
} from '../data/defaults.ts';
import type {
  AdminUser,
  AvailabilityBlock,
  Booking,
  BookingStatus,
  Customer,
  Dress,
  FulfillmentMethod,
  PaymentRecord,
  PaymentStatus,
  SiteSettings
} from '../types/ajie.ts';

export function datesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA <= endB && endA >= startB;
}

export function isBlockCurrentlyActive(block: AvailabilityBlock, nowMs = Date.now()): boolean {
  if (block.blockType !== 'pending_hold') return true;
  if (!block.holdExpiresAt) return true;
  const expiresMs = new Date(block.holdExpiresAt).getTime();
  if (Number.isNaN(expiresMs)) return true;
  return expiresMs > nowMs;
}

export function findConflictingBlocks(
  blocks: AvailabilityBlock[],
  dressId: string,
  pickupDate: string,
  returnDate: string,
  ignoreBookingId?: string
): AvailabilityBlock[] {
  const nowMs = Date.now();
  return blocks.filter((b) => {
    if (b.dressId !== dressId) return false;
    if (ignoreBookingId && b.bookingId === ignoreBookingId) return false;
    if (!isBlockCurrentlyActive(b, nowMs)) return false;
    return datesOverlap(pickupDate, returnDate, b.startDate, b.endDate);
  });
}

// Public Reads
export async function fetchSiteSettings(): Promise<{ settings: SiteSettings; existsInDb: boolean }> {
  const path = 'siteSettings/public';
  try {
    const snap = await getDoc(doc(db, 'siteSettings', 'public'));
    if (!snap.exists()) {
      return { settings: DEFAULT_SITE_SETTINGS, existsInDb: false };
    }
    const data = snap.data() as SiteSettings;
    if (data.homeCopy?.heroEyebrow === 'Taytay, Rizal, Philippines · Vietnamese Dress Rental') {
      data.homeCopy = {
        ...data.homeCopy,
        heroEyebrow: DEFAULT_SITE_SETTINGS.homeCopy!.heroEyebrow
      };
    }
    if (data.instagramHandle === '@ajiedressrental') {
      data.instagramHandle = DEFAULT_SITE_SETTINGS.instagramHandle;
    }
    if (data.tiktokHandle === undefined || data.tiktokHandle === '@ajiedressrental') {
      data.tiktokHandle = DEFAULT_SITE_SETTINGS.tiktokHandle;
    }
    if (!data.rentalContractTerms) {
      data.rentalContractTerms = DEFAULT_SITE_SETTINGS.rentalContractTerms;
    }
    return { settings: data, existsInDb: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchDresses(): Promise<{ dresses: Dress[]; existsInDb: boolean }> {
  const path = 'dresses';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('code', 'asc'), limit(100)));
    if (snap.empty) {
      return { dresses: [], existsInDb: false };
    }
    const items = snap.docs.map((d) => {
      const raw = d.data() as Omit<Dress, 'id'>;
      return {
        id: d.id,
        ...raw,
        category: normalizeDressCategory(raw.category)
      };
    });
    return { dresses: items, existsInDb: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAvailabilityBlocks(): Promise<AvailabilityBlock[]> {
  const path = 'availabilityBlocks';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('startDate', 'asc'), limit(250)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AvailabilityBlock, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Customer Booking Submission
export interface CreateBookingPayload {
  dress: Dress;
  customerFullName: string;
  customerMobile: string;
  customerEmail: string;
  eventDate: string;
  pickupDate: string;
  returnDate: string;
  preferredPaymentMethod: string;
  submittedDownPayment: number;
  paymentReference: string;
  paymentProofUrl: string;
  customerNotes: string;
  bookingHoldHours: number;
  fulfillmentMethod: FulfillmentMethod;
  deliveryAddress?: string;
  deliveryNotes?: string;
  contractAccepted?: boolean;
  contractSignedName?: string;
}

export async function submitCustomerBooking(payload: CreateBookingPayload): Promise<{
  bookingId: string;
  bookingRef: string;
  blockId: string;
  holdExpiresAt: string;
  paymentStatus: PaymentStatus;
}> {
  const { dress } = payload;
  if (dress.status !== 'available') {
    throw new Error('This dress is not currently open for new bookings.');
  }
  if (payload.pickupDate > payload.eventDate || payload.eventDate > payload.returnDate) {
    throw new Error('Schedule must follow Pickup Date <= Event Date <= Return Date.');
  }
  const cleanDeliveryAddress = (payload.deliveryAddress || '').trim().slice(0, 300);
  const cleanDeliveryNotes = (payload.deliveryNotes || '').trim().slice(0, 250);
  if (payload.fulfillmentMethod === 'lalamove' && cleanDeliveryAddress.length < 5) {
    throw new Error('Please enter your complete delivery address for Lalamove delivery.');
  }

  // Re-check live availability right before creating reservation
  const blocksSnap = await getDocs(
    query(collection(db, 'availabilityBlocks'), where('dressId', '==', dress.id), limit(100))
  );
  const dressBlocks = blocksSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AvailabilityBlock, 'id'>)
  }));
  const conflicts = findConflictingBlocks(dressBlocks, dress.id, payload.pickupDate, payload.returnDate);
  if (conflicts.length > 0) {
    throw new Error(
      'Those dates overlap with an existing reservation or temporary hold. Please choose different dates.'
    );
  }

  const customerId = generateDocId('cust');
  const bookingId = generateDocId('bkg');
  const blockId = generateDocId('blk');
  const bookingRef = generateBookingRef();
  const holdHours = Math.max(1, Math.min(168, payload.bookingHoldHours || 24));
  const holdExpiresAt = new Date(Date.now() + holdHours * 60 * 60 * 1000).toISOString();

  const cleanRef = payload.paymentReference.trim();
  const hasSubmittedProof = cleanRef.length > 0 || payload.paymentProofUrl.length > 0;
  const paymentStatus: PaymentStatus = hasSubmittedProof ? 'Down Payment Submitted' : 'Unpaid';

  const batch = writeBatch(db);

  batch.set(doc(db, 'customers', customerId), {
    fullName: payload.customerFullName.trim().slice(0, 120),
    mobileNumber: payload.customerMobile.trim().slice(0, 30),
    email: payload.customerEmail.trim().slice(0, 150),
    notes: payload.customerNotes.trim().slice(0, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  batch.set(doc(db, 'bookings', bookingId), {
    bookingRef,
    dressId: dress.id,
    dressCode: dress.code,
    dressName: dress.name,
    customerId,
    customerName: payload.customerFullName.trim().slice(0, 120),
    customerMobile: payload.customerMobile.trim().slice(0, 30),
    customerEmail: payload.customerEmail.trim().slice(0, 150),
    eventDate: payload.eventDate,
    pickupDate: payload.pickupDate,
    returnDate: payload.returnDate,
    rentalPrice: Number(dress.rentalPrice),
    requiredDownPayment: Number(dress.downPayment),
    securityDeposit: Number(dress.securityDeposit),
    verifiedDownPayment: 0,
    balancePaid: 0,
    remainingBalance: Number(dress.rentalPrice),
    depositCollected: 0,
    depositRefunded: 0,
    status: 'Pending' as BookingStatus,
    paymentStatus,
    preferredPaymentMethod: payload.preferredPaymentMethod.trim().slice(0, 80),
    submittedDownPayment: Math.max(0, Number(payload.submittedDownPayment || 0)),
    paymentReference: cleanRef.slice(0, 120),
    paymentProofUrl: payload.paymentProofUrl || '',
    customerNotes: payload.customerNotes.trim().slice(0, 600),
    adminNotes: '',
    cancellationReason: '',
    holdExpiresAt,
    fulfillmentMethod: payload.fulfillmentMethod,
    deliveryAddress: payload.fulfillmentMethod === 'lalamove' ? cleanDeliveryAddress : '',
    deliveryNotes: payload.fulfillmentMethod === 'lalamove' ? cleanDeliveryNotes : '',
    contractAccepted: Boolean(payload.contractAccepted),
    contractSignedName: (payload.contractSignedName || payload.customerFullName).trim().slice(0, 120),
    contractSignedAt: payload.contractAccepted ? new Date().toISOString() : '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  batch.set(doc(db, 'availabilityBlocks', blockId), {
    dressId: dress.id,
    dressCode: dress.code,
    dressName: dress.name,
    bookingId,
    bookingRef,
    startDate: payload.pickupDate,
    endDate: payload.returnDate,
    eventDate: payload.eventDate,
    blockType: 'pending_hold',
    holdExpiresAt,
    reason: 'Temporary Hold',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  if (hasSubmittedProof || payload.submittedDownPayment > 0) {
    const paymentId = generateDocId('pay');
    batch.set(doc(db, 'payments', paymentId), {
      bookingId,
      bookingRef,
      customerId,
      customerName: payload.customerFullName.trim().slice(0, 120),
      dressId: dress.id,
      dressName: dress.name,
      paymentType: 'down_payment',
      method: payload.preferredPaymentMethod.trim().slice(0, 80),
      amount: Math.max(0, Number(payload.submittedDownPayment || dress.downPayment)),
      referenceNumber: cleanRef.slice(0, 120),
      proofImageUrl: payload.paymentProofUrl || '',
      status: 'Submitted',
      notes: 'Customer down payment submission',
      verifiedBy: '',
      verifiedAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  try {
    await batch.commit();
    return { bookingId, bookingRef, blockId, holdExpiresAt, paymentStatus };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bookings');
  }
}

// Admin Operations
export async function checkIsAdminUser(uid: string, email: string | null): Promise<boolean> {
  if (!uid) return false;
  if (email === 'a2hide.mariaaji@gmail.com') return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureAdminRecord(uid: string, email: string, displayName: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    const ref = doc(db, 'admins', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        email,
        displayName: displayName || email.split('@')[0] || 'AJIÉ Admin',
        role: email === 'a2hide.mariaaji@gmail.com' ? 'owner' : 'manager',
        createdAt: serverTimestamp()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedBoutiqueStarterData(): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'siteSettings', 'public'), {
    ...DEFAULT_SITE_SETTINGS,
    updatedAt: serverTimestamp()
  });
  for (const dress of STARTER_DRESSES) {
    const { id, ...rest } = dress;
    batch.set(doc(db, 'dresses', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'dresses');
  }
}

export async function fetchAdminDashboardData(): Promise<{
  bookings: Booking[];
  customers: Customer[];
  payments: PaymentRecord[];
  admins: AdminUser[];
}> {
  try {
    const [bSnap, cSnap, pSnap, aSnap] = await Promise.all([
      getDocs(query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(200))),
      getDocs(query(collection(db, 'customers'), orderBy('createdAt', 'desc'), limit(200))),
      getDocs(query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(250))),
      getDocs(query(collection(db, 'admins'), limit(30)))
    ]);

    return {
      bookings: bSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) })),
      customers: cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) })),
      payments: pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) })),
      admins: aSnap.docs.map((d) => d.data() as AdminUser)
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function saveDress(dress: Omit<Dress, 'id'>, existingId?: string): Promise<string> {
  const dressId = existingId || generateDocId('dress');
  const path = `dresses/${dressId}`;
  const docRef = doc(db, 'dresses', dressId);
  try {
    let docExists = false;
    if (existingId) {
      const snap = await getDoc(docRef);
      docExists = snap.exists();
    }
    if (existingId && docExists) {
      await updateDoc(docRef, {
        ...dress,
        updatedAt: serverTimestamp()
      });
    } else {
      await setDoc(docRef, {
        ...dress,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    return dressId;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteDressRecord(dressId: string): Promise<void> {
  const path = `dresses/${dressId}`;
  try {
    await deleteDoc(doc(db, 'dresses', dressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const path = 'siteSettings/public';
  try {
    await setDoc(doc(db, 'siteSettings', 'public'), {
      ...settings,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function verifyDownPaymentAndOptionallyConfirm(params: {
  booking: Booking;
  verifiedAmount: number;
  adminEmail: string;
  confirmReservation: boolean;
  adminNotes?: string;
  allBlocks: AvailabilityBlock[];
  matchingPaymentId?: string;
}): Promise<void> {
  const { booking, verifiedAmount, adminEmail, confirmReservation, adminNotes, allBlocks, matchingPaymentId } = params;

  if (confirmReservation) {
    const conflicts = findConflictingBlocks(
      allBlocks.filter((b) => b.blockType !== 'pending_hold' || b.bookingId === booking.id),
      booking.dressId,
      booking.pickupDate,
      booking.returnDate,
      booking.id
    );
    if (conflicts.length > 0) {
      throw new Error('Cannot confirm: another confirmed reservation or manual block overlaps these dates.');
    }
  }

  const remainingBalance = Math.max(0, booking.rentalPrice - verifiedAmount - booking.balancePaid);
  const nextStatus: BookingStatus = confirmReservation ? 'Confirmed' : booking.status;
  const nextPaymentStatus: PaymentStatus =
    remainingBalance === 0
      ? booking.depositCollected > 0
        ? 'Deposit Collected'
        : 'Balance Paid'
      : 'Down Payment Verified';

  const batch = writeBatch(db);
  batch.update(doc(db, 'bookings', booking.id), {
    verifiedDownPayment: verifiedAmount,
    remainingBalance,
    status: nextStatus,
    paymentStatus: nextPaymentStatus,
    adminNotes: adminNotes !== undefined ? adminNotes : booking.adminNotes,
    updatedAt: serverTimestamp()
  });

  if (matchingPaymentId) {
    batch.update(doc(db, 'payments', matchingPaymentId), {
      amount: verifiedAmount,
      status: 'Verified',
      verifiedBy: adminEmail,
      verifiedAt: new Date().toISOString(),
      updatedAt: serverTimestamp()
    });
  } else {
    const newPayId = generateDocId('pay');
    batch.set(doc(db, 'payments', newPayId), {
      bookingId: booking.id,
      bookingRef: booking.bookingRef,
      customerId: booking.customerId,
      customerName: booking.customerName,
      dressId: booking.dressId,
      dressName: booking.dressName,
      paymentType: 'down_payment',
      method: booking.preferredPaymentMethod,
      amount: verifiedAmount,
      referenceNumber: booking.paymentReference || 'Verified by Atelier',
      proofImageUrl: booking.paymentProofUrl || '',
      status: 'Verified',
      notes: 'Verified by AJIÉ Admin',
      verifiedBy: adminEmail,
      verifiedAt: new Date().toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  const linkedBlock = allBlocks.find((b) => b.bookingId === booking.id);
  if (confirmReservation) {
    if (linkedBlock) {
      batch.update(doc(db, 'availabilityBlocks', linkedBlock.id), {
        blockType: 'confirmed_booking',
        holdExpiresAt: '',
        reason: 'Reserved',
        updatedAt: serverTimestamp()
      });
    } else {
      const blkId = generateDocId('blk');
      batch.set(doc(db, 'availabilityBlocks', blkId), {
        dressId: booking.dressId,
        dressCode: booking.dressCode,
        dressName: booking.dressName,
        bookingId: booking.id,
        bookingRef: booking.bookingRef,
        startDate: booking.pickupDate,
        endDate: booking.returnDate,
        eventDate: booking.eventDate,
        blockType: 'confirmed_booking',
        holdExpiresAt: '',
        reason: 'Reserved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function confirmBookingReservation(
  booking: Booking,
  allBlocks: AvailabilityBlock[]
): Promise<void> {
  if (booking.verifiedDownPayment <= 0) {
    throw new Error('Down payment must be verified before confirming this booking.');
  }
  const conflicts = findConflictingBlocks(
    allBlocks.filter((b) => b.blockType !== 'pending_hold' || b.bookingId === booking.id),
    booking.dressId,
    booking.pickupDate,
    booking.returnDate,
    booking.id
  );
  if (conflicts.length > 0) {
    throw new Error('Cannot confirm: another confirmed reservation or block overlaps these dates.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'bookings', booking.id), {
    status: 'Confirmed',
    updatedAt: serverTimestamp()
  });

  const linkedBlock = allBlocks.find((b) => b.bookingId === booking.id);
  if (linkedBlock) {
    batch.update(doc(db, 'availabilityBlocks', linkedBlock.id), {
      blockType: 'confirmed_booking',
      holdExpiresAt: '',
      reason: 'Reserved',
      updatedAt: serverTimestamp()
    });
  } else {
    batch.set(doc(db, 'availabilityBlocks', generateDocId('blk')), {
      dressId: booking.dressId,
      dressCode: booking.dressCode,
      dressName: booking.dressName,
      bookingId: booking.id,
      bookingRef: booking.bookingRef,
      startDate: booking.pickupDate,
      endDate: booking.returnDate,
      eventDate: booking.eventDate,
      blockType: 'confirmed_booking',
      holdExpiresAt: '',
      reason: 'Reserved',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function recordPickupSettlement(params: {
  booking: Booking;
  balanceAmount: number;
  depositAmount: number;
  method: string;
  referenceNumber: string;
  adminEmail: string;
  markPickedUp: boolean;
}): Promise<void> {
  const { booking, balanceAmount, depositAmount, method, referenceNumber, adminEmail, markPickedUp } = params;
  const newBalancePaid = booking.balancePaid + balanceAmount;
  const newRemaining = Math.max(0, booking.rentalPrice - booking.verifiedDownPayment - newBalancePaid);
  const newDepositCollected = booking.depositCollected + depositAmount;

  let nextPaymentStatus: PaymentStatus = booking.paymentStatus;
  if (newDepositCollected > 0) {
    nextPaymentStatus = 'Deposit Collected';
  } else if (newRemaining === 0 && booking.verifiedDownPayment + newBalancePaid > 0) {
    nextPaymentStatus = 'Balance Paid';
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'bookings', booking.id), {
    balancePaid: newBalancePaid,
    remainingBalance: newRemaining,
    depositCollected: newDepositCollected,
    paymentStatus: nextPaymentStatus,
    status: markPickedUp ? 'Picked Up' : booking.status,
    updatedAt: serverTimestamp()
  });

  if (balanceAmount > 0) {
    batch.set(doc(db, 'payments', generateDocId('pay')), {
      bookingId: booking.id,
      bookingRef: booking.bookingRef,
      customerId: booking.customerId,
      customerName: booking.customerName,
      dressId: booking.dressId,
      dressName: booking.dressName,
      paymentType: 'rental_balance',
      method,
      amount: balanceAmount,
      referenceNumber: referenceNumber || 'Pickup Settlement',
      proofImageUrl: '',
      status: 'Verified',
      notes: 'Remaining rental balance collected on pickup',
      verifiedBy: adminEmail,
      verifiedAt: new Date().toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  if (depositAmount > 0) {
    batch.set(doc(db, 'payments', generateDocId('pay')), {
      bookingId: booking.id,
      bookingRef: booking.bookingRef,
      customerId: booking.customerId,
      customerName: booking.customerName,
      dressId: booking.dressId,
      dressName: booking.dressName,
      paymentType: 'security_deposit',
      method,
      amount: depositAmount,
      referenceNumber: referenceNumber || 'Security Deposit Held',
      proofImageUrl: '',
      status: 'Verified',
      notes: 'Security deposit collected on pickup (held separately from rental income)',
      verifiedBy: adminEmail,
      verifiedAt: new Date().toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function recordReturnAndDepositRefund(params: {
  booking: Booking;
  refundAmount: number;
  method: string;
  referenceNumber: string;
  notes: string;
  adminEmail: string;
  allBlocks?: AvailabilityBlock[];
}): Promise<void> {
  const { booking, refundAmount, method, referenceNumber, notes, adminEmail, allBlocks } = params;
  const totalRefunded = booking.depositRefunded + refundAmount;

  let linkedBlocks: AvailabilityBlock[] = [];
  if (allBlocks) {
    linkedBlocks = allBlocks.filter((b) => b.bookingId === booking.id);
  } else {
    const blkSnap = await getDocs(
      query(collection(db, 'availabilityBlocks'), where('bookingId', '==', booking.id), limit(20))
    );
    linkedBlocks = blkSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AvailabilityBlock, 'id'>)
    }));
  }

  const batch = writeBatch(db);

  batch.update(doc(db, 'bookings', booking.id), {
    status: 'Returned',
    depositRefunded: totalRefunded,
    paymentStatus: refundAmount > 0 ? 'Refunded' : booking.paymentStatus,
    adminNotes: notes || booking.adminNotes,
    updatedAt: serverTimestamp()
  });

  for (const blk of linkedBlocks) {
    batch.delete(doc(db, 'availabilityBlocks', blk.id));
  }

  if (refundAmount > 0) {
    batch.set(doc(db, 'payments', generateDocId('pay')), {
      bookingId: booking.id,
      bookingRef: booking.bookingRef,
      customerId: booking.customerId,
      customerName: booking.customerName,
      dressId: booking.dressId,
      dressName: booking.dressName,
      paymentType: 'deposit_refund',
      method,
      amount: refundAmount,
      referenceNumber: referenceNumber || 'Deposit Refund',
      proofImageUrl: '',
      status: 'Refunded',
      notes: notes || 'Security deposit refunded upon dress return inspection',
      verifiedBy: adminEmail,
      verifiedAt: new Date().toISOString(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function releaseAvailabilityBlocks(blockIds: string[]): Promise<void> {
  if (blockIds.length === 0) return;
  const batch = writeBatch(db);
  for (const id of blockIds) {
    batch.delete(doc(db, 'availabilityBlocks', id));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'availabilityBlocks');
  }
}

export async function cancelOrRejectBooking(params: {
  booking: Booking;
  nextStatus: 'Cancelled' | 'Rejected';
  reason: string;
  allBlocks: AvailabilityBlock[];
}): Promise<void> {
  const { booking, nextStatus, reason, allBlocks } = params;
  const batch = writeBatch(db);

  batch.update(doc(db, 'bookings', booking.id), {
    status: nextStatus,
    cancellationReason: reason.trim().slice(0, 400),
    updatedAt: serverTimestamp()
  });

  const linkedBlocks = allBlocks.filter((b) => b.bookingId === booking.id);
  for (const blk of linkedBlocks) {
    batch.delete(doc(db, 'availabilityBlocks', blk.id));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function createManualAvailabilityBlock(params: {
  dress: Dress;
  startDate: string;
  endDate: string;
  blockType: 'maintenance' | 'personal_use';
  reason: string;
}): Promise<void> {
  const blockId = generateDocId('blk');
  const path = `availabilityBlocks/${blockId}`;
  try {
    await setDoc(doc(db, 'availabilityBlocks', blockId), {
      dressId: params.dress.id,
      dressCode: params.dress.code,
      dressName: params.dress.name,
      bookingId: '',
      bookingRef: '',
      startDate: params.startDate,
      endDate: params.endDate,
      eventDate: '',
      blockType: params.blockType,
      holdExpiresAt: '',
      reason: params.reason.trim().slice(0, 120) || (params.blockType === 'maintenance' ? 'Maintenance' : 'Atelier Use'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAvailabilityBlock(blockId: string): Promise<void> {
  const path = `availabilityBlocks/${blockId}`;
  try {
    await deleteDoc(doc(db, 'availabilityBlocks', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function rejectSubmittedPayment(paymentId: string, adminEmail: string, notes: string): Promise<void> {
  const path = `payments/${paymentId}`;
  try {
    await updateDoc(doc(db, 'payments', paymentId), {
      status: 'Rejected',
      notes: notes.trim().slice(0, 400) || 'Payment reference could not be verified',
      verifiedBy: adminEmail,
      verifiedAt: new Date().toISOString(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
