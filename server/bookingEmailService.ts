import fs from 'fs';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
import type { IncomingMessage, ServerResponse } from 'http';
import nodemailer from 'nodemailer';

const require = createRequire(import.meta.url);

interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
}

export interface BookingEmailPayload {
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
  fulfillmentMethod: 'pickup' | 'lalamove';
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
  shopName?: string;
  shopAddress?: string;
  shopMobile?: string;
  shopEmail?: string;
}

export interface EmailSendResult {
  sent: boolean;
  configured: boolean;
  provider?: 'smtp' | 'resend';
  recipientEmail?: string;
  ownerNotified?: boolean;
  reason?: string;
}

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX = 15;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (ipHits.get(ip) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return false;
}

function getClientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPhpServer(amount: number): string {
  return `₱${Math.max(0, Number(amount || 0)).toLocaleString('en-PH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  })}`;
}

function formatDateServer(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../firebase-applet-config.json')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return JSON.parse(fs.readFileSync(candidate, 'utf8')) as FirebaseAppletConfig;
    }
  }
  try {
    return require('../firebase-applet-config.json') as FirebaseAppletConfig;
  } catch {
    throw new Error('firebase-applet-config.json could not be located.');
  }
}

async function verifyAdminBearerToken(
  authHeader: string | undefined,
  cfg: FirebaseAppletConfig
): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return false;

  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken })
    }
  );
  if (!lookupRes.ok) return false;

  const lookupJson = (await lookupRes.json()) as {
    users?: { localId?: string; email?: string; emailVerified?: boolean }[];
  };
  const user = lookupJson.users?.[0];
  if (!user || !user.emailVerified || !user.localId) return false;
  if (user.email === 'a2hide.mariaaji@gmail.com') return true;

  const adminDocRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/admins/${encodeURIComponent(
      user.localId
    )}`
  );
  return adminDocRes.ok;
}

async function verifyPublicPendingBlock(
  blockId: string | undefined,
  bookingId: string,
  bookingRef: string,
  cfg: FirebaseAppletConfig
): Promise<boolean> {
  if (!blockId || !/^[a-zA-Z0-9_-]{1,128}$/.test(blockId)) return false;
  const blockRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(
      cfg.firestoreDatabaseId
    )}/documents/availabilityBlocks/${encodeURIComponent(blockId)}`
  );
  if (!blockRes.ok) return false;

  const docJson = (await blockRes.json()) as {
    fields?: {
      bookingId?: { stringValue?: string };
      bookingRef?: { stringValue?: string };
      blockType?: { stringValue?: string };
    };
  };
  const fields = docJson.fields;
  if (!fields) return false;
  return (
    fields.bookingId?.stringValue === bookingId &&
    fields.bookingRef?.stringValue === bookingRef &&
    fields.blockType?.stringValue === 'pending_hold'
  );
}

