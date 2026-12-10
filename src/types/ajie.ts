export type DressCategory =
  | 'The Chic Collection'
  | 'The Romantic Collection'
  | 'The Elegance Collection'
  | 'The Luxe Collection'
  | 'The Dainty Collection';

export type DressStatus = 'available' | 'unavailable' | 'maintenance' | 'archived';

export type BookingStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Picked Up'
  | 'Returned'
  | 'Cancelled'
  | 'Rejected';

export type PaymentStatus =
  | 'Unpaid'
  | 'Down Payment Submitted'
  | 'Down Payment Verified'
  | 'Balance Paid'
  | 'Deposit Collected'
  | 'Refunded';

export type PaymentType =
  | 'down_payment'
  | 'rental_balance'
  | 'security_deposit'
  | 'deposit_refund';

export type PaymentRecordStatus = 'Submitted' | 'Verified' | 'Rejected' | 'Refunded';

export type BlockType =
  | 'pending_hold'
  | 'confirmed_booking'
  | 'maintenance'
  | 'personal_use';

export type FulfillmentMethod = 'pickup' | 'lalamove';

export interface DressMeasurements {
  bust: string;
  waist: string;
  hips: string;
  length: string;
}

export interface Dress {
  id: string;
  code: string;
  name: string;
  category: DressCategory;
  description: string;
  size: string;
  measurements: DressMeasurements;
  color: string;
  rentalPrice: number;
  downPayment: number;
  securityDeposit: number;
  status: DressStatus;
  featured: boolean;
  photos: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  fullName: string;
  mobileNumber: string;
  email: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Booking {
  id: string;
  bookingRef: string;
  dressId: string;
  dressCode: string;
  dressName: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  customerEmail: string;
  eventDate: string;
  pickupDate: string;
  returnDate: string;
  rentalPrice: number;
  requiredDownPayment: number;
  securityDeposit: number;
  verifiedDownPayment: number;
  balancePaid: number;
  remainingBalance: number;
  depositCollected: number;
  depositRefunded: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  preferredPaymentMethod: string;
  submittedDownPayment: number;
  paymentReference: string;
  paymentProofUrl: string;
  customerNotes: string;
  adminNotes: string;
  cancellationReason: string;
  holdExpiresAt: string;
  fulfillmentMethod?: FulfillmentMethod;
  deliveryAddress?: string;
  deliveryNotes?: string;
  contractAccepted?: boolean;
  contractSignedName?: string;
  contractSignedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  bookingId: string;
  bookingRef: string;
  customerId: string;
  customerName: string;
  dressId: string;
  dressName: string;
  paymentType: PaymentType;
  method: string;
  amount: number;
  referenceNumber: string;
  proofImageUrl: string;
  status: PaymentRecordStatus;
  notes: string;
  verifiedBy: string;
  verifiedAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AvailabilityBlock {
  id: string;
  dressId: string;
  dressCode: string;
  dressName: string;
  bookingId: string;
  bookingRef: string;
  startDate: string;
  endDate: string;
  eventDate: string;
  blockType: BlockType;
  holdExpiresAt: string;
  reason: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentMethodConfig {
  id: string;
  label: string;
  accountName: string;
  accountNumber: string;
  instructions: string;
}

export interface HowToRentStep {
  step: string;
  title: string;
  description: string;
}

export interface ThingsToKnowContent {
  reservations: string;
  fittingAndSizing: string;
  careAndReturns: string;
}

export interface HomeCopySettings {
  heroEyebrow: string;
  featuredKicker: string;
  featuredHeading: string;
  howToRentKicker: string;
  howToRentHeading: string;
  thingsToKnowKicker: string;
  thingsToKnowHeading: string;
  contactKicker: string;
  contactHeading: string;
}

export interface SiteSettings {
  businessName: string;
  logoUrl?: string;
  heroImageUrl?: string;
  tagline: string;
  subheadline: string;
  location: string;
  address: string;
  mobileNumber: string;
  email: string;
  facebookUrl: string;
  instagramHandle: string;
  tiktokHandle?: string;
  fittingHours: string;
  bookingHoldHours: number;
  paymentMethods: PaymentMethodConfig[];
  howToRent: HowToRentStep[];
  thingsToKnow: ThingsToKnowContent;
  rentalContractTerms?: string;
  homeCopy?: HomeCopySettings;
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'owner' | 'manager';
  createdAt?: unknown;
}

export type PageView =
  | 'home'
  | 'collection'
  | 'dress-detail'
  | 'booking'
  | 'calendar'
  | 'how-to-rent'
  | 'contact'
  | 'admin';
