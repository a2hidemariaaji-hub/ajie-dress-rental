import type { IncomingMessage, ServerResponse } from 'http';
import { handleBookingEmailRequest } from '../server/bookingEmailService.ts';

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
): Promise<void> {
  await handleBookingEmailRequest(req, res);
}
