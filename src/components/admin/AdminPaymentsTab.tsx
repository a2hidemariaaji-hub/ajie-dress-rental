import { useMemo, useState } from 'react';
import { CheckCircle2, Receipt, XCircle } from 'lucide-react';
import { formatPHP } from '../../data/defaults.ts';
import {
  rejectSubmittedPayment,
  verifyDownPaymentAndOptionallyConfirm
} from '../../services/firestoreService.ts';
import type { AvailabilityBlock, Booking, PaymentRecord, SiteSettings } from '../../types/ajie.ts';
import { RentalDocumentModal } from '../RentalDocumentModal.tsx';

interface AdminPaymentsTabProps {
  payments: PaymentRecord[];
  bookings: Booking[];
  blocks: AvailabilityBlock[];
  settings: SiteSettings;
  adminEmail: string;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function AdminPaymentsTab({
  payments,
  bookings,
  blocks,
  settings,
  adminEmail,
  onRefresh,
  onNotify
}: AdminPaymentsTabProps) {
  const [typeFilter, setTypeFilter] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<PaymentRecord | null>(null);

  const summary = useMemo(() => {
    let rentalIncome = 0;
    let depositsCollected = 0;
    let depositsRefunded = 0;
    let pendingVerificationAmount = 0;

    for (const p of payments) {
      if (p.status === 'Verified' && (p.paymentType === 'down_payment' || p.paymentType === 'rental_balance')) {
        rentalIncome += Number(p.amount || 0);
      } else if (p.status === 'Verified' && p.paymentType === 'security_deposit') {
        depositsCollected += Number(p.amount || 0);
      } else if (p.paymentType === 'deposit_refund' && p.status === 'Refunded') {
        depositsRefunded += Number(p.amount || 0);
      } else if (p.status === 'Submitted') {
        pendingVerificationAmount += Number(p.amount || 0);
      }
    }

    const outstandingBalances = bookings
      .filter((b) => b.status !== 'Cancelled' && b.status !== 'Rejected')
      .reduce((acc, b) => acc + Number(b.remainingBalance || 0), 0);

    return {
      rentalIncome,
      depositsHeld: Math.max(0, depositsCollected - depositsRefunded),
      depositsRefunded,
      pendingVerificationAmount,
      outstandingBalances
    };
  }, [payments, bookings]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => typeFilter === 'all' || p.paymentType === typeFilter);
  }, [payments, typeFilter]);

  const handleVerifyPayment = async (p: PaymentRecord) => {
    const linkedBooking = bookings.find((b) => b.id === p.bookingId);
    if (!linkedBooking) {
      onNotify('error', 'Linked booking record not found.');
      return;
    }
    setBusyId(p.id);
    try {
      await verifyDownPaymentAndOptionallyConfirm({
        booking: linkedBooking,
        verifiedAmount: p.amount,
        adminEmail,
        confirmReservation: false,
        allBlocks: blocks,
        matchingPaymentId: p.id
      });
      await onRefresh();
      onNotify('success', `Payment ${p.referenceNumber || p.bookingRef} verified.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to verify payment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectPayment = async (p: PaymentRecord) => {
    setBusyId(p.id);
    try {
      await rejectSubmittedPayment(p.id, adminEmail, 'Rejected during payment review');
      await onRefresh();
      onNotify('success', 'Payment submission marked Rejected.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to reject payment.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards: Rental Income strictly separated from Security Deposits */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#5B0F1F]/12 p-5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#5C4D50]">
            Verified Rental Income
          </p>
          <p className="font-display text-3xl text-[#5B0F1F] tabular-nums mt-1">
            {formatPHP(summary.rentalIncome)}
          </p>
        </div>
        <div className="bg-white border border-[#5B0F1F]/12 p-5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#5C4D50]">
            Outstanding Balances
          </p>
          <p className="font-display text-3xl text-[#221719] tabular-nums mt-1">
            {formatPHP(summary.outstandingBalances)}
          </p>
        </div>
        <div className="bg-white border border-[#5B0F1F]/12 p-5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#5C4D50]">
            Security Deposits Held
          </p>
          <p className="font-display text-3xl text-[#9A7544] tabular-nums mt-1">
            {formatPHP(summary.depositsHeld)}
          </p>
          <p className="text-[11px] text-[#5C4D50] mt-1">Tracked separately from income</p>
        </div>
        <div className="bg-white border border-[#5B0F1F]/12 p-5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#5C4D50]">
            Deposits Refunded
          </p>
          <p className="font-display text-3xl text-[#166534] tabular-nums mt-1">
            {formatPHP(summary.depositsRefunded)}
          </p>
        </div>
        <div className="bg-white border border-[#5B0F1F]/12 p-5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#5C4D50]">
            Awaiting Verification
          </p>
          <p className="font-display text-3xl text-[#92400E] tabular-nums mt-1">
            {formatPHP(summary.pendingVerificationAmount)}
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'All Entries' },
          { id: 'down_payment', label: 'Down Payments' },
          { id: 'rental_balance', label: 'Remaining Balances' },
          { id: 'security_deposit', label: 'Security Deposits' },
          { id: 'deposit_refund', label: 'Deposit Refunds' }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTypeFilter(tab.id)}
            className={`px-3.5 py-2 text-xs font-medium cursor-pointer ${
              typeFilter === tab.id
                ? 'bg-[#5B0F1F] text-[#F8F5EF]'
                : 'bg-white border border-[#5B0F1F]/15 text-[#5C4D50]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-[#5B0F1F]/12 overflow-x-auto">
        {filteredPayments.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#5C4D50]">
            No payment entries recorded for this filter.
          </p>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#5B0F1F]/12 bg-[#F8F5EF]/60 text-[11px] uppercase tracking-[0.12em] text-[#5C4D50]">
                <th className="py-3 px-4 font-medium">Booking Ref</th>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium">Method &amp; Ref</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions &amp; Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#5B0F1F]/10">
              {filteredPayments.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-medium text-[#5B0F1F] tabular-nums whitespace-nowrap">
                    {p.bookingRef}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#221719]">{p.customerName}</p>
                    <p className="text-xs text-[#5C4D50]">{p.dressName}</p>
                  </td>
                  <td className="py-3 px-4 text-xs capitalize whitespace-nowrap">
                    {p.paymentType.replace('_', ' ')}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <p className="font-medium text-[#221719]">{p.method}</p>
                    <p className="text-[#5C4D50]">{p.referenceNumber || '—'}</p>
                    {p.proofImageUrl && (
                      <button
                        type="button"
                        onClick={() => setProofPreview(p.proofImageUrl)}
                        className="text-[#5B0F1F] underline mt-0.5 cursor-pointer"
                      >
                        View Proof
                      </button>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                    {formatPHP(p.amount)}
                  </td>
                  <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">{p.status}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      {p.status === 'Submitted' ? (
                        <>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleVerifyPayment(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#166534] text-white text-xs cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verify
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleRejectPayment(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#991B1B]/40 text-[#991B1B] text-xs cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-[#5C4D50] mr-1">{p.verifiedBy || 'Recorded'}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setReceiptPayment(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D4AF7F] bg-[#F8F5EF] text-[#5B0F1F] text-xs font-medium hover:bg-[#E8D7D1]/40 cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        {p.status === 'Verified' || p.status === 'Refunded' ? 'Receipt' : 'Voucher'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {proofPreview && (
        <div
          onClick={() => setProofPreview(null)}
          className="fixed inset-0 z-50 bg-[#221719]/75 flex items-center justify-center p-6"
        >
          <div className="bg-white p-4 max-w-lg w-full">
            <img src={proofPreview} alt="Payment receipt" className="w-full max-h-[75vh] object-contain" />
            <button
              type="button"
              onClick={() => setProofPreview(null)}
              className="mt-3 w-full py-2 bg-[#5B0F1F] text-[#F8F5EF] text-xs uppercase tracking-wider cursor-pointer"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}

      {receiptPayment && (
        <RentalDocumentModal
          booking={
            bookings.find((b) => b.id === receiptPayment.bookingId) || {
              id: receiptPayment.bookingId,
              bookingRef: receiptPayment.bookingRef,
              dressId: receiptPayment.dressId,
              dressCode: receiptPayment.dressId,
              dressName: receiptPayment.dressName,
              customerId: receiptPayment.customerId,
              customerName: receiptPayment.customerName,
              customerMobile: '—',
              customerEmail: '',
              eventDate: '',
              pickupDate: '',
              returnDate: '',
              rentalPrice: receiptPayment.amount,
              requiredDownPayment: receiptPayment.amount,
              securityDeposit: 0,
              verifiedDownPayment: receiptPayment.status === 'Verified' ? receiptPayment.amount : 0,
              balancePaid: 0,
              remainingBalance: 0,
              depositCollected: 0,
              depositRefunded: 0,
              status: 'Confirmed',
              paymentStatus: 'Down Payment Verified',
              preferredPaymentMethod: receiptPayment.method,
              submittedDownPayment: receiptPayment.amount,
              paymentReference: receiptPayment.referenceNumber,
              paymentProofUrl: receiptPayment.proofImageUrl,
              customerNotes: '',
              adminNotes: '',
              cancellationReason: '',
              holdExpiresAt: ''
            }
          }
          settings={settings}
          payments={payments}
          focusedPayment={receiptPayment}
          initialTab="receipt"
          onClose={() => setReceiptPayment(null)}
        />
      )}
    </div>
  );
}
