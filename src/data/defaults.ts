import type { Dress, DressCategory, HomeCopySettings, SiteSettings } from '../types/ajie.ts';

export const HERO_ATELIER_IMAGE = '/src/assets/images/hero_ajie_atelier_1796742093952.jpg';

export const DRESS_COLLECTIONS: DressCategory[] = [
  'The Chic Collection',
  'The Romantic Collection',
  'The Elegance Collection',
  'The Luxe Collection',
  'The Dainty Collection'
];

const LEGACY_CATEGORY_MAP: Record<string, DressCategory> = {
  'The Chic Collection': 'The Chic Collection',
  'The Romantic Collection': 'The Romantic Collection',
  'The Elegance Collection': 'The Elegance Collection',
  'The Luxe Collection': 'The Luxe Collection',
  'The Dainty Collection': 'The Dainty Collection',
  'Evening Gown': 'The Chic Collection',
  'Cocktail & Midi': 'The Romantic Collection',
  'Vietnamese Ao Dai': 'The Elegance Collection',
  'Bridal & Reception': 'The Luxe Collection',
  'Debut & Prom': 'The Dainty Collection'
};

export function normalizeDressCategory(category?: string): DressCategory {
  if (category && LEGACY_CATEGORY_MAP[category]) {
    return LEGACY_CATEGORY_MAP[category];
  }
  return 'The Chic Collection';
}

export const DEFAULT_HOME_COPY: HomeCopySettings = {
  heroEyebrow: 'Taytay, Rizal, Philippines',
  featuredKicker: 'Curated Atelier Pieces',
  featuredHeading: 'Featured Dress Collection',
  howToRentKicker: 'Atelier Process',
  howToRentHeading: 'How to Rent with AJIÉ',
  thingsToKnowKicker: 'Rental Etiquette',
  thingsToKnowHeading: 'A Few Things to Know',
  contactKicker: 'Visit or Message Us',
  contactHeading: 'Appointments & Inquiries'
};

