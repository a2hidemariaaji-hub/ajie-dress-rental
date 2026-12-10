import { formatDisplayDate, formatPHP } from '../data/defaults.ts';
import { auth } from '../lib/firebase.ts';
import type { Booking, FulfillmentMethod, SiteSettings } from '../types/ajie.ts';

export interface SendBookingEmailParams {
  emailType: 'booking_received' | 'booking_confirmed';
  bookingId: string;
  bookingRef: string;
  blockId?: string;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
  dressCode: string;
  dressName: string;
  pickupDate: string;
  eventDate: string;
  returnDate: string;
  fulfillmentMethod: FulfillmentMethod;
  deliveryAddress?: string;
  deliveryNotes?: string;
  rentalPrice: number;
  requiredDownPayment: number;
  verifiedDownPayment: number;
  submittedDownPayment?: number;
  remainingBalance: number;
  securityDeposit: number;
  preferredPaymentMethod: string;
  paymentReference?: string;
  settings: SiteSettings;
}

export interface SendBookingEmailResponse {
  sent: boolean;
  configured: boolean;
  provider?: 'smtp' | 'resend';
  recipientEmail?: string;
  ownerNotified?: boolean;
  reason?: string;
}

export async function triggerBookingEmail(
  params: SendBookingEmailParams
): Promise<SendBookingEmailResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };

  if (params.emailType === 'booking_confirmed' && auth.currentUser) {
    const idToken = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${idToken}`;
  }

  const res = await fetch('/api/send-booking-email', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      emailType: params.emailType,
      bookingId: params.bookingId,
      bookingRef: params.bookingRef,
      blockId: params.blockId,
      customerName: params.customerName,
      customerMobile: params.customerMobile,
      customerEmail: params.customerEmail,
      dressCode: params.dressCode,
      dressName: params.dressName,
      pickupDate: params.pickupDate,
      eventDate: params.eventDate,
      returnDate: params.returnDate,
      fulfillmentMethod: params.fulfillmentMethod,
      deliveryAddress: params.deliveryAddress || '',
      deliveryNotes: params.deliveryNotes || '',
      rentalPrice: params.rentalPrice,
      requiredDownPayment: params.requiredDownPayment,
      verifiedDownPayment: params.verifiedDownPayment,
      submittedDownPayment: params.submittedDownPayment || 0,
      remainingBalance: params.remainingBalance,
      securityDeposit: params.securityDeposit,
      preferredPaymentMethod: params.preferredPaymentMethod,
      paymentReference: params.paymentReference || '',
      shopName: params.settings.businessName,
      shopAddress: params.settings.address,
      shopMobile: params.settings.mobileNumber,
      shopEmail: params.settings.email
    })
  });

  if (!res.ok) {
    let message = 'Unable to send confirmation email.';
    try {
      const errData = (await res.json()) as { error?: string };
      if (errData.error) message = errData.error;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  return (await res.json()) as SendBookingEmailResponse;
}

export function buildBookingConfirmationMailtoUrl(booking: Booking, settings: SiteSettings): string {
  const isConfirmed = booking.status === 'Confirmed' || booking.status === 'Picked Up';
  const isLalamove = booking.fulfillmentMethod === 'lalamove';
  const fulfillmentLabel = isLalamove ? 'Delivery via Lalamove' : 'Shop Pick-up';

  const subject = isConfirmed
    ? `[${settings.businessName} Dress Rental] Booking Confirmed — ${booking.bookingRef} (${booking.dressCode})`
    : `[${settings.businessName} Dress Rental] Booking Details — ${booking.bookingRef} (${booking.dressCode})`;

  const lines = [
    `Hi ${booking.customerName},`,
    '',
    isConfirmed
      ? `Your reservation with ${settings.businessName} Dress Rental is CONFIRMED!`
      : `Thank you for reserving with ${settings.businessName} Dress Rental. Here are your booking details:`,
    '',
    `Booking Reference: ${booking.bookingRef}`,
    `Status: ${booking.status}`,
    `Dress: ${booking.dressCode} — ${booking.dressName}`,
    `Pick-up / Dispatch Date: ${formatDisplayDate(booking.pickupDate)}`,
    `Event Date: ${formatDisplayDate(booking.eventDate)}`,
    `Return Date: ${formatDisplayDate(booking.returnDate)}`,
    '',
    `Fulfillment Method: ${fulfillmentLabel}`,
    isLalamove
      ? `Delivery Address: ${booking.deliveryAddress || '—'}${
          booking.deliveryNotes ? ` (${booking.deliveryNotes})` : ''
        }`
      : `Pick-up Location: ${settings.address}`,
    '',
    `Payment Details:`,
    `- Rental Price: ${formatPHP(booking.rentalPrice)}`,
    `- Verified Down Payment: ${formatPHP(booking.verifiedDownPayment)}`,
    `- Balance Paid: ${formatPHP(booking.balancePaid)}`,
    `- Remaining Rental Balance Due: ${formatPHP(booking.remainingBalance)}`,
    `- Separate Refundable Security Deposit: ${formatPHP(booking.securityDeposit)}`,
    `- Payment Method / Ref: ${booking.preferredPaymentMethod}${
      booking.paymentReference ? ` (${booking.paymentReference})` : ''
    }`,
    '',
    `Thank you,`,
    `${settings.businessName} Dress Rental (${settings.mobileNumber})`
  ];

  return `mailto:${encodeURIComponent(booking.customerEmail || '')}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(lines.join('\n'))}`;
}
