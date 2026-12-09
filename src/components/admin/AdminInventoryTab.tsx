import React, { useEffect, useState } from 'react';
import { Archive, Edit3, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { DRESS_COLLECTIONS, formatPHP, normalizeDressCategory } from '../../data/defaults.ts';
import { saveDress, seedBoutiqueStarterData } from '../../services/firestoreService.ts';
import type { Dress, DressCategory, DressStatus } from '../../types/ajie.ts';
import { compressImageFile } from '../../utils/imageUpload.ts';
import { DressImage } from '../DressImage.tsx';

interface AdminInventoryTabProps {
  dresses: Dress[];
  dressesExistInDb: boolean;
  openAddTrigger?: boolean;
  onConsumeAddTrigger?: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

const CATEGORIES: DressCategory[] = DRESS_COLLECTIONS;

const emptyForm = (): Omit<Dress, 'id'> => ({
  code: '',
  name: '',
  category: 'The Chic Collection',
  description: '',
  size: 'Small (US 2–4)',
  measurements: { bust: '32–34 in', waist: '25–26 in', hips: '35–36 in', length: '58 in' },
  color: '',
  rentalPrice: 3000,
  downPayment: 1000,
  securityDeposit: 1500,
  status: 'available',
  featured: true,
  photos: []
});

export function AdminInventoryTab({
  dresses,
  dressesExistInDb,
  openAddTrigger = false,
  onConsumeAddTrigger,
  onRefresh,
  onNotify
}: AdminInventoryTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<Omit<Dress, 'id'>>(emptyForm());
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const openAddModal = () => {
    setEditingId(null);
    setForm(emptyForm());
    setPhotoUrlInput('');
    setShowModal(true);
  };

  useEffect(() => {
    if (openAddTrigger) {
      setEditingId(null);
      setForm(emptyForm());
      setPhotoUrlInput('');
      setShowModal(true);
      onConsumeAddTrigger?.();
    }
  }, [openAddTrigger, onConsumeAddTrigger]);

  const openEditModal = (dress: Dress) => {
    setEditingId(dress.id);
    setForm({
      code: dress.code,
      name: dress.name,
      category: normalizeDressCategory(dress.category),
      description: dress.description,
      size: dress.size,
      measurements: { ...dress.measurements },
      color: dress.color,
      rentalPrice: dress.rentalPrice,
      downPayment: dress.downPayment,
      securityDeposit: dress.securityDeposit,
      status: dress.status,
      featured: dress.featured,
      photos: [...dress.photos]
    });
    setPhotoUrlInput('');
    setShowModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (form.photos.length >= 4) {
      onNotify('error', 'Maximum of 4 photos per dress.');
      return;
    }
    setUploading(true);
    try {
      const compressed = await compressImageFile(file, 900, 150000);
      setForm((prev) => ({ ...prev, photos: [...prev.photos, compressed] }));
      onNotify('success', 'Dress photo processed and ready.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploading(false);
    }
  };

  const addPhotoUrl = () => {
    const trimmed = photoUrlInput.trim();
    if (!trimmed) return;
    if (form.photos.length >= 4) {
      onNotify('error', 'Maximum of 4 photos per dress.');
      return;
    }
    setForm((prev) => ({ ...prev, photos: [...prev.photos, trimmed] }));
    setPhotoUrlInput('');
  };

  const removePhoto = (idx: number) => {
    setForm((prev) => ({ ...prev, photos: prev.photos.filter((_, i) => i !== idx) }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = form.code.trim().replace(/\s+/g, '-');
    if (!/^[A-Za-z0-9\-_]{2,32}$/.test(cleanedCode)) {
      onNotify(
        'error',
        'Dress code must be 2–32 characters using only letters, numbers, dashes, or underscores (e.g. AJ-006).'
      );
      return;
    }
    const cleanedName = form.name.trim().slice(0, 120);
    if (cleanedName.length < 2) {
      onNotify('error', 'Dress name must be at least 2 characters.');
      return;
    }
    const cleanedSize = form.size.trim().slice(0, 60);
    const cleanedColor = form.color.trim().slice(0, 60);
    const cleanedDescription = form.description.trim().slice(0, 1500);
    if (!cleanedSize || !cleanedColor || !cleanedDescription) {
      onNotify('error', 'Please fill out size, color, and description.');
      return;
    }
    if (form.photos.length === 0) {
      onNotify('error', 'Please upload or add at least one dress photo.');
      return;
    }
    if (form.photos.some((p) => !p || p.length > 180000)) {
      onNotify('error', 'One of the photos exceeds the maximum allowed size. Please re-upload a smaller image.');
      return;
    }
    const rentalPrice = Math.max(0, Number(form.rentalPrice || 0));
    const downPayment = Math.max(0, Number(form.downPayment || 0));
    const securityDeposit = Math.max(0, Number(form.securityDeposit || 0));
    if (downPayment > rentalPrice) {
      onNotify('error', 'Down payment cannot exceed rental price.');
      return;
    }
    setSaving(true);
    try {
      await saveDress(
        {
          ...form,
          code: cleanedCode,
          name: cleanedName,
          category: normalizeDressCategory(form.category),
          size: cleanedSize,
          color: cleanedColor,
          description: cleanedDescription,
          rentalPrice,
          downPayment,
          securityDeposit
        },
        editingId || undefined
      );
      await onRefresh();
      setShowModal(false);
      onNotify('success', editingId ? 'Dress updated.' : 'New dress added to inventory.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save dress.');
    } finally {
      setSaving(false);
    }
  };

  const quickStatusChange = async (dress: Dress, status: DressStatus) => {
    if (!dressesExistInDb) {
      onNotify('error', 'Initialize the starter catalog first before editing statuses.');
      return;
    }
    try {
      const { id, ...rest } = dress;
      await saveDress(
        { ...rest, category: normalizeDressCategory(rest.category), status },
        id
      );
      await onRefresh();
      onNotify('success', `${dress.code} marked as ${status}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleSeedStarter = async () => {
    setSaving(true);
    try {
      await seedBoutiqueStarterData();
      await onRefresh();
      onNotify('success', 'Starter collection of 5 dresses and boutique settings published.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to publish starter catalog.');
    } finally {
      setSaving(false);
    }
  };

  const visibleDresses = dresses.filter((d) =>
    showArchived ? d.status === 'archived' : d.status !== 'archived'
  );

  return (
    <div className="space-y-6">
      {!dressesExistInDb && (
        <div className="bg-[#F1ECE3] border border-[#5B0F1F]/20 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-display text-2xl text-[#5B0F1F]">
              Publish Your Starter Boutique Collection
            </p>
            <p className="text-sm text-[#5C4D50] mt-1">
              Save the 5 curated AJIÉ dresses and default Taytay boutique settings into your live
              database with one click. You can edit or replace them anytime.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSeedStarter}
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.12em] uppercase shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {saving ? 'Publishing...' : 'Publish Starter Collection'}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={`px-4 py-2 text-xs font-medium cursor-pointer ${
              !showArchived
                ? 'bg-[#5B0F1F] text-[#F8F5EF]'
                : 'bg-white border border-[#5B0F1F]/15 text-[#5C4D50]'
            }`}
          >
            Active Inventory
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`px-4 py-2 text-xs font-medium cursor-pointer ${
              showArchived
                ? 'bg-[#5B0F1F] text-[#F8F5EF]'
                : 'bg-white border border-[#5B0F1F]/15 text-[#5C4D50]'
            }`}
          >
            Archived
          </button>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.12em] uppercase cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add New Dress
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleDresses.map((dress) => (
          <div key={dress.id} className="bg-white border border-[#5B0F1F]/12 flex flex-col">
            <div className="aspect-[3/4] w-full bg-[#F1ECE3] overflow-hidden">
              <DressImage
                src={dress.photos[0]}
                alt={dress.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-5 space-y-3 flex-1 flex flex-col">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#5B0F1F] tabular-nums">{dress.code}</span>
                <span className="text-[#5C4D50]">{dress.category}</span>
              </div>

              <h3 className="font-display text-2xl text-[#221719]">{dress.name}</h3>
              <p className="text-xs text-[#5C4D50]">
                {dress.size} · {dress.color}
              </p>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#5B0F1F]/10 text-xs tabular-nums">
                <div>
                  <p className="text-[#5C4D50]">Rental</p>
                  <p className="font-semibold text-[#5B0F1F]">{formatPHP(dress.rentalPrice)}</p>
                </div>
                <div>
                  <p className="text-[#5C4D50]">Down Pmt</p>
                  <p className="font-medium text-[#221719]">{formatPHP(dress.downPayment)}</p>
                </div>
                <div>
                  <p className="text-[#5C4D50]">Deposit</p>
                  <p className="font-medium text-[#9A7544]">{formatPHP(dress.securityDeposit)}</p>
                </div>
              </div>

              <div className="pt-2">
                <label className="block text-[11px] uppercase tracking-wider text-[#5C4D50] mb-1">
                  Availability Status
                </label>
                <select
                  value={dress.status}
                  onChange={(e) => quickStatusChange(dress, e.target.value as DressStatus)}
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs text-[#221719]"
                >
                  <option value="available">Available</option>
                  <option value="unavailable">Unavailable</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <div className="pt-3 mt-auto flex gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(dress)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 border border-[#5B0F1F]/25 text-[#5B0F1F] text-xs font-medium cursor-pointer hover:bg-[#F8F5EF]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Details
                </button>
                {dress.status !== 'archived' ? (
                  <button
                    type="button"
                    onClick={() => quickStatusChange(dress, 'archived')}
                    aria-label={`Archive ${dress.name}`}
                    className="px-3 py-2 border border-[#5B0F1F]/20 text-[#5C4D50] hover:text-[#991B1B] cursor-pointer"
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => quickStatusChange(dress, 'available')}
                    className="px-3 py-2 border border-[#166534]/30 text-[#166534] text-xs font-medium cursor-pointer"
                  >
                    Restore
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Dress Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#221719]/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-white border border-[#5B0F1F]/20 max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#5B0F1F]/12 pb-4">
              <h3 className="font-display text-3xl text-[#5B0F1F]">
                {editingId ? 'Edit Dress Details' : 'Add New Dress'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 text-[#5C4D50] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Unique Dress Code *</label>
                <input
                  type="text"
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="AJ-006"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#5C4D50] mb-1">Dress Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Saigon Ivory Silk Ao Dai"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as DressCategory })}
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Size Label *</label>
                <input
                  type="text"
                  required
                  value={form.size}
                  onChange={(e) => setForm({ ...form, size: e.target.value })}
                  placeholder="Small (US 2–4)"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Color *</label>
                <input
                  type="text"
                  required
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  placeholder="Champagne Ivory"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Description *</label>
              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Bust</label>
                <input
                  type="text"
                  required
                  value={form.measurements.bust}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      measurements: { ...form.measurements, bust: e.target.value }
                    })
                  }
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Waist</label>
                <input
                  type="text"
                  required
                  value={form.measurements.waist}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      measurements: { ...form.measurements, waist: e.target.value }
                    })
                  }
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Hips</label>
                <input
                  type="text"
                  required
                  value={form.measurements.hips}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      measurements: { ...form.measurements, hips: e.target.value }
                    })
                  }
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Length</label>
                <input
                  type="text"
                  required
                  value={form.measurements.length}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      measurements: { ...form.measurements, length: e.target.value }
                    })
                  }
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Rental Price (₱) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.rentalPrice}
                  onChange={(e) => setForm({ ...form, rentalPrice: Number(e.target.value) })}
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">
                  Custom Down Payment (₱) *
                </label>
                <input
                  type="number"
                  min={0}
                  max={form.rentalPrice}
                  required
                  value={form.downPayment}
                  onChange={(e) => setForm({ ...form, downPayment: Number(e.target.value) })}
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Security Deposit (₱) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.securityDeposit}
                  onChange={(e) => setForm({ ...form, securityDeposit: Number(e.target.value) })}
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            {/* Dress Photos */}
            <div className="space-y-3 border-t border-[#5B0F1F]/10 pt-4">
              <label className="block text-xs uppercase tracking-wider text-[#5B0F1F] font-semibold">
                Dress Photos (Up to 4) *
              </label>

              <div className="flex flex-wrap gap-3">
                {form.photos.map((p, idx) => (
                  <div key={`edit-photo-${idx}`} className="relative w-24 aspect-[3/4] border border-[#5B0F1F]/20">
                    <DressImage src={p} alt="Dress preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      aria-label="Remove photo"
                      className="absolute top-1 right-1 bg-[#221719]/80 text-white p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-center gap-2 bg-[#F8F5EF] border border-dashed border-[#5B0F1F]/30 px-4 py-2.5 text-xs text-[#5B0F1F] cursor-pointer hover:bg-[#E8D7D1]/30">
                  <Upload className="w-4 h-4" />
                  <span>{uploading ? 'Optimizing image...' : 'Upload Photo from Device'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                    placeholder="Or paste photo URL..."
                    className="flex-1 bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addPhotoUrl}
                    className="px-3 py-2 border border-[#5B0F1F]/25 text-xs text-[#5B0F1F] cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-xs text-[#221719]">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                />
                Feature on Home Page
              </label>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 border border-[#5B0F1F]/25 text-xs text-[#5C4D50] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-6 py-2.5 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-wider uppercase cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Dress'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