export const DEFAULT_RENTAL_CONTRACT_TERMS = `1. RESERVATION & DOWN PAYMENT: A booking is considered Confirmed only upon verification of the required reservation down payment by AJIÉ Dress Rental. Pending reservation holds expire automatically if down payment is not verified within the specified hold window. Down payments are strictly non-refundable and non-transferable once dates are locked.
2. PICKUP, REMAINING BALANCE & SECURITY DEPOSIT: The remaining rental balance and a separate refundable security deposit must be settled in full on or before dress pickup. A valid government-issued ID may be presented for verification on pickup day.
3. GARMENT CARE & PROHIBITED ALTERATIONS: The Client agrees to handle the rented garment with utmost care. Cutting, gluing, ironing directly on delicate silk/beading, using double-sided tape directly on silk/lace, or making any permanent alterations is strictly prohibited. Do not wash, dry-clean, or bleach the garment; normal cleaning is handled by AJIÉ.
4. RETURN SCHEDULE & LATE FEES: The dress (including all included accessories, belt, garment bag, and hanger) must be returned on the agreed Return Date. Late returns without prior written approval will incur a daily late fee of ₱500 per day, deductible from the security deposit.
5. DAMAGE, STAINS & LOSS: The refundable security deposit will be returned upon inspection on the Return Date if the dress is returned in good condition. Repair costs for tears, cigarette burns, stubborn makeup/ink/wine stains, missing beads, or damaged zippers will be deducted from the security deposit; if repair or replacement exceeds the deposit, the Client agrees to pay the difference.
6. CANCELLATIONS & RESCHEDULING: Cancellations forfeit the reservation down payment. One-time rescheduling is subject to dress availability and at least 7 days advance notice before the original pickup date.`;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  businessName: 'AJIÉ',
  logoUrl: '',
  homeCopy: DEFAULT_HOME_COPY,
  tagline: 'Your Special Day, Your Perfect Dress.',
  subheadline:
    'A home-based Vietnamese dress rental atelier in Taytay, Rizal, offering curated silk gowns, bespoke Ao Dai, and timeless evening silhouettes by appointment.',
  location: 'Taytay, Rizal, Philippines',
  address: 'Private Home Atelier, Brgy. San Juan, Taytay, Rizal (Exact pin shared upon appointment confirmation)',
  mobileNumber: '+63 917 555 0198',
  email: 'atelier@ajiedressrental.ph',
  facebookUrl: 'https://facebook.com/ajiedressrental',
  instagramHandle: '@ajiedress_rental',
  tiktokHandle: '@aji.dress.rental',
  fittingHours: 'Tuesday to Sunday, 10:00 AM – 6:00 PM (Strictly by appointment)',
  bookingHoldHours: 24,
  paymentMethods: [
    {
      id: 'gcash',
      label: 'GCash',
      accountName: 'AJIÉ Dress Rental',
      accountNumber: '0917 555 0198',
      instructions: 'Send your down payment and enter the 13-digit GCash reference number below.'
    },
    {
      id: 'bpi',
      label: 'BPI Bank Transfer',
      accountName: 'AJIÉ Atelier',
      accountNumber: '3189-1042-88 (InstaPay / PESONet)',
      instructions: 'Transfer the reservation down payment and upload or paste your bank reference.'
    },
    {
      id: 'maya',
      label: 'Maya',
      accountName: 'AJIÉ Dress Rental',
      accountNumber: '0917 555 0198',
      instructions: 'Include your full name and dress code in the Maya transfer note.'
    },
    {
      id: 'bdo',
      label: 'BDO Unibank',
      accountName: 'AJIÉ Atelier',
      accountNumber: '0048-2019-7731',
      instructions: 'Keep a screenshot of your transfer confirmation for verification.'
    },
    {
      id: 'cash_fitting',
      label: 'Cash on Fitting / Pickup',
      accountName: 'Taytay Home Atelier',
      accountNumber: 'In-Person Settlement',
      instructions: 'Reserve temporarily while arranging an in-person fitting. Down payment is still required prior to final booking confirmation.'
    }
  ],
  howToRent: [
    {
      step: '01',
      title: 'Select Your Dress & Dates',
      description:
        'Explore our curated collection, review exact garment measurements, and check the live availability calendar for your event, pickup, and return schedule.'
    },
    {
      step: '02',
      title: 'Submit Request & Down Payment',
      description:
        'Complete the reservation form and send the dress-specific down payment via GCash, bank transfer, or Maya. Pending requests hold your dates temporarily for 24 hours.'
    },
    {
      step: '03',
      title: 'Atelier Verification & Fitting',
      description:
        'Once AJIÉ verifies your details, availability, and payment reference, your booking status changes to Confirmed and private fitting appointments are arranged.'
    },
    {
      step: '04',
      title: 'Pickup, Remaining Balance & Return',
      description:
        'Settle the remaining rental balance and refundable security deposit on pickup day. Return the garment on the scheduled date for deposit inspection and refund.'
    }
  ],
  thingsToKnow: {
    reservations:
      'All bookings are subject to dress and date availability. A reservation is confirmed only after AJIÉ verifies the details and payment.',
    fittingAndSizing:
      'Please review the measurements and ask questions before booking. Fitting arrangements are by appointment.',
    careAndReturns:
      'Please follow the agreed pickup and return schedule and handle each dress with care. Full rental terms will be shared before confirmation.'
  },
  rentalContractTerms: DEFAULT_RENTAL_CONTRACT_TERMS
};

