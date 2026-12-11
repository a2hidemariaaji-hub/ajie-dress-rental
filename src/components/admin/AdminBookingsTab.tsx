import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileCheck2,
  FileText,
  Mail,
  Receipt,
  Search,
  Send,
  X,
  XCircle
} from 'lucide-react';
import { formatDisplayDate, formatPHP } from '../../data/defaults.ts';
import {
  buildBookingConfirmationMailtoUrl,
  triggerBookingEmail
} from '../../services/emailService.ts';
import {
  cancelOrRejectBooking,
  confirmBookingReservation,
  recordPickupSettlement,
  recordReturnAndDepositRefund,
  releaseAvailabilityBlocks,
  verifyDownPaymentAndOptionallyConfirm
} from '../../services/firestoreService.ts';
import type { AvailabilityBlock, Booking, PaymentRecord, SiteSettings } from '../../types/ajie.ts';
import { type DocumentKind, RentalDocumentModal } from '../RentalDocumentModal.tsx';

interface AdminBookingsTabProps {
  bookings: Booking[];
  payments: PaymentRecord[];
  blocks: AvailabilityBlock[];
  settings: SiteSettings;
  adminEmail: string;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

const BOOKING_FILTERS = ['All', 'Pending', 'Confirmed', 'Picked Up', 'Returned', 'Cancelled', 'Rejected'];

export function AdminBookingsTab({
  bookings,
  payments,
  blocks,
  settings,
  adminEmail,
  onRefresh,
  onNotify
}: AdminBookingsTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [docViewer, setDocViewer] = useState<{ booking: Booking; tab: DocumentKind } | null>(null);
  const [busy, setBusy] = useState(false);

  // Action inputs inside modal
  const [verifyAmount, setVerifyAmount] = useState<number>(0);
  const [confirmOnVerify, setConfirmOnVerify] = useState<boolean>(true);
  const [pickupBalanceAmt, setPickupBalanceAmt] = useState<number>(0);
  const [pickupDepositAmt, setPickupDepositAmt] = useState<number>(0);
  const [pickupMethod, setPickupMethod] = useState<string>(settings.paymentMethods[0]?.label || 'GCash');
  const [pickupRef, setPickupRef] = useState<string>('');
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [refundRef, setRefundRef] = useState<string>('');
  const [adminNoteInput, setAdminNoteInput] = useState<string>('');
  const [cancelReason, setCancelReason] = useState<string>('');

  const openModal = (b: Booking) => {
    setActiveBooking(b);
    setVerifyAmount(b.submittedDownPayment > 0 ? b.submittedDownPayment : b.requiredDownPayment);
    setConfirmOnVerify(true);
    setPickupBalanceAmt(b.remainingBalance);
    setPickupDepositAmt(Math.max(0, b.securityDeposit - b.depositCollected));
    setPickupMethod(settings.paymentMethods[0]?.label || 'GCash');
    setPickupRef('');
    setRefundAmount(Math.max(0, b.depositCollected - b.depositRefunded));
    setRefundRef('');
    setAdminNoteInput(b.adminNotes || '');
    setCancelReason(b.cancellationReason || '');
  };

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (
        q &&
        !b.customerName.toLowerCase().includes(q) &&
        !b.bookingRef.toLowerCase().includes(q) &&
        !b.dressCode.toLowerCase().includes(q) &&
        !b.dressName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [bookings, search, statusFilter]);

  const runAction = async (
    fn: () => Promise<string | void>,
    defaultSuccessMessage: string
  ) => {
    setBusy(true);
    try {
      const customMessage = await fn();
      await onRefresh();
      setActiveBooking(null);
      onNotify('success', customMessage || defaultSuccessMessage);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to update booking.');
    } finally {
      setBusy(false);
    }
  };

  const trySendConfirmedEmail = async (
    booking: Booking,
    verifiedDownPayment: number,
    remainingBalance: number
  ): Promise<{ sent: boolean; reason?: string }> => {
    if (!booking.customerEmail) {
      return { sent: false, reason: 'No customer email on booking.' };
    }
    try {
      const res = await triggerBookingEmail({
        emailType: 'booking_confirmed',
        bookingId: booking.id,
        bookingRef: booking.bookingRef,
        customerName: booking.customerName,
        customerMobile: booking.customerMobile,
        customerEmail: booking.customerEmail,
        dressCode: booking.dressCode,
        dressName: booking.dressName,
        pickupDate: booking.pickupDate,
        eventDate: booking.eventDate,
        returnDate: booking.returnDate,
        fulfillmentMethod: booking.fulfillmentMethod === 'lalamove' ? 'lalamove' : 'pickup',
        deliveryAddress: booking.deliveryAddress,
        deliveryNotes: booking.deliveryNotes,
        rentalPrice: booking.rentalPrice,
        requiredDownPayment: booking.requiredDownPayment,
        verifiedDownPayment,
        remainingBalance,
        securityDeposit: booking.securityDeposit,
        preferredPaymentMethod: booking.preferredPaymentMethod,
        paymentReference: booking.paymentReference,
        settings
      });
      return { sent: res.sent, reason: res.reason };
    } catch (err) {
      return {
        sent: false,
        reason: err instanceof Error ? err.message : 'Email could not be delivered.'
      };
    }
  };

  const handleManualConfirmationEmail = async (booking: Booking) => {
    if (!booking.customerEmail) {
      onNotify('error', 'No customer email address was provided for this booking.');
      return;
    }
    setBusy(true);
    try {
      const res = await triggerBookingEmail({
        emailType: 'booking_confirmed',
        bookingId: booking.id,
        bookingRef: booking.bookingRef,
        customerName: booking.customerName,
        customerMobile: booking.customerMobile,
        customerEmail: booking.customerEmail,
        dressCode: booking.dressCode,
        dressName: booking.dressName,
        pickupDate: booking.pickupDate,
        eventDate: booking.eventDate,
        returnDate: booking.returnDate,
        fulfillmentMethod: booking.fulfillmentMethod === 'lalamove' ? 'lalamove' : 'pickup',
        deliveryAddress: booking.deliveryAddress,
        deliveryNotes: booking.deliveryNotes,
        rentalPrice: booking.rentalPrice,
        requiredDownPayment: booking.requiredDownPayment,
        verifiedDownPayment: booking.verifiedDownPayment,
        remainingBalance: booking.remainingBalance,
        securityDeposit: booking.securityDeposit,
        preferredPaymentMethod: booking.preferredPaymentMethod,
        paymentReference: booking.paymentReference,
        settings
      });
      if (res.sent) {
        onNotify('success', `Confirmation email sent to ${booking.customerEmail}.`);
      } else {
        onNotify(
          'error',
          res.reason || 'Email credentials not set yet—use "Open in Email App" to send manually.'
        );
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to send confirmation email.');
    } finally {
      setBusy(false);
    }
  };

  const matchingPendingPayment = activeBooking
    ? payments.find(
        (p) =>
          p.bookingId === activeBooking.id &&
          p.paymentType === 'down_payment' &&
          p.status === 'Submitted'
      )
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5C4D50] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name or booking #..."
            className="w-full bg-white border border-[#5B0F1F]/20 pl-10 pr-4 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {BOOKING_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === status
                  ? 'bg-[#5B0F1F] text-[#F8F5EF]'
                  : 'bg-white border border-[#5B0F1F]/15 text-[#5C4D50] hover:text-[#5B0F1F]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {filteredBookings.length === 0 ? (
        <div className="bg-white border border-[#5B0F1F]/12 p-10 text-center text-sm text-[#5C4D50]">
          No bookings match the current filter.
        </div>
      ) : (
        <div className="bg-white border border-[#5B0F1F]/12 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#5B0F1F]/12 bg-[#F8F5EF]/60 text-[11px] uppercase tracking-[0.12em] text-[#5C4D50]">
                <th className="py-3.5 px-4 font-medium">Booking Ref</th>
                <th className="py-3.5 px-4 font-medium">Customer</th>
                <th className="py-3.5 px-4 font-medium">Dress</th>
                <th className="py-3.5 px-4 font-medium">Schedule (Pickup / Event / Return)</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-4 font-medium">Payment</th>
                <th className="py-3.5 px-4 font-medium text-right">Balance Due</th>
                <th className="py-3.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#5B0F1F]/10">
              {filteredBookings.map((b) => (
                <tr key={b.id} className="hover:bg-[#F8F5EF]/50">
                  <td className="py-3.5 px-4 font-medium text-[#5B0F1F] tabular-nums whitespace-nowrap">
                    {b.bookingRef}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-[#221719]">{b.customerName}</p>
                    <p className="text-xs text-[#5C4D50] tabular-nums">{b.customerMobile}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-[#221719]">{b.dressName}</p>
                    <p className="text-xs text-[#5C4D50] tabular-nums">{b.dressCode}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#5C4D50] tabular-nums whitespace-nowrap">
                    <p>
                      {formatDisplayDate(b.pickupDate)} ·{' '}
                      <span className="text-[#221719] font-medium">{formatDisplayDate(b.eventDate)}</span>{' '}
                      · {formatDisplayDate(b.returnDate)}
                    </p>
                    <p className="text-[11px] text-[#9A7544] mt-0.5">
                      {b.fulfillmentMethod === 'lalamove' ? 'Lalamove Delivery' : 'Shop Pick-up'}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-[#221719]">
                    {b.status}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-xs text-[#5C4D50]">
                    {b.paymentStatus}
                  </td>
                  <td className="py-3.5 px-4 text-right font-medium text-[#5B0F1F] tabular-nums whitespace-nowrap">
                    {formatPHP(b.remainingBalance)}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDocViewer({ booking: b, tab: 'invoice' })}
                        title="Open Invoice, Receipt, or Contract"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#D4AF7F] bg-[#F8F5EF] text-[#5B0F1F] text-xs font-medium hover:bg-[#E8D7D1]/40 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Docs
                      </button>
                      <button
                        type="button"
                        onClick={() => openModal(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#5B0F1F]/25 text-[#5B0F1F] text-xs font-medium hover:bg-[#F8F5EF] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Manage
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Booking Management Modal */}
      {activeBooking && (
        <div className="fixed inset-0 z-50 bg-[#221719]/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#5B0F1F]/20 max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#5B0F1F]/12 pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#9A7544] tabular-nums">
                  {activeBooking.bookingRef} · {activeBooking.status}
                </p>
                <h3 className="font-display text-3xl text-[#5B0F1F]">
                  {activeBooking.customerName}
                </h3>
                <p className="text-xs text-[#5C4D50] mt-1 tabular-nums">
                  {activeBooking.customerMobile}
                  {activeBooking.customerEmail ? ` · ${activeBooking.customerEmail}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveBooking(null)}
                aria-label="Close booking details"
                className="p-2 text-[#5C4D50] hover:text-[#221719] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Boutique Documents Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8F5EF] border border-[#D4AF7F]/60 px-4 py-3">
              <span className="text-[11px] uppercase tracking-[0.14em] text-[#9A7544] font-semibold">
                Printable Boutique Documents
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDocViewer({ booking: activeBooking, tab: 'invoice' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#5B0F1F]/25 text-[#5B0F1F] text-xs font-medium hover:bg-[#5B0F1F] hover:text-[#F8F5EF] transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setDocViewer({ booking: activeBooking, tab: 'receipt' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#5B0F1F]/25 text-[#5B0F1F] text-xs font-medium hover:bg-[#5B0F1F] hover:text-[#F8F5EF] transition-colors cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  Official Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setDocViewer({ booking: activeBooking, tab: 'contract' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#5B0F1F]/25 text-[#5B0F1F] text-xs font-medium hover:bg-[#5B0F1F] hover:text-[#F8F5EF] transition-colors cursor-pointer"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Rental Contract
                </button>
                {activeBooking.customerEmail ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleManualConfirmationEmail(activeBooking)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium hover:bg-[#430A16] disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Confirmation Email
                  </button>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-1.5 text-[11px] text-[#5C4D50] bg-white border border-[#5B0F1F]/15">
                    No email saved on this booking
                  </span>
                )}
                <a
                  href={buildBookingConfirmationMailtoUrl(activeBooking, settings)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#5B0F1F]/25 text-[#5B0F1F] text-xs font-medium hover:bg-[#F1ECE3]"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Open in Email App
                </a>
              </div>
            </div>

            {/* Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-[#F8F5EF] border border-[#5B0F1F]/10 p-4 text-xs">
              <div>
                <p className="text-[#5C4D50]">Dress</p>
                <p className="font-medium text-[#221719] mt-0.5">
                  {activeBooking.dressCode} · {activeBooking.dressName}
                </p>
              </div>
              <div>
                <p className="text-[#5C4D50]">Dates (P / E / R)</p>
                <p className="font-medium text-[#221719] tabular-nums mt-0.5">
                  {activeBooking.pickupDate} / {activeBooking.eventDate} / {activeBooking.returnDate}
                </p>
              </div>
              <div>
                <p className="text-[#5C4D50]">Rental / Verified DP / Paid</p>
                <p className="font-medium text-[#221719] tabular-nums mt-0.5">
                  {formatPHP(activeBooking.rentalPrice)} / {formatPHP(activeBooking.verifiedDownPayment)} /{' '}
                  {formatPHP(activeBooking.balancePaid)}
                </p>
              </div>
              <div>
                <p className="text-[#5C4D50]">Remaining / Deposit Held</p>
                <p className="font-medium text-[#5B0F1F] tabular-nums mt-0.5">
                  {formatPHP(activeBooking.remainingBalance)} /{' '}
                  {formatPHP(activeBooking.depositCollected - activeBooking.depositRefunded)}
                </p>
              </div>
            </div>

            {/* Pick-up / Lalamove Fulfillment Details */}
            <div className="border border-[#5B0F1F]/12 p-4 space-y-1.5 text-xs">
              <p className="font-semibold text-[#5B0F1F] uppercase tracking-[0.12em]">
                Pick-up or Delivery (Lalamove)
              </p>
              <p className="text-[#221719]">
                Method:{' '}
                <strong>
                  {activeBooking.fulfillmentMethod === 'lalamove'
                    ? 'Delivery via Lalamove'
                    : 'Shop Pick-up (Taytay Atelier)'}
                </strong>
              </p>
              {activeBooking.fulfillmentMethod === 'lalamove' && (
                <>
                  <p className="text-[#221719]">
                    Delivery Address:{' '}
                    <strong>{activeBooking.deliveryAddress || 'Not specified'}</strong>
                  </p>
                  {activeBooking.deliveryNotes && (
                    <p className="text-[#5C4D50]">Delivery Notes: {activeBooking.deliveryNotes}</p>
                  )}
                </>
              )}
            </div>

            {/* Customer Submitted Proof */}
            <div className="border border-[#5B0F1F]/12 p-4 space-y-2 text-xs">
              <p className="font-semibold text-[#5B0F1F] uppercase tracking-[0.12em]">
                Submitted Payment &amp; Client Notes
              </p>
              <p className="text-[#221719]">
                Method: <strong>{activeBooking.preferredPaymentMethod}</strong> · Submitted DP:{' '}
                <strong className="tabular-nums">
                  {formatPHP(activeBooking.submittedDownPayment)}
                </strong>{' '}
                · Ref: <strong>{activeBooking.paymentReference || 'None provided'}</strong>
              </p>
              {activeBooking.customerNotes && (
                <p className="text-[#5C4D50]">Client Notes: {activeBooking.customerNotes}</p>
              )}
              {activeBooking.paymentProofUrl && (
                <div className="pt-2">
                  <p className="text-[#5C4D50] mb-1.5">Attached Proof Image:</p>
                  <img
                    src={activeBooking.paymentProofUrl}
                    alt="Payment proof"
                    className="max-h-52 border border-[#5B0F1F]/15 object-contain"
                  />
                </div>
              )}
            </div>

            {/* Step 1: Verify Down Payment & Confirm */}
            {(activeBooking.status === 'Pending' || activeBooking.verifiedDownPayment === 0) &&
              activeBooking.status !== 'Cancelled' &&
              activeBooking.status !== 'Rejected' && (
                <div className="border border-[#5B0F1F]/15 p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5B0F1F]">
                    Verify Down Payment &amp; Confirm Reservation
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#5C4D50] mb-1">
                        Verified Down Payment Amount (₱)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={activeBooking.rentalPrice}
                        value={verifyAmount}
                        onChange={(e) => setVerifyAmount(Number(e.target.value))}
                        className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#5C4D50] mb-1">Admin Notes</label>
                      <input
                        type="text"
                        value={adminNoteInput}
                        onChange={(e) => setAdminNoteInput(e.target.value)}
                        placeholder="Internal verification note..."
                        className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#221719]">
                    <input
                      type="checkbox"
                      checked={confirmOnVerify}
                      onChange={(e) => setConfirmOnVerify(e.target.checked)}
                    />
                    Also confirm reservation and lock dates on calendar
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy || verifyAmount <= 0}
                      onClick={() =>
                        runAction(
                          async () => {
                            await verifyDownPaymentAndOptionallyConfirm({
                              booking: activeBooking,
                              verifiedAmount: verifyAmount,
                              adminEmail,
                              confirmReservation: confirmOnVerify,
                              adminNotes: adminNoteInput,
                              allBlocks: blocks,
                              matchingPaymentId: matchingPendingPayment?.id
                            });
                            if (confirmOnVerify) {
                              const nextRem = Math.max(
                                0,
                                activeBooking.rentalPrice - verifyAmount - activeBooking.balancePaid
                              );
                              const emailOutcome = await trySendConfirmedEmail(
                                activeBooking,
                                verifyAmount,
                                nextRem
                              );
                              if (emailOutcome.sent) {
                                return 'Down payment verified, reservation confirmed, and confirmation email sent.';
                              }
                              return emailOutcome.reason
                                ? `Down payment verified & confirmed (Email not sent: ${emailOutcome.reason})`
                                : 'Down payment verified and reservation confirmed.';
                            }
                            return 'Down payment verified.';
                          },
                          confirmOnVerify
                            ? 'Down payment verified and reservation confirmed.'
                            : 'Down payment verified.'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium uppercase tracking-wider disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {confirmOnVerify ? 'Verify DP & Confirm Booking' : 'Verify Down Payment'}
                    </button>

                    {activeBooking.status === 'Pending' && activeBooking.verifiedDownPayment > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            async () => {
                              await confirmBookingReservation(activeBooking, blocks);
                              const emailOutcome = await trySendConfirmedEmail(
                                activeBooking,
                                activeBooking.verifiedDownPayment,
                                activeBooking.remainingBalance
                              );
                              if (emailOutcome.sent) {
                                return 'Reservation confirmed and confirmation email sent.';
                              }
                              return emailOutcome.reason
                                ? `Reservation confirmed (Email not sent: ${emailOutcome.reason})`
                                : 'Reservation confirmed.';
                            },
                            'Reservation confirmed.'
                          )
                        }
                        className="px-4 py-2 border border-[#5B0F1F] text-[#5B0F1F] text-xs font-medium uppercase tracking-wider cursor-pointer"
                      >
                        Confirm Reservation
                      </button>
                    )}
                  </div>
                </div>
              )}

            {/* Step 2: Pickup Settlement (Remaining Balance + Security Deposit) */}
            {(activeBooking.status === 'Confirmed' || activeBooking.status === 'Picked Up') && (
              <div className="border border-[#5B0F1F]/15 p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5B0F1F]">
                  Pickup Day Settlement (Balance &amp; Separate Security Deposit)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#5C4D50] mb-1">
                      Remaining Balance (₱)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={pickupBalanceAmt}
                      onChange={(e) => setPickupBalanceAmt(Number(e.target.value))}
                      className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5C4D50] mb-1">
                      Security Deposit (₱)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={pickupDepositAmt}
                      onChange={(e) => setPickupDepositAmt(Number(e.target.value))}
                      className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5C4D50] mb-1">Method</label>
                    <select
                      value={pickupMethod}
                      onChange={(e) => setPickupMethod(e.target.value)}
                      className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
                    >
                      {settings.paymentMethods.map((m) => (
                        <option key={m.id} value={m.label}>
                          {m.label}
                        </option>
                      ))}
                      <option value="Cash">Cash</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5C4D50] mb-1">Reference</label>
                    <input
                      type="text"
                      value={pickupRef}
                      onChange={(e) => setPickupRef(e.target.value)}
                      placeholder="Receipt / Ref #"
                      className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () =>
                        recordPickupSettlement({
                          booking: activeBooking,
                          balanceAmount: pickupBalanceAmt,
                          depositAmount: pickupDepositAmt,
                          method: pickupMethod,
                          referenceNumber: pickupRef,
                          adminEmail,
                          markPickedUp: true
                        }),
                      'Pickup settlement recorded and status set to Picked Up.'
                    )
                  }
                  className="px-4 py-2 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium uppercase tracking-wider cursor-pointer"
                >
                  Record Payment &amp; Mark Picked Up
                </button>
              </div>
            )}

            {/* Step 3: Return & Deposit Refund */}
            {(activeBooking.status === 'Picked Up' || activeBooking.status === 'Confirmed') && (
              <div className="border border-[#5B0F1F]/15 p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5B0F1F]">
                  Dress Return &amp; Security Deposit Refund
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#5C4D50] mb-1">
                      Refund Amount (₱)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(Number(e.target.value))}
                      className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5C4D50] mb-1">Refund Method</label>
                    <input
                      type="text"
                      value={pickupMethod}
                      onChange={(e) => setPickupMethod(e.target.value)}
                      className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5C4D50] mb-1">Refund Reference</label>
                    <input
                      type="text"
                      value={refundRef}
                      onChange={(e) => setRefundRef(e.target.value)}
                      placeholder="Transfer ref or Cash"
                      className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () =>
                        recordReturnAndDepositRefund({
                          booking: activeBooking,
                          refundAmount,
                          method: pickupMethod,
                          referenceNumber: refundRef,
                          notes: adminNoteInput,
                          adminEmail,
                          allBlocks: blocks
                        }),
                      'Dress marked Returned, deposit refund recorded, and calendar dates released.'
                    )
                  }
                  className="px-4 py-2 bg-[#166534] text-white text-xs font-medium uppercase tracking-wider cursor-pointer"
                >
                  Mark Returned &amp; Record Refund
                </button>
              </div>
            )}

            {activeBooking.status === 'Returned' &&
              blocks.some((b) => b.bookingId === activeBooking.id) && (
                <div className="border border-[#D97706]/35 bg-[#FEF3C7]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[#92400E]">
                    <p className="font-semibold uppercase tracking-[0.12em]">
                      Calendar Dates Still Marked Reserved
                    </p>
                    <p className="mt-1">
                      This dress is already marked Returned, so you can release its reserved dates
                      back to Available on the calendar.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () =>
                          releaseAvailabilityBlocks(
                            blocks.filter((b) => b.bookingId === activeBooking.id).map((b) => b.id)
                          ),
                        'Reserved calendar dates released back to Available.'
                      )
                    }
                    className="px-4 py-2 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium uppercase tracking-wider shrink-0 cursor-pointer"
                  >
                    Release Calendar Dates
                  </button>
                </div>
              )}

            {/* Step 4: Reject / Cancel */}
            {activeBooking.status !== 'Returned' &&
              activeBooking.status !== 'Cancelled' &&
              activeBooking.status !== 'Rejected' && (
                <div className="border border-[#DC2626]/25 bg-[#FEF2F2]/50 p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#991B1B]">
                    Reject or Cancel Reservation (Releases Blocked Dates)
                  </p>
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason for cancellation or rejection..."
                    className="w-full bg-white border border-[#DC2626]/25 px-3 py-2 text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    {activeBooking.status === 'Pending' && (
                      <button
                        type="button"
                        disabled={busy || !cancelReason.trim()}
                        onClick={() =>
                          runAction(
                            () =>
                              cancelOrRejectBooking({
                                booking: activeBooking,
                                nextStatus: 'Rejected',
                                reason: cancelReason,
                                allBlocks: blocks
                              }),
                            'Booking rejected and temporary hold released.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#991B1B] text-white text-xs font-medium uppercase tracking-wider disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject Request
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy || !cancelReason.trim()}
                      onClick={() =>
                        runAction(
                          () =>
                            cancelOrRejectBooking({
                              booking: activeBooking,
                              nextStatus: 'Cancelled',
                              reason: cancelReason,
                              allBlocks: blocks
                            }),
                          'Booking cancelled and calendar dates released.'
                        )
                      }
                      className="px-4 py-2 border border-[#991B1B] text-[#991B1B] text-xs font-medium uppercase tracking-wider disabled:opacity-50 cursor-pointer"
                    >
                      Cancel Booking
                    </button>
                  </div>
                </div>
              )}

            {activeBooking.cancellationReason && (
              <p className="text-xs text-[#991B1B]">
                Cancellation / Rejection Reason: {activeBooking.cancellationReason}
              </p>
            )}
          </div>
        </div>
      )}

      {docViewer && (
        <RentalDocumentModal
          booking={docViewer.booking}
          settings={settings}
          payments={payments}
          initialTab={docViewer.tab}
          onClose={() => setDocViewer(null)}
        />
      )}
    </div>
  );
}
