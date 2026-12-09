import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, ShieldAlert } from 'lucide-react';
import { formatDisplayDate, todayISO } from '../data/defaults.ts';
import { isBlockCurrentlyActive } from '../services/firestoreService.ts';
import type { AvailabilityBlock, Dress, SiteSettings } from '../types/ajie.ts';

interface AvailabilityCalendarPageProps {
  dresses: Dress[];
  blocks: AvailabilityBlock[];
  settings: SiteSettings;
  initialDressId?: string;
  onBookWithDates: (dress: Dress, eventDate: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toISODate(year: number, monthIdx: number, day: number): string {
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function AvailabilityCalendarPage({
  dresses,
  blocks,
  settings,
  initialDressId,
  onBookWithDates
}: AvailabilityCalendarPageProps) {
  const activeDresses = useMemo(
    () => dresses.filter((d) => d.status !== 'archived'),
    [dresses]
  );

  const [selectedDressId, setSelectedDressId] = useState<string>(
    initialDressId && activeDresses.some((d) => d.id === initialDressId)
      ? initialDressId
      : activeDresses[0]?.id || ''
  );

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [pickedDate, setPickedDate] = useState<string>('');

  const selectedDress = activeDresses.find((d) => d.id === selectedDressId) || null;
  const todayStr = todayISO();

  const activeDressBlocks = useMemo(() => {
    const nowMs = Date.now();
    return blocks.filter(
      (b) => b.dressId === selectedDressId && isBlockCurrentlyActive(b, nowMs)
    );
  }, [blocks, selectedDressId]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-PH', {
    month: 'long',
    year: 'numeric'
  });

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const getBlockForDay = (isoDate: string): AvailabilityBlock | undefined => {
    return activeDressBlocks.find((b) => isoDate >= b.startDate && isoDate <= b.endDate);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
      <div className="max-w-2xl mb-10">
        <p className="text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium mb-2">
          Live Schedule
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#5B0F1F] mb-3">
          Availability Calendar
        </h1>
        <p className="text-sm sm:text-base text-[#5C4D50] leading-relaxed">
          Select a dress to inspect confirmed reservations, temporary {settings.bookingHoldHours}-hour
          pending holds, and maintenance blocks. Click any available future date to start a booking.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Dress Selector & Legend */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-[#5B0F1F]/12 p-6">
            <label
              htmlFor="calendar-dress-select"
              className="block text-xs uppercase tracking-[0.14em] text-[#5B0F1F] font-semibold mb-2.5"
            >
              Select Dress
            </label>
            <select
              id="calendar-dress-select"
              value={selectedDressId}
              onChange={(e) => {
                setSelectedDressId(e.target.value);
                setPickedDate('');
              }}
              className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
            >
              {activeDresses.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name} ({d.status === 'available' ? 'Available' : d.status})
                </option>
              ))}
            </select>

            {selectedDress && (
              <div className="mt-5 pt-5 border-t border-[#5B0F1F]/10 text-sm space-y-1.5">
                <p className="font-medium text-[#221719]">{selectedDress.name}</p>
                <p className="text-xs text-[#5C4D50]">
                  {selectedDress.size} · {selectedDress.color}
                </p>
                {selectedDress.status !== 'available' && (
                  <p className="text-xs text-[#991B1B] font-medium pt-1">
                    Note: This dress is currently marked {selectedDress.status} by the atelier.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#5B0F1F]/12 p-6 space-y-3">
            <p className="text-xs uppercase tracking-[0.14em] text-[#5B0F1F] font-semibold mb-1">
              Calendar Status Key
            </p>
            <div className="flex items-center justify-between text-xs py-1">
              <span className="text-[#221719]">Open for Booking</span>
              <span className="px-2 py-0.5 bg-[#F8F5EF] border border-[#5B0F1F]/15 text-[#166534] font-medium">
                Available
              </span>
            </div>
            <div className="flex items-center justify-between text-xs py-1">
              <span className="text-[#221719]">Verified Reservation</span>
              <span className="px-2 py-0.5 bg-[#5B0F1F] text-[#F8F5EF] font-medium">
                Reserved
              </span>
            </div>
            <div className="flex items-center justify-between text-xs py-1">
              <span className="text-[#221719]">
                Unverified ({settings.bookingHoldHours}h Temporary Hold)
              </span>
              <span className="px-2 py-0.5 bg-[#FEF3C7] border border-[#D97706]/30 text-[#92400E] font-medium">
                Pending Hold
              </span>
            </div>
            <div className="flex items-center justify-between text-xs py-1">
              <span className="text-[#221719]">Atelier Maintenance / Personal</span>
              <span className="px-2 py-0.5 bg-[#E8D7D1] text-[#5B0F1F] font-medium">
                Blocked
              </span>
            </div>
          </div>

          {/* Upcoming Holds & Blocks List */}
          <div className="bg-white border border-[#5B0F1F]/12 p-6">
            <p className="text-xs uppercase tracking-[0.14em] text-[#5B0F1F] font-semibold mb-3">
              Scheduled Holds &amp; Blocks
            </p>
            {activeDressBlocks.length === 0 ? (
              <p className="text-sm text-[#5C4D50]">
                No upcoming bookings or blocks for this piece.
              </p>
            ) : (
              <ul className="space-y-3">
                {activeDressBlocks.map((blk) => (
                  <li
                    key={blk.id}
                    className="border-b border-[#5B0F1F]/10 pb-2.5 last:border-b-0 last:pb-0 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 font-medium text-[#221719] tabular-nums">
                      <span>
                        {formatDisplayDate(blk.startDate)} – {formatDisplayDate(blk.endDate)}
                      </span>
                      <span className="text-[#5B0F1F]">
                        {blk.blockType === 'confirmed_booking'
                          ? 'Reserved'
                          : blk.blockType === 'pending_hold'
                          ? 'Pending Hold'
                          : blk.reason || 'Blocked'}
                      </span>
                    </div>
                    {blk.blockType === 'pending_hold' && blk.holdExpiresAt && (
                      <p className="text-[11px] text-[#92400E] flex items-center gap-1 mt-1 tabular-nums">
                        <Clock className="w-3 h-3 shrink-0" />
                        Hold expires{' '}
                        {new Date(blk.holdExpiresAt).toLocaleString('en-PH', {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit'
                        })}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Monthly Grid */}
        <div className="lg:col-span-8 bg-white border border-[#5B0F1F]/12 p-5 sm:p-8">
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="font-display text-2xl sm:text-3xl text-[#5B0F1F]">{monthLabel}</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="p-2 border border-[#5B0F1F]/20 text-[#5B0F1F] hover:bg-[#F8F5EF] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="p-2 border border-[#5B0F1F]/20 text-[#5B0F1F] hover:bg-[#F8F5EF] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-center text-[11px] uppercase tracking-[0.14em] text-[#5C4D50] font-medium py-2"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[68px] sm:min-h-[82px]" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const iso = toISODate(viewYear, viewMonth, dayNum);
              const isPast = iso < todayStr;
              const block = getBlockForDay(iso);
              const isDressClosed = selectedDress ? selectedDress.status !== 'available' : true;
              const isUnavailable = isPast || Boolean(block) || isDressClosed;
              const isSelected = pickedDate === iso;

              let cellStyle =
                'bg-[#F8F5EF]/70 border-[#5B0F1F]/12 text-[#221719] hover:border-[#5B0F1F] cursor-pointer';
              let statusText = 'Open';

              if (block) {
                if (block.blockType === 'confirmed_booking') {
                  cellStyle = 'bg-[#5B0F1F] border-[#5B0F1F] text-[#F8F5EF] cursor-not-allowed';
                  statusText = 'Reserved';
                } else if (block.blockType === 'pending_hold') {
                  cellStyle =
                    'bg-[#FEF3C7] border-[#D97706]/40 text-[#92400E] cursor-not-allowed';
                  statusText = 'Hold';
                } else {
                  cellStyle =
                    'bg-[#E8D7D1] border-[#5B0F1F]/20 text-[#5B0F1F] cursor-not-allowed';
                  statusText = 'Blocked';
                }
              } else if (isPast) {
                cellStyle =
                  'bg-[#F1ECE3]/50 border-transparent text-[#5C4D50]/50 cursor-not-allowed';
                statusText = 'Past';
              } else if (isDressClosed) {
                cellStyle =
                  'bg-[#F1ECE3]/80 border-[#5B0F1F]/10 text-[#5C4D50] cursor-not-allowed';
                statusText = 'Closed';
              } else if (isSelected) {
                cellStyle =
                  'bg-[#5B0F1F]/10 border-[#5B0F1F] ring-1 ring-[#5B0F1F] text-[#5B0F1F] cursor-pointer';
                statusText = 'Selected';
              }

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={isUnavailable}
                  onClick={() => setPickedDate(iso)}
                  className={`min-h-[68px] sm:min-h-[82px] p-1.5 sm:p-2 border text-left flex flex-col justify-between transition-colors ${cellStyle}`}
                >
                  <span className="text-xs sm:text-sm font-medium tabular-nums">{dayNum}</span>
                  <span className="text-[10px] sm:text-[11px] font-medium truncate">
                    {statusText}
                  </span>
                </button>
              );
            })}
          </div>

          {pickedDate && selectedDress && selectedDress.status === 'available' && (
            <div className="mt-6 pt-6 border-t border-[#5B0F1F]/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-[#9A7544] font-medium">
                  Selected Event Date
                </p>
                <p className="text-base font-medium text-[#221719] tabular-nums">
                  {formatDisplayDate(pickedDate)} · {selectedDress.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onBookWithDates(selectedDress, pickedDate)}
                className="px-6 py-3 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.14em] uppercase whitespace-nowrap hover:bg-[#430A16] cursor-pointer"
              >
                Proceed to Booking Form
              </button>
            </div>
          )}

          {selectedDress && selectedDress.status !== 'available' && (
            <div className="mt-6 p-4 bg-[#F8F5EF] border border-[#5B0F1F]/15 flex items-center gap-3 text-sm text-[#5B0F1F]">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                This garment is currently marked as {selectedDress.status} and cannot accept new
                date reservations.
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
