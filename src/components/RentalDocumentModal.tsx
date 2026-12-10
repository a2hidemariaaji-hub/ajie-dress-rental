import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileCheck2, FileText, Printer, Receipt, X } from 'lucide-react';
import {
  DEFAULT_RENTAL_CONTRACT_TERMS,
  formatDisplayDate,
  formatPHP
} from '../data/defaults.ts';
import type { Booking, PaymentRecord, PaymentType, SiteSettings } from '../types/ajie.ts';

export type DocumentKind = 'invoice' | 'receipt' | 'contract';

interface RentalDocumentModalProps {
  booking: Booking;
  settings: SiteSettings;
  payments?: PaymentRecord[];
  focusedPayment?: PaymentRecord | null;
  initialTab?: DocumentKind;
  availableTabs?: DocumentKind[];
  onClose: () => void;
}

const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  down_payment: 'Reservation Down Payment',
  rental_balance: 'Remaining Rental Balance',
  security_deposit: 'Refundable Security Deposit (Held Separately)',
  deposit_refund: 'Security Deposit Refund'
};

function formatDateTime(value?: string): string {
  if (!value) return '—';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  return dt.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

export function RentalDocumentModal({
  booking,
  settings,
  payments = [],
  focusedPayment = null,
  initialTab = 'invoice',
  availableTabs = ['invoice', 'receipt', 'contract'],
  onClose
}: RentalDocumentModalProps) {
  const [activeTab, setActiveTab] = useState<DocumentKind>(
    availableTabs.includes(initialTab) ? initialTab : availableTabs[0]
  );

  useEffect(() => {
    document.body.classList.add('ajie-doc-modal-open');
    return () => {
      document.body.classList.remove('ajie-doc-modal-open');
    };
  }, []);

  const bookingPayments = useMemo(() => {
    if (focusedPayment) return [focusedPayment];
    return payments.filter((p) => p.bookingId === booking.id);
  }, [payments, booking.id, focusedPayment]);

  const verifiedOrRefundedPayments = useMemo(
    () => bookingPayments.filter((p) => p.status === 'Verified' || p.status === 'Refunded'),
    [bookingPayments]
  );

  const hasOfficialVerifiedReceipt = verifiedOrRefundedPayments.length > 0;

  const receiptNumber = focusedPayment
    ? `OR-${focusedPayment.bookingRef.replace(/^AJ-/, '')}-${focusedPayment.id.slice(-4).toUpperCase()}`
    : `OR-${booking.bookingRef.replace(/^AJ-/, '')}`;

  const invoiceNumber = `INV-${booking.bookingRef}`;
  const contractNumber = `CON-${booking.bookingRef}`;

  const contractParagraphs = useMemo(() => {
    const raw = (settings.rentalContractTerms || DEFAULT_RENTAL_CONTRACT_TERMS).trim();
    return raw
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
  }, [settings.rentalContractTerms]);

  const netDepositHeld = Math.max(0, booking.depositCollected - booking.depositRefunded);
  const totalRentalPaid = booking.verifiedDownPayment + booking.balancePaid;

  const issueDateLabel = new Date().toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const allTabOptions: { id: DocumentKind; label: string; icon: typeof FileText }[] = [
    { id: 'invoice', label: 'Invoice', icon: FileText },
    { id: 'receipt', label: 'Official Receipt', icon: Receipt },
    { id: 'contract', label: 'Rental Contract', icon: FileCheck2 }
  ];
  const tabOptions = allTabOptions.filter((t) => availableTabs.includes(t.id));

  const renderShopHeader = (docTitle: string, docNumber: string, subDate: string) => (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#5B0F1F] pb-5">
      <div className="space-y-1">
        {settings.logoUrl ? (
          <img
            src={settings.logoUrl}
            alt={settings.businessName}
            className="h-12 w-auto object-contain mb-2"
          />
        ) : (
          <p className="font-display text-3xl tracking-[0.18em] text-[#5B0F1F]">
            {settings.businessName || 'AJIÉ'}
          </p>
        )}
        <p className="text-xs font-medium text-[#221719]">
          {settings.businessName} Dress Rental · {settings.location}
        </p>
        <p className="text-[11px] text-[#5C4D50] max-w-md">{settings.address}</p>
        <p className="text-[11px] text-[#5C4D50] tabular-nums">
          Mobile: {settings.mobileNumber}
          {settings.email ? ` · Email: ${settings.email}` : ''}
        </p>
        <p className="text-[11px] text-[#5C4D50]">
          IG: {settings.instagramHandle}
          {settings.tiktokHandle ? ` · TikTok: ${settings.tiktokHandle}` : ''}
        </p>
      </div>

      <div className="sm:text-right space-y-1 shrink-0">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9A7544] font-semibold">
          {docTitle}
        </p>
        <p className="font-display text-2xl text-[#5B0F1F] tabular-nums">{docNumber}</p>
        <p className="text-xs text-[#5C4D50] tabular-nums">Issued: {subDate}</p>
        <p className="text-xs text-[#221719] tabular-nums">
          Booking Ref: <strong>{booking.bookingRef}</strong>
        </p>
        <p className="text-[11px] text-[#5C4D50]">
          Booking Status: <strong className="text-[#221719]">{booking.status}</strong>
        </p>
      </div>
    </div>
  );

  return createPortal(
    <div
      id="ajie-doc-backdrop"
      className="fixed inset-0 z-[70] bg-[#221719]/70 flex flex-col items-center p-3 sm:p-6 overflow-y-auto"
    >
      {/* Screen-Only Toolbar */}
      <div className="print:hidden w-full max-w-4xl bg-[#F8F5EF] border border-[#5B0F1F]/20 px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {tabOptions.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium tracking-wide cursor-pointer transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#5B0F1F] text-[#F8F5EF]'
                    : 'bg-white border border-[#5B0F1F]/20 text-[#5C4D50] hover:text-[#5B0F1F]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium uppercase tracking-wider hover:bg-[#430A16] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save as PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document preview"
            className="inline-flex items-center gap-1 px-3 py-2 border border-[#5B0F1F]/25 bg-white text-xs text-[#221719] hover:bg-[#F1ECE3] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <div
        id="ajie-doc-sheet"
        className="w-full max-w-4xl bg-white border border-[#5B0F1F]/15 p-6 sm:p-10 shadow-lg text-[#221719]"
      >
        {activeTab === 'invoice' && (
          <div className="space-y-6">
            {renderShopHeader('Rental Invoice', invoiceNumber, issueDateLabel)}

            {/* Bill To & Rental Schedule */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-[#F8F5EF] border border-[#5B0F1F]/12 p-5 text-xs">
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#9A7544] font-semibold">
                  Billed To
                </p>
                <p className="text-sm font-semibold text-[#221719]">{booking.customerName}</p>
                <p className="text-[#5C4D50] tabular-nums">Mobile: {booking.customerMobile}</p>
                {booking.customerEmail && (
                  <p className="text-[#5C4D50]">Email: {booking.customerEmail}</p>
                )}
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#9A7544] font-semibold">
                  Garment &amp; Schedule
                </p>
                <p className="text-sm font-semibold text-[#5B0F1F]">
                  {booking.dressCode} — {booking.dressName}
                </p>
                <p className="text-[#5C4D50] tabular-nums">
                  Pickup: <strong className="text-[#221719]">{formatDisplayDate(booking.pickupDate)}</strong>{' '}
                  · Event: <strong className="text-[#221719]">{formatDisplayDate(booking.eventDate)}</strong>
                </p>
                <p className="text-[#5C4D50] tabular-nums">
                  Return: <strong className="text-[#221719]">{formatDisplayDate(booking.returnDate)}</strong>
                </p>
                <p className="text-[#5C4D50]">
                  Fulfillment:{' '}
                  <strong className="text-[#221719]">
                    {booking.fulfillmentMethod === 'lalamove'
                      ? 'Delivery via Lalamove'
                      : 'Shop Pick-up (Taytay Atelier)'}
                  </strong>
                </p>
                {booking.fulfillmentMethod === 'lalamove' && booking.deliveryAddress && (
                  <p className="text-[11px] text-[#5C4D50]">
                    Address: <span className="text-[#221719]">{booking.deliveryAddress}</span>
                    {booking.deliveryNotes ? ` (${booking.deliveryNotes})` : ''}
                  </p>
                )}
              </div>
            </div>

            {/* Rental Charges Table */}
            <div>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#5B0F1F]/25 text-[11px] uppercase tracking-[0.14em] text-[#5C4D50]">
                    <th className="py-2.5 text-left font-medium">Description</th>
                    <th className="py-2.5 text-right font-medium">Amount (PHP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#5B0F1F]/10">
                  <tr>
                    <td className="py-3">
                      <p className="font-medium text-[#221719]">
                        Dress Rental Fee — {booking.dressCode} ({booking.dressName})
                      </p>
                      <p className="text-xs text-[#5C4D50]">
                        Rental Period: {formatDisplayDate(booking.pickupDate)} to{' '}
                        {formatDisplayDate(booking.returnDate)}
                      </p>
                    </td>
                    <td className="py-3 text-right font-medium tabular-nums">
                      {formatPHP(booking.rentalPrice)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 text-xs text-[#5C4D50]">
                      Required Reservation Down Payment ({formatPHP(booking.requiredDownPayment)})
                      {booking.submittedDownPayment > 0 && booking.verifiedDownPayment === 0 && (
                        <span className="ml-1.5 text-[#92400E]">
                          · Client submitted {formatPHP(booking.submittedDownPayment)} (pending verification)
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right text-xs text-[#5C4D50] tabular-nums">
                      —
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 text-[#166534]">Less: Verified Down Payment</td>
                    <td className="py-3 text-right text-[#166534] tabular-nums">
                      -{formatPHP(booking.verifiedDownPayment)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 text-[#166534]">Less: Rental Balance Paid</td>
                    <td className="py-3 text-right text-[#166534] tabular-nums">
                      -{formatPHP(booking.balancePaid)}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#5B0F1F]/30 bg-[#F8F5EF]">
                    <td className="py-3.5 px-3 font-semibold text-[#5B0F1F]">
                      Remaining Rental Balance Due
                    </td>
                    <td className="py-3.5 px-3 text-right font-display text-2xl font-semibold text-[#5B0F1F] tabular-nums">
                      {formatPHP(booking.remainingBalance)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Separate Refundable Security Deposit Ledger */}
            <div className="border border-[#D4AF7F] bg-[#F8F5EF]/70 p-4 space-y-2 text-xs">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#9A7544] font-semibold">
                Refundable Security Deposit (Tracked Separately from Rental Income)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                <div>
                  <span className="text-[#5C4D50] block">Required on Pickup</span>
                  <strong className="text-sm text-[#221719]">{formatPHP(booking.securityDeposit)}</strong>
                </div>
                <div>
                  <span className="text-[#5C4D50] block">Collected</span>
                  <strong className="text-sm text-[#221719]">{formatPHP(booking.depositCollected)}</strong>
                </div>
                <div>
                  <span className="text-[#5C4D50] block">Refunded</span>
                  <strong className="text-sm text-[#166534]">{formatPHP(booking.depositRefunded)}</strong>
                </div>
                <div>
                  <span className="text-[#5C4D50] block">Net Deposit Held</span>
                  <strong className="text-sm text-[#9A7544]">{formatPHP(netDepositHeld)}</strong>
                </div>
              </div>
            </div>

            {/* Payment Channels */}
            <div className="border-t border-[#5B0F1F]/12 pt-4 text-xs text-[#5C4D50] space-y-2">
              <p className="font-semibold text-[#221719] uppercase tracking-[0.12em] text-[11px]">
                Accepted Payment Channels
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {settings.paymentMethods.slice(0, 4).map((m) => (
                  <p key={m.id} className="tabular-nums">
                    <strong className="text-[#221719]">{m.label}:</strong> {m.accountName} ·{' '}
                    {m.accountNumber}
                  </p>
                ))}
              </div>
              <p className="text-[11px] pt-2">
                Please quote Booking Ref <strong>{booking.bookingRef}</strong> on transfers. Full
                remaining balance and refundable security deposit are settled on or before pickup day.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'receipt' && (
          <div className="space-y-6">
            {renderShopHeader(
              hasOfficialVerifiedReceipt
                ? 'Official Payment Receipt'
                : 'Payment Acknowledgement (Pending Verification)',
              receiptNumber,
              focusedPayment?.verifiedAt
                ? formatDateTime(focusedPayment.verifiedAt)
                : issueDateLabel
            )}

            {!hasOfficialVerifiedReceipt && (
              <div className="bg-[#FEF3C7] border border-[#D97706]/35 p-4 text-xs text-[#92400E]">
                <strong>Pending Verification Notice:</strong> No verified payment has been recorded
                for this entry yet. This summary serves as an acknowledgement of submitted reference
                details only; an official receipt is valid once AJIÉ verifies the funds.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-[#F8F5EF] border border-[#5B0F1F]/12 p-5 text-xs">
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#9A7544] font-semibold">
                  Received From
                </p>
                <p className="text-sm font-semibold text-[#221719]">{booking.customerName}</p>
                <p className="text-[#5C4D50] tabular-nums">Mobile: {booking.customerMobile}</p>
                {booking.customerEmail && (
                  <p className="text-[#5C4D50]">Email: {booking.customerEmail}</p>
                )}
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#9A7544] font-semibold">
                  Rental Reference
                </p>
                <p className="text-sm font-semibold text-[#5B0F1F]">
                  {booking.dressCode} — {booking.dressName}
                </p>
                <p className="text-[#5C4D50] tabular-nums">
                  Event Date: {formatDisplayDate(booking.eventDate)} · Return:{' '}
                  {formatDisplayDate(booking.returnDate)}
                </p>
                <p className="text-[#5C4D50]">
                  Fulfillment:{' '}
                  {booking.fulfillmentMethod === 'lalamove'
                    ? 'Delivery via Lalamove'
                    : 'Shop Pick-up'}
                </p>
                <p className="text-[#5C4D50]">Payment Status: {booking.paymentStatus}</p>
              </div>
            </div>

            {bookingPayments.length === 0 ? (
              <div className="border border-[#5B0F1F]/12 p-6 text-center text-xs text-[#5C4D50]">
                {booking.submittedDownPayment > 0 ? (
                  <p>
                    Client submitted {formatPHP(booking.submittedDownPayment)} via{' '}
                    {booking.preferredPaymentMethod} (Ref: {booking.paymentReference || 'None'}).
                    Awaiting verification in Payments / Bookings.
                  </p>
                ) : (
                  <p>No payments have been verified or recorded for this booking yet.</p>
                )}
              </div>
            ) : (
              <table className="w-full border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#5B0F1F]/25 text-[11px] uppercase tracking-[0.12em] text-[#5C4D50]">
                    <th className="py-2.5 text-left font-medium">Payment Item</th>
                    <th className="py-2.5 text-left font-medium">Method &amp; Ref</th>
                    <th className="py-2.5 text-left font-medium">Status</th>
                    <th className="py-2.5 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#5B0F1F]/10">
                  {bookingPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3">
                        <p className="font-medium text-[#221719]">
                          {PAYMENT_TYPE_LABELS[p.paymentType]}
                        </p>
                        {p.notes && <p className="text-[11px] text-[#5C4D50]">{p.notes}</p>}
                      </td>
                      <td className="py-3">
                        <p className="font-medium text-[#221719]">{p.method}</p>
                        <p className="text-[11px] text-[#5C4D50] tabular-nums">
                          Ref: {p.referenceNumber || '—'}
                        </p>
                      </td>
                      <td className="py-3 text-xs">
                        <span
                          className={`font-semibold ${
                            p.status === 'Verified' || p.status === 'Refunded'
                              ? 'text-[#166534]'
                              : p.status === 'Rejected'
                              ? 'text-[#991B1B]'
                              : 'text-[#92400E]'
                          }`}
                        >
                          {p.status}
                        </span>
                        {p.verifiedAt && (
                          <p className="text-[11px] text-[#5C4D50] tabular-nums">
                            {formatDateTime(p.verifiedAt)}
                          </p>
                        )}
                      </td>
                      <td className="py-3 text-right font-semibold tabular-nums">
                        {p.paymentType === 'deposit_refund' ? `-${formatPHP(p.amount)}` : formatPHP(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* Account Summary After Payment */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-[#F8F5EF] border border-[#5B0F1F]/12 p-4 text-xs tabular-nums">
              <div>
                <span className="text-[#5C4D50] block">Total Rental Price</span>
                <strong className="text-sm text-[#221719]">{formatPHP(booking.rentalPrice)}</strong>
              </div>
              <div>
                <span className="text-[#5C4D50] block">Verified Rental Paid</span>
                <strong className="text-sm text-[#166534]">{formatPHP(totalRentalPaid)}</strong>
              </div>
              <div>
                <span className="text-[#5C4D50] block">Remaining Rental Balance</span>
                <strong className="text-sm text-[#5B0F1F]">{formatPHP(booking.remainingBalance)}</strong>
              </div>
              <div>
                <span className="text-[#5C4D50] block">Security Deposit Held</span>
                <strong className="text-sm text-[#9A7544]">{formatPHP(netDepositHeld)}</strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6 border-t border-[#5B0F1F]/12 text-xs">
              <div>
                <p className="text-[#5C4D50] mb-6">Verified / Issued By:</p>
                <div className="border-b border-[#221719]/40 pb-1 font-medium text-[#221719]">
                  {focusedPayment?.verifiedBy ||
                    verifiedOrRefundedPayments[0]?.verifiedBy ||
                    settings.businessName + ' Authorized Representative'}
                </div>
                <p className="text-[11px] text-[#5C4D50] mt-1">
                  {settings.businessName} Dress Rental · {settings.location}
                </p>
              </div>
              <div>
                <p className="text-[#5C4D50] mb-6">Client Acknowledgement:</p>
                <div className="border-b border-[#221719]/40 pb-1 font-medium text-[#221719]">
                  {booking.customerName}
                </div>
                <p className="text-[11px] text-[#5C4D50] mt-1">Signature Over Printed Name &amp; Date</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'contract' && (
          <div className="space-y-6">
            {renderShopHeader('Dress Rental Contract & Agreement', contractNumber, issueDateLabel)}

            {/* Agreement Parties & Summary */}
            <div className="text-xs leading-relaxed space-y-3">
              <p>
                This Dress Rental Agreement is entered into between{' '}
                <strong>{settings.businessName} Dress Rental</strong> (&ldquo;Shop / Owner&rdquo;),
                located in {settings.location}, and <strong>{booking.customerName}</strong>{' '}
                (&ldquo;Client / Renter&rdquo;).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8F5EF] border border-[#5B0F1F]/12 p-4">
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#9A7544] font-semibold">
                    Client Details
                  </p>
                  <p>
                    <strong>Name:</strong> {booking.customerName}
                  </p>
                  <p className="tabular-nums">
                    <strong>Mobile:</strong> {booking.customerMobile}
                  </p>
                  <p>
                    <strong>Email:</strong> {booking.customerEmail || '—'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#9A7544] font-semibold">
                    Rented Garment &amp; Rental Period
                  </p>
                  <p>
                    <strong>Garment:</strong> {booking.dressCode} — {booking.dressName}
                  </p>
                  <p className="tabular-nums">
                    <strong>Pickup:</strong> {formatDisplayDate(booking.pickupDate)} ·{' '}
                    <strong>Event:</strong> {formatDisplayDate(booking.eventDate)}
                  </p>
                  <p className="tabular-nums">
                    <strong>Return Date:</strong> {formatDisplayDate(booking.returnDate)}
                  </p>
                  <p>
                    <strong>Fulfillment:</strong>{' '}
                    {booking.fulfillmentMethod === 'lalamove'
                      ? `Delivery via Lalamove (${booking.deliveryAddress || 'Address provided'})`
                      : 'Shop Pick-up (Taytay Home Atelier)'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border border-[#5B0F1F]/12 p-3.5 tabular-nums">
                <div>
                  <span className="text-[#5C4D50] block text-[11px]">Rental Fee</span>
                  <strong>{formatPHP(booking.rentalPrice)}</strong>
                </div>
                <div>
                  <span className="text-[#5C4D50] block text-[11px]">Required Down Payment</span>
                  <strong>{formatPHP(booking.requiredDownPayment)}</strong>
                </div>
                <div>
                  <span className="text-[#5C4D50] block text-[11px]">Pickup Rental Balance</span>
                  <strong>{formatPHP(booking.remainingBalance)}</strong>
                </div>
                <div>
                  <span className="text-[#5C4D50] block text-[11px]">Refundable Security Deposit</span>
                  <strong className="text-[#9A7544]">{formatPHP(booking.securityDeposit)}</strong>
                </div>
              </div>
            </div>

            {/* Terms & Clauses */}
            <div className="space-y-2.5 text-xs leading-relaxed text-[#221719]">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#5B0F1F] font-semibold border-b border-[#5B0F1F]/15 pb-1.5">
                Terms &amp; Conditions of Rental
              </p>
              {contractParagraphs.map((para, idx) => (
                <p key={`clause-${idx}`} className="text-[#221719]/90">
                  {para}
                </p>
              ))}
            </div>

            {booking.contractAccepted && booking.contractSignedName && (
              <div className="bg-[#F8F5EF] border border-[#166534]/30 p-3 text-xs text-[#166534]">
                <strong>Digital Booking Agreement Recorded:</strong> Client{' '}
                <strong>{booking.contractSignedName}</strong> agreed to these terms upon booking
                submission
                {booking.contractSignedAt ? ` on ${formatDateTime(booking.contractSignedAt)}` : ''}.
              </div>
            )}

            {/* Signature Lines */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-10 pt-6 border-t border-[#5B0F1F]/15 text-xs">
              <div>
                <p className="text-[#5C4D50] mb-8">CONFORME (Client / Renter):</p>
                <div className="border-b border-[#221719]/50 pb-1 font-medium text-[#221719]">
                  {booking.customerName}
                </div>
                <p className="text-[11px] text-[#5C4D50] mt-1">
                  Signature Over Printed Name &amp; Date
                </p>
              </div>
              <div>
                <p className="text-[#5C4D50] mb-8">
                  FOR {settings.businessName.toUpperCase()} (Shop / Owner):
                </p>
                <div className="border-b border-[#221719]/50 pb-1 font-medium text-[#221719]">
                  {settings.businessName} Authorized Representative
                </div>
                <p className="text-[11px] text-[#5C4D50] mt-1">
                  Signature Over Printed Name &amp; Date
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
