import { formatPHP } from '../data/defaults.ts';
import type { Dress } from '../types/ajie.ts';
import { DressImage } from './DressImage.tsx';

interface DressCardProps {
  dress: Dress;
  onViewDetails: (dress: Dress) => void;
  onBookNow: (dress: Dress) => void;
}

const STATUS_LABELS: Record<Dress['status'], { label: string; colorClass: string }> = {
  available: { label: 'Available', colorClass: 'text-[#166534]' },
  unavailable: { label: 'Unavailable', colorClass: 'text-[#991B1B]' },
  maintenance: { label: 'In Maintenance', colorClass: 'text-[#92400E]' },
  archived: { label: 'Archived', colorClass: 'text-[#5C4D50]' }
};

export function DressCard({ dress, onViewDetails, onBookNow }: DressCardProps) {
  const statusMeta = STATUS_LABELS[dress.status] || STATUS_LABELS.available;
  const canBook = dress.status === 'available';

  return (
    <article className="bg-white border border-[#5B0F1F]/12 flex flex-col group transition-transform duration-200 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onViewDetails(dress)}
        className="aspect-[3/4] w-full overflow-hidden bg-[#F1ECE3] cursor-pointer text-left"
      >
        <DressImage
          src={dress.photos[0]}
          alt={dress.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </button>

      <div className="p-5 sm:p-6 flex flex-col flex-1">
        {/* Zero-pill unboxed metadata */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#5C4D50] mb-2">
          <span className="font-medium tracking-wider text-[#5B0F1F] tabular-nums">{dress.code}</span>
          <span aria-hidden="true">·</span>
          <span>{dress.category}</span>
          <span aria-hidden="true">·</span>
          <span className={`font-medium ${statusMeta.colorClass}`}>{statusMeta.label}</span>
        </div>

        <h3 className="font-display text-2xl font-medium text-[#221719] leading-snug mb-2">
          {dress.name}
        </h3>

        <p className="text-xs text-[#5C4D50] mb-3">
          {dress.size} <span aria-hidden="true">·</span> {dress.color}
        </p>

        <p className="text-sm text-[#5C4D50] leading-relaxed line-clamp-2 mb-5 flex-1">
          {dress.description}
        </p>

        <div className="border-t border-[#5B0F1F]/10 pt-4 mb-5 flex items-baseline justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#5C4D50]">Rental</p>
            <p className="text-lg font-semibold text-[#5B0F1F] tabular-nums">
              {formatPHP(dress.rentalPrice)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#5C4D50]">
              Security Deposit
            </p>
            <p className="text-sm font-medium text-[#221719] tabular-nums">
              {formatPHP(dress.securityDeposit)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onViewDetails(dress)}
            className="px-4 py-2.5 border border-[#5B0F1F]/25 text-[#5B0F1F] text-xs font-medium tracking-[0.1em] uppercase whitespace-nowrap hover:bg-[#F8F5EF] transition-colors cursor-pointer"
          >
            View Details
          </button>
          <button
            type="button"
            disabled={!canBook}
            onClick={() => onBookNow(dress)}
            className={`px-4 py-2.5 text-xs font-medium tracking-[0.1em] uppercase whitespace-nowrap transition-colors ${
              canBook
                ? 'bg-[#5B0F1F] text-[#F8F5EF] hover:bg-[#430A16] cursor-pointer'
                : 'bg-[#E8D7D1]/60 text-[#5C4D50] cursor-not-allowed'
            }`}
          >
            {canBook ? 'Book Now' : statusMeta.label}
          </button>
        </div>
      </div>
    </article>
  );
}
