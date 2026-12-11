import React, { useMemo, useState } from 'react';
import { Lock, RotateCcw, Trash2 } from 'lucide-react';
import { formatDisplayDate, todayISO } from '../../data/defaults.ts';
import {
  createManualAvailabilityBlock,
  findConflictingBlocks,
  isBlockCurrentlyActive,
  releaseAvailabilityBlocks,
  removeAvailabilityBlock
} from '../../services/firestoreService.ts';
import type { AvailabilityBlock, Booking, Dress } from '../../types/ajie.ts';

interface AdminCalendarTabProps {
  dresses: Dress[];
  blocks: AvailabilityBlock[];
  bookings: Booking[];
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function AdminCalendarTab({
  dresses,
  blocks,
  bookings,
  onRefresh,
  onNotify
}: AdminCalendarTabProps) {
  const activeDresses = useMemo(() => dresses.filter((d) => d.status !== 'archived'), [dresses]);
  const [filterDressId, setFilterDressId] = useState('All');

  const [blockDressId, setBlockDressId] = useState(activeDresses[0]?.id || '');
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(todayISO());
  const [blockType, setBlockType] = useState<'maintenance' | 'personal_use'>('maintenance');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const visibleBlocks = useMemo(() => {
    return blocks
      .filter((b) => filterDressId === 'All' || b.dressId === filterDressId)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [blocks, filterDressId]);

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const dress = activeDresses.find((d) => d.id === blockDressId);
    if (!dress) {
      onNotify('error', 'Please select a dress to block.');
      return;
    }
    if (startDate > endDate) {
      onNotify('error', 'Start date must be on or before end date.');
      return;
    }
    const conflicts = findConflictingBlocks(blocks, dress.id, startDate, endDate);
    if (conflicts.length > 0) {
      onNotify(
        'error',
        'Those dates overlap an existing confirmed booking, active hold, or block.'
      );
      return;
    }

    setBusy(true);
    try {
      await createManualAvailabilityBlock({
        dress,
        startDate,
        endDate,
        blockType,
        reason
      });
      await onRefresh();
      setReason('');
      onNotify('success', `Blocked ${dress.code} from ${startDate} to ${endDate}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to block dates.');
    } finally {
      setBusy(false);
    }
  };

  const bookingsById = useMemo(() => {
    const map = new Map<string, Booking>();
    for (const b of bookings) map.set(b.id, b);
    return map;
  }, [bookings]);

  const staleBlocks = useMemo(() => {
    return blocks.filter((blk) => {
      if (!blk.bookingId) return false;
      const linked = bookingsById.get(blk.bookingId);
      return (
        !linked ||
        linked.status === 'Returned' ||
        linked.status === 'Cancelled' ||
        linked.status === 'Rejected'
      );
    });
  }, [blocks, bookingsById]);

  const handleRemoveBlock = async (blk: AvailabilityBlock) => {
    setBusy(true);
    try {
      await removeAvailabilityBlock(blk.id);
      await onRefresh();
      onNotify('success', 'Calendar block removed and dates released.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to remove block.');
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseAllStale = async () => {
    if (staleBlocks.length === 0) return;
    setBusy(true);
    try {
      await releaseAvailabilityBlocks(staleBlocks.map((b) => b.id));
      await onRefresh();
      onNotify('success', `Released ${staleBlocks.length} returned/closed calendar block(s).`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to release dates.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Manual Date Block Form */}
      <form
        onSubmit={handleCreateBlock}
        className="lg:col-span-4 bg-white border border-[#5B0F1F]/12 p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#5B0F1F] font-semibold">
          <Lock className="w-4 h-4" />
          <span>Manually Block Dates</span>
        </div>
        <p className="text-xs text-[#5C4D50] leading-relaxed">
          Reserve dates for dry-cleaning, garment maintenance, or personal atelier use. Double
          bookings are automatically prevented.
        </p>

        <div>
          <label className="block text-xs text-[#5C4D50] mb-1">Dress *</label>
          <select
            value={blockDressId}
            onChange={(e) => setBlockDressId(e.target.value)}
            className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
          >
            {activeDresses.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-[#5C4D50] mb-1">Start Date *</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-[#5C4D50] mb-1">End Date *</label>
            <input
              type="date"
              required
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#5C4D50] mb-1">Block Type</label>
          <select
            value={blockType}
            onChange={(e) => setBlockType(e.target.value as 'maintenance' | 'personal_use')}
            className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
          >
            <option value="maintenance">Maintenance / Dry Cleaning</option>
            <option value="personal_use">Personal / Rental Use</option>
          </select>
        </div>

        <div>
          <label className="block text-xs text-[#5C4D50] mb-1">Public Label / Note</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Dry Cleaning & Beadwork Check"
            className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={busy || activeDresses.length === 0}
          className="w-full py-2.5 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.12em] uppercase cursor-pointer"
        >
          {busy ? 'Saving...' : 'Block Selected Dates'}
        </button>
      </form>

      {/* Right: All Reserved & Blocked Dates */}
      <div className="lg:col-span-8 bg-white border border-[#5B0F1F]/12 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display text-2xl text-[#5B0F1F]">
            Reserved &amp; Blocked Dates by Dress
          </h3>
          <select
            value={filterDressId}
            onChange={(e) => setFilterDressId(e.target.value)}
            aria-label="Filter blocks by dress"
            className="bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
          >
            <option value="All">All Dresses</option>
            {activeDresses.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
        </div>

        {staleBlocks.length > 0 && (
          <div className="bg-[#FEF3C7] border border-[#D97706]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#92400E]">
              <strong>{staleBlocks.length}</strong> calendar block(s) belong to bookings already
              marked <strong>Returned</strong>, <strong>Cancelled</strong>, or{' '}
              <strong>Rejected</strong>. Release them so those dates open back up.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleReleaseAllStale}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium uppercase tracking-wider shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Release Returned Dates
            </button>
          </div>
        )}

        {visibleBlocks.length === 0 ? (
          <p className="text-sm text-[#5C4D50] py-6">No calendar blocks recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#5B0F1F]/12 text-[11px] uppercase tracking-[0.12em] text-[#5C4D50]">
                  <th className="py-2.5 px-3 font-medium">Dress</th>
                  <th className="py-2.5 px-3 font-medium">Dates</th>
                  <th className="py-2.5 px-3 font-medium">Type</th>
                  <th className="py-2.5 px-3 font-medium">Reference / Label</th>
                  <th className="py-2.5 px-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#5B0F1F]/10">
                {visibleBlocks.map((blk) => {
                  const active = isBlockCurrentlyActive(blk);
                  const linkedBooking = blk.bookingId ? bookingsById.get(blk.bookingId) : undefined;
                  const isClosedBooking =
                    Boolean(blk.bookingId) &&
                    (!linkedBooking ||
                      linkedBooking.status === 'Returned' ||
                      linkedBooking.status === 'Cancelled' ||
                      linkedBooking.status === 'Rejected');
                  const canRemove =
                    blk.blockType === 'maintenance' ||
                    blk.blockType === 'personal_use' ||
                    !active ||
                    isClosedBooking;

                  return (
                    <tr key={blk.id}>
                      <td className="py-3 px-3">
                        <span className="font-medium text-[#5B0F1F] tabular-nums">
                          {blk.dressCode}
                        </span>{' '}
                        <span className="text-xs text-[#5C4D50]">{blk.dressName}</span>
                      </td>
                      <td className="py-3 px-3 text-xs tabular-nums whitespace-nowrap">
                        {formatDisplayDate(blk.startDate)} – {formatDisplayDate(blk.endDate)}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        {isClosedBooking
                          ? `Reserved (${linkedBooking ? linkedBooking.status : 'Closed'})`
                          : blk.blockType === 'confirmed_booking'
                          ? 'Confirmed Booking'
                          : blk.blockType === 'pending_hold'
                          ? active
                            ? 'Pending Hold (Active)'
                            : 'Pending Hold (Expired)'
                          : blk.blockType === 'maintenance'
                          ? 'Maintenance'
                          : 'Rental Use'}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#5C4D50]">
                        {blk.bookingRef || blk.reason}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {canRemove && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemoveBlock(blk)}
                            aria-label="Remove block"
                            title="Release dates back to Available"
                            className="p-1.5 text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
