import { useState } from 'react';
import { ArrowLeft, Calendar, CheckCircle2, Ruler } from 'lucide-react';
import { formatDisplayDate, formatPHP } from '../data/defaults.ts';
import { isBlockCurrentlyActive } from '../services/firestoreService.ts';
import type { AvailabilityBlock, Dress } from '../types/ajie.ts';
import { DressImage } from './DressImage.tsx';

interface DressDetailPageProps {
  dress: Dress;
  blocks: AvailabilityBlock[];
  onBack: () => void;
  onBookNow: (dress: Dress) => void;
  onViewCalendar: (dress: Dress) => void;
}

export function DressDetailPage({
  dress,
  blocks,
  onBack,
  onBookNow,
  onViewCalendar
}: DressDetailPageProps) {
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const activeBlocks = blocks.filter(
    (b) => b.dressId === dress.id && isBlockCurrentlyActive(b)
  );
  const remainingDueOnPickup = Math.max(0, dress.rentalPrice - dress.downPayment);
  const canBook = dress.status === 'available';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.14em] uppercase text-[#5C4D50] hover:text-[#5B0F1F] mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Collection
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left: Photo Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-[3/4] w-full bg-[#F1ECE3] border border-[#5B0F1F]/12 overflow-hidden">
            <DressImage
              src={dress.photos[selectedPhotoIdx] || dress.photos[0]}
              alt={dress.name}
              className="w-full h-full object-cover"
            />
          </div>

          {dress.photos.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {dress.photos.map((photo, idx) => (
                <button
                  key={`${dress.id}-thumb-${idx}`}
                  type="button"
                  onClick={() => setSelectedPhotoIdx(idx)}
                  className={`aspect-[3/4] overflow-hidden border cursor-pointer ${
                    selectedPhotoIdx === idx
                      ? 'border-[#5B0F1F] ring-1 ring-[#5B0F1F]'
                      : 'border-[#5B0F1F]/15 opacity-75 hover:opacity-100'
                  }`}
                >
                  <DressImage
                    src={photo}
                    alt={`${dress.name} view ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase & Specification Module */}
        <div className="lg:col-span-6 bg-white border border-[#5B0F1F]/12 p-7 sm:p-10">
          <div className="flex items-center flex-wrap gap-2 text-xs text-[#5C4D50] mb-3">
            <span className="font-semibold tracking-wider text-[#5B0F1F] tabular-nums">
              {dress.code}
            </span>
            <span aria-hidden="true">·</span>
            <span>{dress.category}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-medium ${
                canBook ? 'text-[#166534]' : 'text-[#991B1B]'
              }`}
            >
              {dress.status === 'available'
                ? 'Available for Rental'
                : dress.status === 'maintenance'
                ? 'In Maintenance'
                : 'Currently Unavailable'}
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#221719] mb-4">
            {dress.name}
          </h1>

          <p className="text-sm sm:text-base text-[#5C4D50] leading-relaxed mb-8">
            {dress.description}
          </p>

          {/* Pricing Breakdown */}
          <div className="border-y border-[#5B0F1F]/12 py-6 mb-8 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-[#5C4D50]">Rental Price</span>
              <span className="text-2xl font-semibold text-[#5B0F1F] tabular-nums">
                {formatPHP(dress.rentalPrice)}
              </span>
            </div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-[#5C4D50]">Required Reservation Down Payment</span>
              <span className="font-medium text-[#221719] tabular-nums">
                {formatPHP(dress.downPayment)}
              </span>
            </div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-[#5C4D50]">Remaining Rental Balance (Due on Pickup)</span>
              <span className="font-medium text-[#221719] tabular-nums">
                {formatPHP(remainingDueOnPickup)}
              </span>
            </div>
            <div className="flex items-baseline justify-between text-sm pt-2 border-t border-[#5B0F1F]/8">
              <span className="text-[#5C4D50]">
                Refundable Security Deposit (Collected on Pickup)
              </span>
              <span className="font-medium text-[#9A7544] tabular-nums">
                {formatPHP(dress.securityDeposit)}
              </span>
            </div>
          </div>

          {/* Measurements */}
          <div className="mb-8">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#5B0F1F] font-semibold mb-4">
              <Ruler className="w-4 h-4" />
              <span>Size &amp; Garment Measurements</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-[#F8F5EF] border border-[#5B0F1F]/10 p-4 text-sm">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Size</p>
                <p className="font-medium text-[#221719] mt-0.5">{dress.size}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Color</p>
                <p className="font-medium text-[#221719] mt-0.5">{dress.color}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Bust</p>
                <p className="font-medium text-[#221719] tabular-nums mt-0.5">
                  {dress.measurements.bust}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Waist</p>
                <p className="font-medium text-[#221719] tabular-nums mt-0.5">
                  {dress.measurements.waist}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Hips</p>
                <p className="font-medium text-[#221719] tabular-nums mt-0.5">
                  {dress.measurements.hips}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#5C4D50]">Length</p>
                <p className="font-medium text-[#221719] tabular-nums mt-0.5">
                  {dress.measurements.length}
                </p>
              </div>
            </div>
          </div>

          {/* Reserved / Held Dates Summary */}
          <div className="mb-8">
            <p className="text-xs uppercase tracking-[0.14em] text-[#5B0F1F] font-semibold mb-3">
              Upcoming Reserved &amp; Held Dates
            </p>
            {activeBlocks.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-[#166534]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>No upcoming blocked dates — open for reservation.</span>
              </div>
            ) : (
              <ul className="space-y-2 text-sm text-[#5C4D50]">
                {activeBlocks.map((blk) => (
                  <li
                    key={blk.id}
                    className="flex items-center justify-between gap-3 py-1.5 border-b border-[#5B0F1F]/8 tabular-nums"
                  >
                    <span>
                      {formatDisplayDate(blk.startDate)} – {formatDisplayDate(blk.endDate)}
                    </span>
                    <span className="text-xs font-medium text-[#5B0F1F]">
                      {blk.blockType === 'pending_hold'
                        ? 'Temporary Hold'
                        : blk.blockType === 'confirmed_booking'
                        ? 'Confirmed Reservation'
                        : blk.reason || 'Unavailable'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled={!canBook}
              onClick={() => onBookNow(dress)}
              className={`flex-1 py-3.5 px-6 text-xs font-medium tracking-[0.14em] uppercase transition-colors ${
                canBook
                  ? 'bg-[#5B0F1F] text-[#F8F5EF] hover:bg-[#430A16] cursor-pointer'
                  : 'bg-[#E8D7D1]/60 text-[#5C4D50] cursor-not-allowed'
              }`}
            >
              {canBook ? 'Book This Dress' : 'Unavailable for Booking'}
            </button>
            <button
              type="button"
              onClick={() => onViewCalendar(dress)}
              className="inline-flex items-center justify-center gap-2 py-3.5 px-6 border border-[#5B0F1F]/30 text-[#5B0F1F] text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#F8F5EF] transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              Availability Calendar
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
