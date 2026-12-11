import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Lock,
  Mail,
  Store,
  Truck,
  Upload
} from 'lucide-react';
import { formatDisplayDate, formatPHP, todayISO } from '../data/defaults.ts';
import { triggerBookingEmail } from '../services/emailService.ts';
import { findConflictingBlocks, submitCustomerBooking } from '../services/firestoreService.ts';
import type {
  AvailabilityBlock,
  Booking,
  Dress,
  FulfillmentMethod,
  PaymentStatus,
  SiteSettings
} from '../types/ajie.ts';
import { compressImageFile } from '../utils/imageUpload.ts';
import { DressImage } from './DressImage.tsx';
import { type DocumentKind, RentalDocumentModal } from './RentalDocumentModal.tsx';

interface BookingPageProps {
  dresses: Dress[];
  dressesExistInDb: boolean;
  blocks: AvailabilityBlock[];
  settings: SiteSettings;
  initialDressId?: string;
  initialEventDate?: string;
  onBookingCreated: () => Promise<void>;
  onNavigateCalendar: (dressId?: string) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

interface BookingReceipt {
  bookingRef: string;
  dressId: string;
  dressName: string;
  dressCode: string;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
  eventDate: string;
  pickupDate: string;
  returnDate: string;
  fulfillmentMethod: FulfillmentMethod;
  deliveryAddress: string;
  deliveryNotes: string;
  rentalPrice: number;
  requiredDownPayment: number;
  submittedDownPayment: number;
  securityDeposit: number;
  preferredPaymentMethod: string;
  paymentReference: string;
  paymentStatus: PaymentStatus;
  holdExpiresAt: string;
  contractSignedName: string;
  contractSignedAt: string;
  emailSent: boolean;
  emailNotice?: string;
}

function shiftDate(iso: string, deltaDays: number): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function BookingPage({
  dresses,
  dressesExistInDb,
  blocks,
  settings,
  initialDressId,
  initialEventDate,
  onBookingCreated,
  onNavigateCalendar,
  onNotify
}: BookingPageProps) {
  const bookableDresses = useMemo(
    () => dresses.filter((d) => d.status === 'available'),
    [dresses]
  );

  const [dressId, setDressId] = useState<string>(
    initialDressId && bookableDresses.some((d) => d.id === initialDressId)
      ? initialDressId
      : bookableDresses[0]?.id || ''
  );

  const selectedDress = bookableDresses.find((d) => d.id === dressId) || bookableDresses[0] || null;

  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [eventDate, setEventDate] = useState(initialEventDate || '');
  const [pickupDate, setPickupDate] = useState(initialEventDate ? shiftDate(initialEventDate, -1) : '');
  const [returnDate, setReturnDate] = useState(initialEventDate ? shiftDate(initialEventDate, 1) : '');
  const [fulfillmentMethod, setFulfillmentMethod] = useState<FulfillmentMethod>('pickup');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(
    settings.paymentMethods[0]?.label || 'GCash'
  );
  const [downPaymentAmount, setDownPaymentAmount] = useState<number>(
    selectedDress?.downPayment || 0
  );
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentProofUrl, setPaymentProofUrl] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [agreedToContract, setAgreedToContract] = useState(false);
  const [docViewer, setDocViewer] = useState<{
    booking: Booking;
    tab: DocumentKind;
    tabs: DocumentKind[];
  } | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);

  useEffect(() => {
    if (selectedDress) {
      setDownPaymentAmount(selectedDress.downPayment);
    }
  }, [selectedDress?.id]);

  useEffect(() => {
    if (initialEventDate) {
      setEventDate(initialEventDate);
      setPickupDate(shiftDate(initialEventDate, -1));
      setReturnDate(shiftDate(initialEventDate, 1));
    }
  }, [initialEventDate]);

  const todayStr = todayISO();

  const dateValidation = useMemo(() => {
    if (!selectedDress || !pickupDate || !eventDate || !returnDate) {
      return { valid: false, message: '' };
    }
    if (pickupDate < todayStr) {
      return { valid: false, message: 'Pickup date cannot be in the past.' };
    }
    if (pickupDate > eventDate) {
      return { valid: false, message: 'Pickup date must be on or before your event date.' };
    }
    if (eventDate > returnDate) {
      return { valid: false, message: 'Return date must be on or after your event date.' };
    }
    const conflicts = findConflictingBlocks(blocks, selectedDress.id, pickupDate, returnDate);
    if (conflicts.length > 0) {
      const first = conflicts[0];
      return {
        valid: false,
        message: `Unavailable: ${selectedDress.code} already has a ${
          first.blockType === 'pending_hold'
            ? 'temporary pending hold'
            : first.blockType === 'confirmed_booking'
            ? 'confirmed reservation'
            : 'maintenance/atelier block'
        } from ${formatDisplayDate(first.startDate)} to ${formatDisplayDate(first.endDate)}.`
      };
    }
    return { valid: true, message: '' };
  }, [selectedDress, pickupDate, eventDate, returnDate, todayStr, blocks]);

  const selectedMethodConfig = settings.paymentMethods.find((m) => m.label === paymentMethod);

  // Business rule: verified down payment is 0 until AJIÉ verifies, so balance due stays full until verified.
  const projectedBalanceAfterVerification = selectedDress
    ? Math.max(0, selectedDress.rentalPrice - Number(downPaymentAmount || 0))
    : 0;

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const compressed = await compressImageFile(file, 900, 150000);
      setPaymentProofUrl(compressed);
      onNotify('success', 'Proof of payment image attached.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to attach proof image.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!dressesExistInDb) {
      setFormError(
        'The boutique catalog must be initialized by an administrator in the Admin Dashboard before online bookings can be recorded.'
      );
      return;
    }
    if (!selectedDress) {
      setFormError('Please select an available dress.');
      return;
    }
    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (mobileNumber.trim().length < 7) {
      setFormError('Please enter a valid mobile number so AJIÉ can contact you.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid email address so we can send your booking details and confirmation.');
      return;
    }
    if (!pickupDate || !eventDate || !returnDate) {
      setFormError('Please select your event, pickup, and return dates.');
      return;
    }
    if (!dateValidation.valid) {
      setFormError(dateValidation.message || 'Please check your selected dates.');
      return;
    }
    if (fulfillmentMethod === 'lalamove' && deliveryAddress.trim().length < 5) {
      setFormError('Please enter your complete delivery address for Lalamove delivery.');
      return;
    }
    if (!agreedToContract) {
      setFormError('Please read and agree to the AJIÉ Dress Rental Contract & Terms before submitting.');
      return;
    }

    setSubmitting(true);
    const signedAt = new Date().toISOString();
    try {
      const result = await submitCustomerBooking({
        dress: selectedDress,
        customerFullName: fullName,
        customerMobile: mobileNumber,
        customerEmail: email,
        eventDate,
        pickupDate,
        returnDate,
        fulfillmentMethod,
        deliveryAddress,
        deliveryNotes,
        preferredPaymentMethod: paymentMethod,
        submittedDownPayment: Number(downPaymentAmount || 0),
        paymentReference,
        paymentProofUrl,
        customerNotes,
        bookingHoldHours: settings.bookingHoldHours,
        contractAccepted: true,
        contractSignedName: fullName.trim()
      });

      let emailSent = false;
      let emailNotice = '';
      try {
        const emailRes = await triggerBookingEmail({
          emailType: 'booking_received',
          bookingId: result.bookingId,
          bookingRef: result.bookingRef,
          blockId: result.blockId,
          customerName: fullName.trim(),
          customerMobile: mobileNumber.trim(),
          customerEmail: email.trim(),
          dressCode: selectedDress.code,
          dressName: selectedDress.name,
          pickupDate,
          eventDate,
          returnDate,
          fulfillmentMethod,
          deliveryAddress: fulfillmentMethod === 'lalamove' ? deliveryAddress.trim() : '',
          deliveryNotes: fulfillmentMethod === 'lalamove' ? deliveryNotes.trim() : '',
          rentalPrice: selectedDress.rentalPrice,
          requiredDownPayment: selectedDress.downPayment,
          verifiedDownPayment: 0,
          submittedDownPayment: Number(downPaymentAmount || 0),
          remainingBalance: selectedDress.rentalPrice,
          securityDeposit: selectedDress.securityDeposit,
          preferredPaymentMethod: paymentMethod,
          paymentReference: paymentReference.trim(),
          settings
        });
        emailSent = Boolean(emailRes.sent);
        if (!emailSent && emailRes.reason) {
          emailNotice = emailRes.reason;
        }
      } catch (emailErr) {
        emailNotice =
          emailErr instanceof Error ? emailErr.message : 'Email notification could not be sent yet.';
      }

      await onBookingCreated();
      setReceipt({
        bookingRef: result.bookingRef,
        dressId: selectedDress.id,
        dressName: selectedDress.name,
        dressCode: selectedDress.code,
        customerName: fullName.trim(),
        customerMobile: mobileNumber.trim(),
        customerEmail: email.trim(),
        eventDate,
        pickupDate,
        returnDate,
        fulfillmentMethod,
        deliveryAddress: fulfillmentMethod === 'lalamove' ? deliveryAddress.trim() : '',
        deliveryNotes: fulfillmentMethod === 'lalamove' ? deliveryNotes.trim() : '',
        rentalPrice: selectedDress.rentalPrice,
        requiredDownPayment: selectedDress.downPayment,
        submittedDownPayment: Number(downPaymentAmount || 0),
        securityDeposit: selectedDress.securityDeposit,
        preferredPaymentMethod: paymentMethod,
        paymentReference: paymentReference.trim(),
        paymentStatus: result.paymentStatus,
        holdExpiresAt: result.holdExpiresAt,
        contractSignedName: fullName.trim(),
        contractSignedAt: signedAt,
        emailSent,
        emailNotice
      });
      onNotify(
        'success',
        emailSent
          ? `Booking request ${result.bookingRef} submitted and email sent.`
          : `Booking request ${result.bookingRef} submitted.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not complete booking. Please try again.';
      setFormError(msg);
      onNotify('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const buildDraftBookingForContract = (): Booking => ({
    id: 'preview',
    bookingRef: 'DRAFT-PREVIEW',
    dressId: selectedDress?.id || 'dress',
    dressCode: selectedDress?.code || 'AJ-000',
    dressName: selectedDress?.name || 'Selected Dress',
    customerId: 'preview-customer',
    customerName: fullName.trim() || 'Client Name',
    customerMobile: mobileNumber.trim() || '—',
    customerEmail: email.trim(),
    eventDate: eventDate || todayStr,
    pickupDate: pickupDate || todayStr,
    returnDate: returnDate || todayStr,
    fulfillmentMethod,
    deliveryAddress: fulfillmentMethod === 'lalamove' ? deliveryAddress.trim() : '',
    deliveryNotes: fulfillmentMethod === 'lalamove' ? deliveryNotes.trim() : '',
    rentalPrice: selectedDress?.rentalPrice || 0,
    requiredDownPayment: selectedDress?.downPayment || 0,
    securityDeposit: selectedDress?.securityDeposit || 0,
    verifiedDownPayment: 0,
    balancePaid: 0,
    remainingBalance: selectedDress?.rentalPrice || 0,
    depositCollected: 0,
    depositRefunded: 0,
    status: 'Pending',
    paymentStatus: 'Unpaid',
    preferredPaymentMethod: paymentMethod,
    submittedDownPayment: Number(downPaymentAmount || 0),
    paymentReference: paymentReference.trim(),
    paymentProofUrl: '',
    customerNotes: customerNotes.trim(),
    adminNotes: '',
    cancellationReason: '',
    holdExpiresAt: '',
    contractAccepted: agreedToContract,
    contractSignedName: fullName.trim()
  });

  const buildReceiptBooking = (r: BookingReceipt): Booking => ({
    id: r.bookingRef,
    bookingRef: r.bookingRef,
    dressId: r.dressId,
    dressCode: r.dressCode,
    dressName: r.dressName,
    customerId: 'client',
    customerName: r.customerName,
    customerMobile: r.customerMobile,
    customerEmail: r.customerEmail,
    eventDate: r.eventDate,
    pickupDate: r.pickupDate,
    returnDate: r.returnDate,
    fulfillmentMethod: r.fulfillmentMethod,
    deliveryAddress: r.deliveryAddress,
    deliveryNotes: r.deliveryNotes,
    rentalPrice: r.rentalPrice,
    requiredDownPayment: r.requiredDownPayment,
    securityDeposit: r.securityDeposit,
    verifiedDownPayment: 0,
    balancePaid: 0,
    remainingBalance: r.rentalPrice,
    depositCollected: 0,
    depositRefunded: 0,
    status: 'Pending',
    paymentStatus: r.paymentStatus,
    preferredPaymentMethod: r.preferredPaymentMethod,
    submittedDownPayment: r.submittedDownPayment,
    paymentReference: r.paymentReference,
    paymentProofUrl: '',
    customerNotes: '',
    adminNotes: '',
    cancellationReason: '',
    holdExpiresAt: r.holdExpiresAt,
    contractAccepted: true,
    contractSignedName: r.contractSignedName,
    contractSignedAt: r.contractSignedAt
  });

  if (receipt) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-8 py-14">
        <div className="bg-white border border-[#5B0F1F]/15 p-8 sm:p-12">
          <div className="flex items-center gap-3 text-[#166534] mb-4">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-[0.16em]">
              Booking Request Received · Status: Pending Verification
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl text-[#5B0F1F] mb-3">
            Thank you, {receipt.customerName}
          </h1>
          <p className="text-sm text-[#5C4D50] leading-relaxed mb-6">
            Your reservation request has been recorded with a temporary{' '}
            {settings.bookingHoldHours}-hour date hold while AJIÉ verifies your details,
            availability, and down payment. Your booking becomes Confirmed only after verification.
          </p>

          {receipt.emailSent && receipt.customerEmail && (
            <div className="mb-6 bg-[#F8F5EF] border border-[#166534]/30 px-4 py-3 text-xs text-[#166534] flex items-center gap-2">
              <Mail className="w-4 h-4 shrink-0" />
              <span>
                A booking summary email with your pick-up/delivery and payment details has been sent
                to <strong>{receipt.customerEmail}</strong>.
              </span>
            </div>
          )}

          {!receipt.emailSent && receipt.emailNotice && (
            <div className="mb-6 bg-[#FEF3C7] border border-[#D97706]/35 px-4 py-3 text-xs text-[#92400E] flex items-center gap-2">
              <Mail className="w-4 h-4 shrink-0" />
              <span>
                Booking saved! Automatic email note: {receipt.emailNotice}
              </span>
            </div>
          )}

          <div className="bg-[#F8F5EF] border border-[#5B0F1F]/12 p-6 mb-8 space-y-3 text-sm">
            <div className="flex justify-between gap-4 border-b border-[#5B0F1F]/10 pb-3">
              <span className="text-[#5C4D50]">Booking Reference</span>
              <span className="font-semibold text-[#5B0F1F] tabular-nums">
                {receipt.bookingRef}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#5C4D50]">Dress</span>
              <span className="font-medium text-[#221719]">
                {receipt.dressCode} · {receipt.dressName}
              </span>
            </div>
            <div className="flex justify-between gap-4 tabular-nums">
              <span className="text-[#5C4D50]">Pickup / Event / Return</span>
              <span className="font-medium text-[#221719]">
                {formatDisplayDate(receipt.pickupDate)} / {formatDisplayDate(receipt.eventDate)} /{' '}
                {formatDisplayDate(receipt.returnDate)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#5C4D50]">Pick-up or Delivery</span>
              <span className="font-medium text-[#221719] text-right">
                {receipt.fulfillmentMethod === 'lalamove'
                  ? 'Delivery via Lalamove'
                  : 'Shop Pick-up (Taytay Atelier)'}
              </span>
            </div>
            {receipt.fulfillmentMethod === 'lalamove' && receipt.deliveryAddress && (
              <div className="flex justify-between gap-4 text-xs">
                <span className="text-[#5C4D50]">Lalamove Address</span>
                <span className="font-medium text-[#221719] text-right max-w-sm">
                  {receipt.deliveryAddress}
                  {receipt.deliveryNotes ? ` (${receipt.deliveryNotes})` : ''}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-4 tabular-nums">
              <span className="text-[#5C4D50]">Rental Price</span>
              <span className="font-medium text-[#221719]">{formatPHP(receipt.rentalPrice)}</span>
            </div>
            <div className="flex justify-between gap-4 tabular-nums">
              <span className="text-[#5C4D50]">Required Down Payment</span>
              <span className="font-medium text-[#221719]">
                {formatPHP(receipt.requiredDownPayment)} ({receipt.paymentStatus})
              </span>
            </div>
            <div className="flex justify-between gap-4 tabular-nums">
              <span className="text-[#5C4D50]">Security Deposit (Due Separately)</span>
              <span className="font-medium text-[#9A7544]">
                {formatPHP(receipt.securityDeposit)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#5B0F1F]/10 text-xs text-[#92400E] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Temporary Hold Expires
              </span>
              <span className="font-medium">
                {new Date(receipt.holdExpiresAt).toLocaleString('en-PH', {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit'
                })}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                setDocViewer({
                  booking: buildReceiptBooking(receipt),
                  tab: 'invoice',
                  tabs: ['invoice', 'contract']
                })
              }
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              View / Print Invoice
            </button>
            <button
              type="button"
              onClick={() =>
                setDocViewer({
                  booking: buildReceiptBooking(receipt),
                  tab: 'contract',
                  tabs: ['invoice', 'contract']
                })
              }
              className="inline-flex items-center gap-2 px-5 py-3 border border-[#D4AF7F] bg-[#F8F5EF] text-[#5B0F1F] text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4" />
              View / Print Rental Contract
            </button>
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                setAgreedToContract(false);
              }}
              className="px-5 py-3 border border-[#5B0F1F]/25 text-[#5B0F1F] text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
            >
              Submit Another Booking
            </button>
            <button
              type="button"
              onClick={() => onNavigateCalendar()}
              className="px-5 py-3 border border-[#5B0F1F]/25 text-[#5C4D50] text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
            >
              View Calendar
            </button>
          </div>
        </div>

        {docViewer && (
          <RentalDocumentModal
            booking={docViewer.booking}
            settings={settings}
            initialTab={docViewer.tab}
            availableTabs={docViewer.tabs}
            onClose={() => setDocViewer(null)}
          />
        )}
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
      <div className="max-w-2xl mb-10">
        <p className="text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium mb-2">
          Atelier Reservation
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#5B0F1F] mb-3">
          Reserve Your Dress
        </h1>
        <p className="text-sm sm:text-base text-[#5C4D50] leading-relaxed">
          Complete the reservation request below. Bookings remain{' '}
          <strong className="font-medium text-[#221719]">Pending</strong> until AJIÉ verifies
          availability, customer details, and your reservation down payment.
        </p>
      </div>

      {!dressesExistInDb && (
        <div className="mb-8 bg-[#FEF3C7] border border-[#D97706]/35 p-4 text-sm text-[#92400E] flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Catalog Setup Pending</p>
            <p className="text-xs mt-1">
              You are viewing preview starter dresses. Sign in to the Admin Portal once to publish
              the starter catalog to the live database so customer bookings can be stored.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-[#5B0F1F]/12 p-6 sm:p-10 space-y-6"
        >
          {formError && (
            <div className="p-4 bg-[#FEE2E2] border border-[#DC2626]/30 text-sm text-[#991B1B] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl text-[#5B0F1F] mb-4">1. Client Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                  Customer Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Camille Santos"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="0917 000 0000"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] tabular-nums focus:outline-none focus:border-[#5B0F1F]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                  Email Address * (For Confirmation)
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="camille@example.com"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#5B0F1F]/10">
            <h2 className="font-display text-2xl text-[#5B0F1F] mb-4">
              2. Dress, Schedule &amp; Pick-up / Delivery
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                  Selected Dress *
                </label>
                <select
                  required
                  value={selectedDress?.id || ''}
                  onChange={(e) => setDressId(e.target.value)}
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
                >
                  {bookableDresses.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name} ({formatPHP(d.rentalPrice)} · DP {formatPHP(d.downPayment)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                    {fulfillmentMethod === 'lalamove' ? 'Dispatch Date *' : 'Pickup Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    min={todayStr}
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2.5 text-sm text-[#221719] tabular-nums focus:outline-none focus:border-[#5B0F1F]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                    Event Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={todayStr}
                    value={eventDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEventDate(val);
                      if (!pickupDate) setPickupDate(shiftDate(val, -1));
                      if (!returnDate) setReturnDate(shiftDate(val, 1));
                    }}
                    className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2.5 text-sm text-[#221719] tabular-nums focus:outline-none focus:border-[#5B0F1F]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                    Return Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={pickupDate || todayStr}
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2.5 text-sm text-[#221719] tabular-nums focus:outline-none focus:border-[#5B0F1F]"
                  />
                </div>
              </div>

              {pickupDate && eventDate && returnDate && !dateValidation.valid && (
                <div className="p-3.5 bg-[#FEE2E2] border border-[#DC2626]/30 text-xs text-[#991B1B] flex items-center justify-between gap-3">
                  <span>{dateValidation.message}</span>
                  <button
                    type="button"
                    onClick={() => onNavigateCalendar(selectedDress?.id)}
                    className="underline font-medium shrink-0 cursor-pointer"
                  >
                    Open Calendar
                  </button>
                </div>
              )}

              {pickupDate && eventDate && returnDate && dateValidation.valid && (
                <p className="text-xs text-[#166534] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Dates are open for reservation request.
                </p>
              )}

              {/* Pick-up or Delivery via Lalamove */}
              <div className="pt-2 space-y-3">
                <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50]">
                  How Would You Like to Receive the Dress? *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFulfillmentMethod('pickup')}
                    className={`text-left p-4 border transition-colors cursor-pointer ${
                      fulfillmentMethod === 'pickup'
                        ? 'bg-[#F8F5EF] border-[#5B0F1F] text-[#221719]'
                        : 'bg-white border-[#5B0F1F]/15 text-[#5C4D50] hover:border-[#5B0F1F]/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-medium text-sm text-[#5B0F1F]">
                      <Store className="w-4 h-4 shrink-0" />
                      <span>Shop Pick-up</span>
                    </div>
                    <p className="text-xs text-[#5C4D50] mt-1 leading-relaxed">
                      Pick up in person at our Taytay, Rizal shop by appointment.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFulfillmentMethod('lalamove')}
                    className={`text-left p-4 border transition-colors cursor-pointer ${
                      fulfillmentMethod === 'lalamove'
                        ? 'bg-[#F8F5EF] border-[#5B0F1F] text-[#221719]'
                        : 'bg-white border-[#5B0F1F]/15 text-[#5C4D50] hover:border-[#5B0F1F]/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-medium text-sm text-[#5B0F1F]">
                      <Truck className="w-4 h-4 shrink-0" />
                      <span>Delivery via Lalamove</span>
                    </div>
                    <p className="text-xs text-[#5C4D50] mt-1 leading-relaxed">
                      Courier dispatch from Taytay, Rizal (delivery fee shouldered by client).
                    </p>
                  </button>
                </div>

                {fulfillmentMethod === 'pickup' ? (
                  <div className="bg-[#F8F5EF] border border-[#5B0F1F]/12 p-3.5 text-xs text-[#5C4D50] space-y-1">
                    <p className="font-medium text-[#221719]">{settings.address}</p>
                    <p>Fitting / Pick-up Hours: {settings.fittingHours}</p>
                  </div>
                ) : (
                  <div className="bg-[#F8F5EF] border border-[#5B0F1F]/15 p-4 space-y-3">
                    <div>
                      <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                        Complete Lalamove Delivery Address *
                      </label>
                      <input
                        type="text"
                        required={fulfillmentMethod === 'lalamove'}
                        maxLength={300}
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="House/Unit #, Street, Barangay, City & Pin Landmark"
                        className="w-full bg-white border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                        Delivery Time / Receiver Notes (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={250}
                        value={deliveryNotes}
                        onChange={(e) => setDeliveryNotes(e.target.value)}
                        placeholder="e.g. Receiver name, preferred Lalamove dispatch time, gate instructions"
                        className="w-full bg-white border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
                      />
                    </div>
                    <p className="text-[11px] text-[#5C4D50]">
                      Note: Remaining rental balance and refundable security deposit must be settled
                      before Lalamove rider dispatch.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#5B0F1F]/10">
            <h2 className="font-display text-2xl text-[#5B0F1F] mb-4">
              3. Reservation Down Payment
            </h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                    Preferred Payment Method *
                  </label>
                  <select
                    required
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
                  >
                    {settings.paymentMethods.map((m) => (
                      <option key={m.id} value={m.label}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                    Down Payment Amount (₱) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={selectedDress?.rentalPrice || 100000}
                    required
                    value={downPaymentAmount}
                    onChange={(e) => setDownPaymentAmount(Number(e.target.value))}
                    className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] tabular-nums focus:outline-none focus:border-[#5B0F1F]"
                  />
                </div>
              </div>

              {selectedMethodConfig && (
                <div className="bg-[#F8F5EF] border border-[#5B0F1F]/12 p-4 text-xs space-y-1">
                  <p className="font-semibold text-[#5B0F1F]">
                    {selectedMethodConfig.label} · {selectedMethodConfig.accountName}
                  </p>
                  <p className="text-[#221719] font-medium tabular-nums">
                    Account / Number: {selectedMethodConfig.accountNumber}
                  </p>
                  <p className="text-[#5C4D50]">{selectedMethodConfig.instructions}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                    Payment Reference Number
                  </label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="e.g. GCash Ref # 801294821"
                    className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                    Upload Proof Screenshot (Optional)
                  </label>
                  <label className="flex items-center justify-center gap-2 w-full bg-[#F8F5EF] border border-dashed border-[#5B0F1F]/30 px-3.5 py-2.5 text-xs text-[#5B0F1F] cursor-pointer hover:bg-[#E8D7D1]/30">
                    <Upload className="w-4 h-4" />
                    <span>
                      {uploadingProof
                        ? 'Processing image...'
                        : paymentProofUrl
                        ? 'Receipt attached (Click to replace)'
                        : 'Choose receipt image'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProofUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#5C4D50] mb-1.5">
                  Additional Notes / Fitting Request
                </label>
                <textarea
                  rows={3}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Share preferred fitting schedule, alteration questions, or pickup time..."
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
                />
              </div>

              <div className="bg-[#F8F5EF] border border-[#D4AF7F]/70 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#9A7544] font-semibold">
                    4. Rental Contract &amp; Agreement
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDocViewer({
                        booking: buildDraftBookingForContract(),
                        tab: 'contract',
                        tabs: ['contract']
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B0F1F] underline cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    Read Rental Contract
                  </button>
                </div>
                <label className="flex items-start gap-2.5 text-xs text-[#221719] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedToContract}
                    onChange={(e) => setAgreedToContract(e.target.checked)}
                    className="mt-0.5 accent-[#5B0F1F]"
                  />
                  <span>
                    I have read and agree to the <strong>AJIÉ Dress Rental Contract &amp; Terms</strong>,
                    including down payment rules, garment care guidelines, return schedule, and
                    refundable security deposit terms.
                  </span>
                </label>
              </div>

              <p className="text-xs text-[#5C4D50] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#9A7544] shrink-0" />
                <span>
                  Only enter public transfer reference numbers. Never submit PINs, OTPs, or banking
                  passwords.
                </span>
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedDress}
            className="w-full py-4 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.16em] uppercase hover:bg-[#430A16] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Submitting Reservation Request...' : 'Submit Booking Request'}
          </button>
        </form>

        {/* Right: Live Financial & Dress Summary */}
        <aside className="lg:col-span-5 bg-white border border-[#5B0F1F]/12 p-6 sm:p-8 space-y-6 lg:sticky lg:top-28">
          <p className="text-xs tracking-[0.18em] uppercase text-[#9A7544] font-medium">
            Booking Summary
          </p>

          {selectedDress ? (
            <>
              <div className="flex gap-4 items-center pb-5 border-b border-[#5B0F1F]/10">
                <div className="w-20 aspect-[3/4] bg-[#F1ECE3] overflow-hidden shrink-0">
                  <DressImage
                    src={selectedDress.photos[0]}
                    alt={selectedDress.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#5B0F1F] tabular-nums">
                    {selectedDress.code}
                  </p>
                  <h3 className="font-display text-2xl text-[#221719]">{selectedDress.name}</h3>
                  <p className="text-xs text-[#5C4D50] mt-0.5">
                    {selectedDress.size} · {selectedDress.color}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between tabular-nums">
                  <span className="text-[#5C4D50]">Rental Price</span>
                  <span className="font-semibold text-[#221719]">
                    {formatPHP(selectedDress.rentalPrice)}
                  </span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span className="text-[#5C4D50]">Required Reservation Down Payment</span>
                  <span className="font-medium text-[#5B0F1F]">
                    {formatPHP(selectedDress.downPayment)}
                  </span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span className="text-[#5C4D50]">Submitted Down Payment (Pending)</span>
                  <span className="font-medium text-[#221719]">
                    {formatPHP(downPaymentAmount)}
                  </span>
                </div>
                <div className="flex justify-between tabular-nums pt-3 border-t border-[#5B0F1F]/10">
                  <span className="text-[#221719] font-medium">
                    Estimated Balance Due on Pickup
                  </span>
                  <span className="font-semibold text-[#5B0F1F]">
                    {formatPHP(projectedBalanceAfterVerification)}
                  </span>
                </div>
                <div className="flex justify-between tabular-nums text-xs text-[#5C4D50]">
                  <span>Current Unverified Balance</span>
                  <span>{formatPHP(selectedDress.rentalPrice)}</span>
                </div>
                <div className="flex justify-between tabular-nums pt-3 border-t border-[#5B0F1F]/10">
                  <span className="text-[#5C4D50]">
                    Security Deposit (Separate · Due on {fulfillmentMethod === 'lalamove' ? 'Dispatch' : 'Pickup'})
                  </span>
                  <span className="font-medium text-[#9A7544]">
                    {formatPHP(selectedDress.securityDeposit)}
                  </span>
                </div>
                <div className="flex justify-between gap-3 pt-3 border-t border-[#5B0F1F]/10 text-xs">
                  <span className="text-[#5C4D50]">Fulfillment Method</span>
                  <span className="font-medium text-[#5B0F1F] text-right">
                    {fulfillmentMethod === 'lalamove' ? 'Delivery via Lalamove' : 'Shop Pick-up'}
                  </span>
                </div>
              </div>

              <div className="bg-[#F8F5EF] border border-[#5B0F1F]/10 p-4 text-xs text-[#5C4D50] space-y-2 leading-relaxed">
                <p>
                  <strong className="text-[#221719]">Pending Hold Rule:</strong> Submitting a
                  request places a temporary {settings.bookingHoldHours}-hour hold on your dates.
                </p>
                <p>
                  <strong className="text-[#221719]">Confirmation Rule:</strong> Your booking
                  becomes Confirmed only after AJIÉ verifies your down payment and schedule.
                </p>
                <p>
                  <strong className="text-[#221719]">Pickup Settlement:</strong> Remaining rental
                  balance and refundable security deposit are collected separately on pickup day.
                </p>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#5C4D50]">No dresses are currently available for booking.</p>
          )}
        </aside>
      </div>

      {docViewer && (
        <RentalDocumentModal
          booking={docViewer.booking}
          settings={settings}
          initialTab={docViewer.tab}
          availableTabs={docViewer.tabs}
          onClose={() => setDocViewer(null)}
        />
      )}
    </section>
  );
}