export const STARTER_DRESSES: Dress[] = [
  {
    id: 'aj-001-camellia-silk',
    code: 'AJ-001',
    name: 'Camellia Bias Silk Gown',
    category: 'The Chic Collection',
    description:
      'Cut on the bias from luminous ivory-champagne mulberry silk charmeuse, featuring a soft cowl back finished with delicate covered pearl buttons and an effortless puddle train.',
    size: 'Small (US 2–4)',
    measurements: {
      bust: '32–34 in',
      waist: '25–26 in',
      hips: '35–36 in',
      length: '58 in (shoulder to hem)'
    },
    color: 'Ivory Champagne',
    rentalPrice: 3200,
    downPayment: 1200,
    securityDeposit: 1500,
    status: 'available',
    featured: true,
    photos: ['/src/assets/images/dress_camellia_silk_1796742093374.jpg']
  },
  {
    id: 'aj-002-hue-burgundy-aodai',
    code: 'AJ-002',
    name: 'Huế Heritage Silk Ao Dai',
    category: 'The Elegance Collection',
    description:
      'A refined modern Vietnamese Ao Dai tailored in deep burgundy silk jacquard with antique-gold botanical hand embroidery along the bodice and cuffs, paired with flowing ivory silk trousers.',
    size: 'Medium (US 6)',
    measurements: {
      bust: '34–35 in',
      waist: '27–28 in',
      hips: '37–38 in',
      length: '54 in (ao dai tunic)'
    },
    color: 'Burgundy & Ivory',
    rentalPrice: 2800,
    downPayment: 1000,
    securityDeposit: 1500,
    status: 'available',
    featured: true,
    photos: ['/src/assets/images/dress_burgundy_aodai_1796742093322.jpg']
  },
  {
    id: 'aj-003-marquise-velvet',
    code: 'AJ-003',
    name: 'Marquise Burgundy Velvet Gown',
    category: 'The Luxe Collection',
    description:
      'Sculpted off-shoulder corset bodice in plush wine-burgundy silk velvet flowing into a structured A-line skirt. Ideal for black-tie receptions, formal galas, and evening weddings.',
    size: 'Small–Medium (US 4–6)',
    measurements: {
      bust: '33–35 in',
      waist: '26–27 in',
      hips: 'Free / A-Line',
      length: '60 in (floor length)'
    },
    color: 'Deep Burgundy',
    rentalPrice: 3800,
    downPayment: 1500,
    securityDeposit: 2000,
    status: 'available',
    featured: true,
    photos: ['/src/assets/images/dress_marquise_velvet_1796742095418.jpg']
  },
  {
    id: 'aj-004-blush-chantilly',
    code: 'AJ-004',
    name: 'Aurelia Blush Chantilly Midi',
    category: 'The Romantic Collection',
    description:
      'Romantic French Chantilly lace layered over whisper-soft blush nude silk organza with a gently boned sweetheart bustier and airy tea-length skirt.',
    size: 'Extra Small–Small (US 0–2)',
    measurements: {
      bust: '31–32 in',
      waist: '24–25 in',
      hips: 'Free / Flared',
      length: '46 in (tea length)'
    },
    color: 'Blush Nude',
    rentalPrice: 2400,
    downPayment: 900,
    securityDeposit: 1200,
    status: 'available',
    featured: true,
    photos: ['/src/assets/images/dress_blush_lace_1796742094898.jpg']
  },
  {
    id: 'aj-005-celeste-antique-gold',
    code: 'AJ-005',
    name: 'Céleste Antique Gold Column Gown',
    category: 'The Dainty Collection',
    description:
      'Hand-beaded botanical motif in antique gold glass seed beads over sheer silk tulle with full embroidered illusion sleeves and a sleek column silhouette.',
    size: 'Medium–Large (US 8)',
    measurements: {
      bust: '36–37 in',
      waist: '29–30 in',
      hips: '39–40 in',
      length: '59 in (with sweep train)'
    },
    color: 'Antique Gold',
    rentalPrice: 4200,
    downPayment: 1800,
    securityDeposit: 2500,
    status: 'available',
    featured: true,
    photos: ['/src/assets/images/dress_antique_gold_1796742095448.jpg']
  }
];

export function formatPHP(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  })}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateBookingRef(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `AJ-${y}${m}${d}-${rand}`;
}

export function generateDocId(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).substring(2, 8);
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