function buildEmailContent(p: BookingEmailPayload): {
  subject: string;
  text: string;
  html: string;
} {
  const shopName = (p.shopName || 'AJIÉ').trim();
  const isConfirmed = p.emailType === 'booking_confirmed';
  const isLalamove = p.fulfillmentMethod === 'lalamove';
  const fulfillmentLabel = isLalamove ? 'Delivery via Lalamove' : 'Shop Pick-up (Taytay Home Atelier)';

  const subject = isConfirmed
    ? `[${shopName} Dress Rental] Booking Confirmed! — ${p.bookingRef} (${p.dressCode})`
    : `[${shopName} Dress Rental] Booking Request Received — ${p.bookingRef} (${p.dressCode})`;

  const heading = isConfirmed
    ? `Your Dress Reservation Is Confirmed`
    : `Reservation Request Received (Pending Verification)`;

  const introText = isConfirmed
    ? `Good news, ${p.customerName}! Your reservation with ${shopName} Dress Rental is now CONFIRMED and your dates are locked.`
    : `Thank you for your reservation request, ${p.customerName}! Your dates are currently on a temporary pending hold while ${shopName} verifies your down payment and schedule.`;

  const fulfillmentDetailLine = isLalamove
    ? `Delivery Address: ${p.deliveryAddress || 'Provided at booking'}${
        p.deliveryNotes ? ` | Notes: ${p.deliveryNotes}` : ''
      }`
    : `Pick-up Location: ${p.shopAddress || 'Brgy. San Juan, Taytay, Rizal (Exact pin shared on confirmation)'}`;

  const deliveryInstructionNote = isLalamove
    ? isConfirmed
      ? 'Lalamove Dispatch Reminder: Remaining rental balance and refundable security deposit must be settled prior to Lalamove rider dispatch. Courier booking & delivery fee are shouldered by the client.'
      : 'Lalamove Note: Courier booking and delivery fee (from Brgy. San Juan, Taytay, Rizal) are shouldered by the client once booking is confirmed.'
    : isConfirmed
    ? 'Pick-up Reminder: Please arrive on your scheduled pick-up date and settle any remaining rental balance plus the separate refundable security deposit.'
    : 'Pick-up Note: Remaining rental balance and refundable security deposit are settled on your pick-up date.';

  const text = [
    `${shopName} Dress Rental`,
    heading,
    '',
    introText,
    '',
    `BOOKING DETAILS`,
    `Booking Reference: ${p.bookingRef}`,
    `Status: ${isConfirmed ? 'Confirmed' : 'Pending Verification'}`,
    `Dress: ${p.dressCode} — ${p.dressName}`,
    `Pick-up / Dispatch Date: ${formatDateServer(p.pickupDate)}`,
    `Event Date: ${formatDateServer(p.eventDate)}`,
    `Return Date: ${formatDateServer(p.returnDate)}`,
    '',
    `PICK-UP OR DELIVERY`,
    `Method: ${fulfillmentLabel}`,
    fulfillmentDetailLine,
    deliveryInstructionNote,
    '',
    `PAYMENT DETAILS`,
    `Rental Price: ${formatPhpServer(p.rentalPrice)}`,
    `Required Down Payment: ${formatPhpServer(p.requiredDownPayment)}`,
    isConfirmed
      ? `Verified Down Payment: ${formatPhpServer(p.verifiedDownPayment)}`
      : `Submitted Down Payment: ${formatPhpServer(p.submittedDownPayment || 0)} (${p.preferredPaymentMethod})`,
    p.paymentReference ? `Payment Reference: ${p.paymentReference}` : '',
    `Remaining Rental Balance Due: ${formatPhpServer(p.remainingBalance)}`,
    `Refundable Security Deposit (Separate): ${formatPhpServer(p.securityDeposit)}`,
    '',
    `Questions? Contact ${shopName} at ${p.shopMobile || ''}${p.shopEmail ? ` or ${p.shopEmail}` : ''}.`
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
  <div style="background:#F8F5EF;padding:28px 16px;font-family:Arial,Helvetica,sans-serif;color:#221719;">
    <div style="max-width:620px;margin:0 auto;background:#FFFFFF;border:1px solid #D4AF7F;">
      <div style="background:#5B0F1F;color:#F8F5EF;padding:24px 28px;">
        <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#D4AF7F;">
          ${escapeHtml(shopName)} Dress Rental · Taytay, Rizal
        </p>
        <h1 style="margin:8px 0 0;font-size:24px;font-weight:600;font-family:Georgia,serif;">
          ${escapeHtml(heading)}
        </h1>
      </div>

      <div style="padding:26px 28px;font-size:14px;line-height:1.6;">
        <p style="margin-top:0;">${escapeHtml(introText)}</p>

        <div style="background:#F8F5EF;border:1px solid #E8D7D1;padding:16px 18px;margin:18px 0;">
          <p style="margin:0 0 8px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#9A7544;font-weight:bold;">
            Booking &amp; Dress Details
          </p>
          <p style="margin:4px 0;"><strong>Booking Ref:</strong> ${escapeHtml(p.bookingRef)}</p>
          <p style="margin:4px 0;"><strong>Status:</strong> ${isConfirmed ? 'Confirmed' : 'Pending Verification'}</p>
          <p style="margin:4px 0;"><strong>Dress:</strong> ${escapeHtml(p.dressCode)} — ${escapeHtml(p.dressName)}</p>
          <p style="margin:4px 0;"><strong>Pick-up / Dispatch:</strong> ${escapeHtml(formatDateServer(p.pickupDate))}</p>
          <p style="margin:4px 0;"><strong>Event Date:</strong> ${escapeHtml(formatDateServer(p.eventDate))}</p>
          <p style="margin:4px 0;"><strong>Return Date:</strong> ${escapeHtml(formatDateServer(p.returnDate))}</p>
        </div>

        <div style="background:#F8F5EF;border:1px solid #E8D7D1;padding:16px 18px;margin:18px 0;">
          <p style="margin:0 0 8px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#9A7544;font-weight:bold;">
            Pick-up or Delivery (Lalamove)
          </p>
          <p style="margin:4px 0;"><strong>Fulfillment Method:</strong> ${escapeHtml(fulfillmentLabel)}</p>
          <p style="margin:4px 0;">${escapeHtml(fulfillmentDetailLine)}</p>
          <p style="margin:8px 0 0;font-size:12px;color:#5C4D50;">${escapeHtml(deliveryInstructionNote)}</p>
        </div>

        <div style="border:1px solid #E8D7D1;padding:16px 18px;margin:18px 0;">
          <p style="margin:0 0 8px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#9A7544;font-weight:bold;">
            Payment Summary
          </p>
          <p style="margin:4px 0;"><strong>Rental Price:</strong> ${escapeHtml(formatPhpServer(p.rentalPrice))}</p>
          <p style="margin:4px 0;"><strong>Required Down Payment:</strong> ${escapeHtml(formatPhpServer(p.requiredDownPayment))}</p>
          <p style="margin:4px 0;"><strong>${isConfirmed ? 'Verified Down Payment' : 'Submitted Down Payment'}:</strong> ${escapeHtml(
            formatPhpServer(isConfirmed ? p.verifiedDownPayment : p.submittedDownPayment || 0)
          )} (${escapeHtml(p.preferredPaymentMethod)})</p>
          ${
            p.paymentReference
              ? `<p style="margin:4px 0;"><strong>Payment Reference:</strong> ${escapeHtml(p.paymentReference)}</p>`
              : ''
          }
          <p style="margin:8px 0 4px;color:#5B0F1F;"><strong>Remaining Rental Balance Due:</strong> ${escapeHtml(
            formatPhpServer(p.remainingBalance)
          )}</p>
          <p style="margin:4px 0;color:#9A7544;"><strong>Refundable Security Deposit (Separate):</strong> ${escapeHtml(
            formatPhpServer(p.securityDeposit)
          )}</p>
        </div>

        <p style="font-size:12px;color:#5C4D50;margin-bottom:0;">
          If you have any questions, please message ${escapeHtml(shopName)} at ${escapeHtml(
            p.shopMobile || ''
          )}${p.shopEmail ? ` or reply to ${escapeHtml(p.shopEmail)}` : ''}.
        </p>
      </div>
    </div>
  </div>`;

  return { subject, text, html };
}

async function deliverEmailViaProvider(params: {
  to: string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}): Promise<{ provider: 'smtp' | 'resend' } | null> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();

  if (smtpUser && smtpPass) {
    const port = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST?.trim() || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass
      }
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM?.trim() || `AJIÉ Dress Rental <${smtpUser}>`,
      to: params.to.join(', '),
      replyTo: params.replyTo || smtpUser,
      subject: params.subject,
      text: params.text,
      html: params.html
    });
    return { provider: 'smtp' };
  }

  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM?.trim() || 'AJIÉ Dress Rental <onboarding@resend.dev>',
        to: params.to,
        reply_to: params.replyTo,
        subject: params.subject,
        text: params.text,
        html: params.html
      })
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Email provider rejected request (${res.status}): ${errBody.slice(0, 180)}`);
    }
    return { provider: 'resend' };
  }

  return null;
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function isValidEmailAddress(email: string): boolean {
  return email.length <= 150 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function handleBookingEmailRequest(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const clientIp = getClientIp(req);
  if (isRateLimited(clientIp)) {
    sendJson(res, 429, { error: 'Too many email requests. Please wait a few minutes.' });
    return;
  }

  let body: Partial<BookingEmailPayload>;
  try {
    if (req.body && typeof req.body === 'object') {
      body = req.body as Partial<BookingEmailPayload>;
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
      body = rawBody ? (JSON.parse(rawBody) as Partial<BookingEmailPayload>) : {};
    }
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  if (body.emailType !== 'booking_received' && body.emailType !== 'booking_confirmed') {
    sendJson(res, 400, { error: 'Invalid email type.' });
    return;
  }
  if (
    typeof body.bookingId !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(body.bookingId) ||
    typeof body.bookingRef !== 'string' ||
    !/^[A-Z0-9\-]{6,32}$/.test(body.bookingRef) ||
    typeof body.customerName !== 'string' ||
    body.customerName.trim().length < 2
  ) {
    sendJson(res, 400, { error: 'Missing or invalid booking reference fields.' });
    return;
  }

  const cfg = loadFirebaseConfig();

  if (body.emailType === 'booking_confirmed') {
    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
    const isAdmin = await verifyAdminBearerToken(authHeader, cfg);
    if (!isAdmin) {
      sendJson(res, 403, { error: 'Admin authorization is required for confirmation emails.' });
      return;
    }
  } else {
    const blockValid = await verifyPublicPendingBlock(
      body.blockId,
      body.bookingId,
      body.bookingRef,
      cfg
    );
    if (!blockValid) {
      sendJson(res, 403, { error: 'Booking hold could not be verified.' });
      return;
    }
  }

  const normalizedPayload: BookingEmailPayload = {
    emailType: body.emailType,
    bookingId: body.bookingId,
    bookingRef: body.bookingRef,
    blockId: body.blockId,
    customerName: body.customerName.trim().slice(0, 120),
    customerMobile: String(body.customerMobile || '').trim().slice(0, 30),
    customerEmail: String(body.customerEmail || '').trim().slice(0, 150),
    dressCode: String(body.dressCode || '').trim().slice(0, 32),
    dressName: String(body.dressName || '').trim().slice(0, 120),
    pickupDate: String(body.pickupDate || '').trim().slice(0, 10),
    eventDate: String(body.eventDate || '').trim().slice(0, 10),
    returnDate: String(body.returnDate || '').trim().slice(0, 10),
    fulfillmentMethod: body.fulfillmentMethod === 'lalamove' ? 'lalamove' : 'pickup',
    deliveryAddress: String(body.deliveryAddress || '').trim().slice(0, 300),
    deliveryNotes: String(body.deliveryNotes || '').trim().slice(0, 250),
    rentalPrice: Math.max(0, Number(body.rentalPrice || 0)),
    requiredDownPayment: Math.max(0, Number(body.requiredDownPayment || 0)),
    verifiedDownPayment: Math.max(0, Number(body.verifiedDownPayment || 0)),
    submittedDownPayment: Math.max(0, Number(body.submittedDownPayment || 0)),
    remainingBalance: Math.max(0, Number(body.remainingBalance || 0)),
    securityDeposit: Math.max(0, Number(body.securityDeposit || 0)),
    preferredPaymentMethod: String(body.preferredPaymentMethod || '').trim().slice(0, 80),
    paymentReference: String(body.paymentReference || '').trim().slice(0, 120),
    shopName: String(body.shopName || 'AJIÉ').trim().slice(0, 80),
    shopAddress: String(body.shopAddress || '').trim().slice(0, 240),
    shopMobile: String(body.shopMobile || '').trim().slice(0, 40),
    shopEmail: String(body.shopEmail || '').trim().slice(0, 150)
  };

  const recipients: string[] = [];
  if (normalizedPayload.customerEmail && isValidEmailAddress(normalizedPayload.customerEmail)) {
    recipients.push(normalizedPayload.customerEmail);
  }
  const ownerNotifyEmail =
    process.env.OWNER_NOTIFICATION_EMAIL?.trim() || process.env.SMTP_USER?.trim() || '';
  if (
    normalizedPayload.emailType === 'booking_received' &&
    ownerNotifyEmail &&
    isValidEmailAddress(ownerNotifyEmail) &&
    !recipients.includes(ownerNotifyEmail)
  ) {
    recipients.push(ownerNotifyEmail);
  }

  if (recipients.length === 0) {
    const result: EmailSendResult = {
      sent: false,
      configured: true,
      reason: 'No valid customer email address was provided for this booking.'
    };
    sendJson(res, 200, result);
    return;
  }

  const emailContent = buildEmailContent(normalizedPayload);
  try {
    const delivery = await deliverEmailViaProvider({
      to: recipients,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html,
      replyTo:
        normalizedPayload.shopEmail && isValidEmailAddress(normalizedPayload.shopEmail)
          ? normalizedPayload.shopEmail
          : undefined
    });

    if (!delivery) {
      const result: EmailSendResult = {
        sent: false,
        configured: false,
        reason: 'Email delivery credentials are not configured yet on the server.'
      };
      sendJson(res, 200, result);
      return;
    }

    const result: EmailSendResult = {
      sent: true,
      configured: true,
      provider: delivery.provider,
      recipientEmail: normalizedPayload.customerEmail || undefined,
      ownerNotified:
        normalizedPayload.emailType === 'booking_received' && Boolean(ownerNotifyEmail)
    };
    sendJson(res, 200, result);
  } catch (err) {
    sendJson(res, 502, {
      error: err instanceof Error ? err.message : 'Unable to send confirmation email.'
    });
  }
}
