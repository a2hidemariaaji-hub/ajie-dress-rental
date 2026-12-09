import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { DEFAULT_RENTAL_CONTRACT_TERMS, HERO_ATELIER_IMAGE } from '../../data/defaults.ts';
import { saveSiteSettings } from '../../services/firestoreService.ts';
import type { SiteSettings } from '../../types/ajie.ts';
import { compressImageFile } from '../../utils/imageUpload.ts';

interface AdminSettingsTabProps {
  settings: SiteSettings;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function AdminSettingsTab({ settings, onRefresh, onNotify }: AdminSettingsTabProps) {
  const [form, setForm] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSiteSettings(form);
      await onRefresh();
      onNotify('success', 'Boutique logo, content, and contact settings saved.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const compressed = await compressImageFile(file, 640, 140000);
      const nextForm = { ...form, logoUrl: compressed };
      setForm(nextForm);
      await saveSiteSettings(nextForm);
      await onRefresh();
      onNotify('success', 'Boutique logo uploaded and saved.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to upload logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    setSaving(true);
    try {
      const nextForm = { ...form, logoUrl: '' };
      setForm(nextForm);
      await saveSiteSettings(nextForm);
      await onRefresh();
      onNotify('success', 'Logo removed; reverted to classic wordmark.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to remove logo.');
    } finally {
      setSaving(false);
    }
  };

  const handleHeroImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      const compressed = await compressImageFile(file, 1200, 155000);
      const nextForm = { ...form, heroImageUrl: compressed };
      setForm(nextForm);
      await saveSiteSettings(nextForm);
      await onRefresh();
      onNotify('success', 'Home hero image uploaded and saved.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to upload hero image.');
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  const handleResetHeroImage = async () => {
    setSaving(true);
    try {
      const nextForm = { ...form, heroImageUrl: '' };
      setForm(nextForm);
      await saveSiteSettings(nextForm);
      await onRefresh();
      onNotify('success', 'Hero image reset to default photo.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to reset hero image.');
    } finally {
      setSaving(false);
    }
  };

  const addPaymentMethod = () => {
    if (form.paymentMethods.length >= 10) return;
    setForm((prev) => ({
      ...prev,
      paymentMethods: [
        ...prev.paymentMethods,
        {
          id: `method-${Date.now()}`,
          label: 'Bank Transfer',
          accountName: 'AJIÉ Dress Rental',
          accountNumber: '',
          instructions: ''
        }
      ]
    }));
  };

  const removePaymentMethod = (idx: number) => {
    if (form.paymentMethods.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.filter((_, i) => i !== idx)
    }));
  };

  return (
    <div className="space-y-10">
      <form onSubmit={handleSave} className="space-y-8">
        {/* Boutique Logo Section */}
        <div className="bg-white border border-[#5B0F1F]/12 p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl text-[#5B0F1F]">Shop Logo</h3>
              <p className="text-xs text-[#5C4D50] mt-0.5">
                Upload your AJIÉ logo (PNG, JPG, or WebP) to replace the text wordmark in the
                navigation bar and footer.
              </p>
            </div>
            {form.logoUrl && (
              <button
                type="button"
                disabled={saving}
                onClick={handleRemoveLogo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#991B1B]/30 text-xs text-[#991B1B] self-start cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Logo
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            <div className="sm:col-span-4 bg-[#F8F5EF] border border-[#5B0F1F]/15 h-28 flex items-center justify-center p-4">
              {form.logoUrl ? (
                <img
                  src={form.logoUrl}
                  alt="Boutique logo preview"
                  className="max-h-20 w-auto object-contain"
                />
              ) : (
                <span className="font-display text-3xl tracking-[0.18em] text-[#5B0F1F]">
                  {form.businessName || 'AJIÉ'}
                </span>
              )}
            </div>

            <div className="sm:col-span-8 space-y-3">
              <label className="inline-flex items-center justify-center gap-2 bg-[#5B0F1F] text-[#F8F5EF] px-5 py-2.5 text-xs font-medium tracking-[0.12em] uppercase cursor-pointer hover:bg-[#430A16]">
                <Upload className="w-4 h-4" />
                <span>{uploadingLogo ? 'Uploading & Saving...' : 'Upload Logo from Device'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block text-[11px] text-[#5C4D50] mb-1">
                  Or paste a logo image URL (click Save All Boutique Content below after editing)
                </label>
                <input
                  type="text"
                  value={form.logoUrl || ''}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Home Hero Banner Image Section */}
        <div className="bg-white border border-[#5B0F1F]/12 p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl text-[#5B0F1F]">Home Banner Image</h3>
              <p className="text-xs text-[#5C4D50] mt-0.5">
                Upload a photo from your device or paste an image URL for the main banner on your
                Home page.
              </p>
            </div>
            {form.heroImageUrl && (
              <button
                type="button"
                disabled={saving}
                onClick={handleResetHeroImage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#991B1B]/30 text-xs text-[#991B1B] self-start cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset to Default
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            <div className="sm:col-span-4 bg-[#F8F5EF] border border-[#5B0F1F]/15 aspect-[16/10] overflow-hidden">
              <img
                src={form.heroImageUrl || HERO_ATELIER_IMAGE}
                alt="Home banner preview"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="sm:col-span-8 space-y-3">
              <label className="inline-flex items-center justify-center gap-2 bg-[#5B0F1F] text-[#F8F5EF] px-5 py-2.5 text-xs font-medium tracking-[0.12em] uppercase cursor-pointer hover:bg-[#430A16]">
                <Upload className="w-4 h-4" />
                <span>{uploadingHero ? 'Uploading & Saving...' : 'Upload Banner Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleHeroImageUpload}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block text-[11px] text-[#5C4D50] mb-1">
                  Or paste a banner image URL (click Save All Boutique Content below after editing)
                </label>
                <input
                  type="text"
                  value={form.heroImageUrl || ''}
                  onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#5B0F1F]/12 p-6 sm:p-8 space-y-5">
          <h3 className="font-display text-2xl text-[#5B0F1F]">
            Brand Identity &amp; Taytay Contact Information
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Business Name</label>
              <input
                type="text"
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Tagline</label>
              <input
                type="text"
                required
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#5C4D50] mb-1">Hero Subheadline</label>
              <textarea
                rows={2}
                value={form.subheadline}
                onChange={(e) => setForm({ ...form, subheadline: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">City / Province</label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Mobile Number</label>
              <input
                type="text"
                required
                value={form.mobileNumber}
                onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#5C4D50] mb-1">Atelier Address Note</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Instagram</label>
              <input
                type="text"
                value={form.instagramHandle}
                onChange={(e) => setForm({ ...form, instagramHandle: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Facebook</label>
              <input
                type="text"
                value={form.facebookUrl}
                onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">TikTok</label>
              <input
                type="text"
                value={form.tiktokHandle || ''}
                onChange={(e) => setForm({ ...form, tiktokHandle: e.target.value })}
                placeholder="@aji.dress.rental"
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Fitting Hours</label>
              <input
                type="text"
                value={form.fittingHours}
                onChange={(e) => setForm({ ...form, fittingHours: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">
                Pending Hold Expiration (Hours)
              </label>
              <input
                type="number"
                min={1}
                max={168}
                value={form.bookingHoldHours}
                onChange={(e) => setForm({ ...form, bookingHoldHours: Number(e.target.value) })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Editable Payment Methods */}
        <div className="bg-white border border-[#5B0F1F]/12 p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl text-[#5B0F1F]">Accepted Payment Methods</h3>
            <button
              type="button"
              onClick={addPaymentMethod}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#5B0F1F]/25 text-xs text-[#5B0F1F] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Method
            </button>
          </div>
          <div className="space-y-4">
            {form.paymentMethods.map((m, idx) => (
              <div
                key={m.id}
                className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-[#F8F5EF] border border-[#5B0F1F]/10 p-4 items-end"
              >
                <div>
                  <label className="block text-[11px] text-[#5C4D50] mb-1">Method Label</label>
                  <input
                    type="text"
                    value={m.label}
                    onChange={(e) => {
                      const next = [...form.paymentMethods];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setForm({ ...form, paymentMethods: next });
                    }}
                    className="w-full bg-white border border-[#5B0F1F]/15 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#5C4D50] mb-1">Account Name</label>
                  <input
                    type="text"
                    value={m.accountName}
                    onChange={(e) => {
                      const next = [...form.paymentMethods];
                      next[idx] = { ...next[idx], accountName: e.target.value };
                      setForm({ ...form, paymentMethods: next });
                    }}
                    className="w-full bg-white border border-[#5B0F1F]/15 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#5C4D50] mb-1">Account / Mobile #</label>
                  <input
                    type="text"
                    value={m.accountNumber}
                    onChange={(e) => {
                      const next = [...form.paymentMethods];
                      next[idx] = { ...next[idx], accountNumber: e.target.value };
                      setForm({ ...form, paymentMethods: next });
                    }}
                    className="w-full bg-white border border-[#5B0F1F]/15 px-2.5 py-1.5 text-xs tabular-nums"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Instructions..."
                    value={m.instructions}
                    onChange={(e) => {
                      const next = [...form.paymentMethods];
                      next[idx] = { ...next[idx], instructions: e.target.value };
                      setForm({ ...form, paymentMethods: next });
                    }}
                    className="flex-1 bg-white border border-[#5B0F1F]/15 px-2.5 py-1.5 text-xs"
                  />
                  {form.paymentMethods.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePaymentMethod(idx)}
                      aria-label="Remove payment method"
                      className="p-2 text-[#991B1B] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Editable "A Few Things to Know" & "How to Rent" */}
        <div className="bg-white border border-[#5B0F1F]/12 p-6 sm:p-8 space-y-6">
          <h3 className="font-display text-2xl text-[#5B0F1F]">
            A Few Things to Know &amp; How to Rent Copy
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Reservations</label>
              <textarea
                rows={4}
                value={form.thingsToKnow.reservations}
                onChange={(e) =>
                  setForm({
                    ...form,
                    thingsToKnow: { ...form.thingsToKnow, reservations: e.target.value }
                  })
                }
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Fitting &amp; Sizing</label>
              <textarea
                rows={4}
                value={form.thingsToKnow.fittingAndSizing}
                onChange={(e) =>
                  setForm({
                    ...form,
                    thingsToKnow: { ...form.thingsToKnow, fittingAndSizing: e.target.value }
                  })
                }
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5C4D50] mb-1">Care &amp; Returns</label>
              <textarea
                rows={4}
                value={form.thingsToKnow.careAndReturns}
                onChange={(e) =>
                  setForm({
                    ...form,
                    thingsToKnow: { ...form.thingsToKnow, careAndReturns: e.target.value }
                  })
                }
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#5B0F1F]/10 space-y-4">
            <h4 className="font-display text-xl text-[#5B0F1F]">How to Rent Steps</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {form.howToRent.map((item, idx) => (
                <div
                  key={`how-step-${idx}`}
                  className="bg-[#F8F5EF] border border-[#5B0F1F]/10 p-4 space-y-2.5"
                >
                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[11px] text-[#5C4D50] mb-1">Step #</label>
                      <input
                        type="text"
                        value={item.step}
                        onChange={(e) => {
                          const next = [...form.howToRent];
                          next[idx] = { ...next[idx], step: e.target.value };
                          setForm({ ...form, howToRent: next });
                        }}
                        className="w-full bg-white border border-[#5B0F1F]/15 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="block text-[11px] text-[#5C4D50] mb-1">Step Title</label>
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => {
                          const next = [...form.howToRent];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setForm({ ...form, howToRent: next });
                        }}
                        className="w-full bg-white border border-[#5B0F1F]/15 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5C4D50] mb-1">Description</label>
                    <textarea
                      rows={3}
                      value={item.description}
                      onChange={(e) => {
                        const next = [...form.howToRent];
                        next[idx] = { ...next[idx], description: e.target.value };
                        setForm({ ...form, howToRent: next });
                      }}
                      className="w-full bg-white border border-[#5B0F1F]/15 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#5B0F1F]/10 space-y-4">
            <h4 className="font-display text-xl text-[#5B0F1F]">Home Page Headings &amp; Labels</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Hero Eyebrow Line</label>
                <input
                  type="text"
                  value={form.homeCopy?.heroEyebrow || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homeCopy: {
                        heroEyebrow: e.target.value,
                        featuredKicker: form.homeCopy?.featuredKicker || 'Curated Atelier Pieces',
                        featuredHeading: form.homeCopy?.featuredHeading || 'Featured Dress Collection',
                        howToRentKicker: form.homeCopy?.howToRentKicker || 'Atelier Process',
                        howToRentHeading: form.homeCopy?.howToRentHeading || 'How to Rent with AJIÉ',
                        thingsToKnowKicker: form.homeCopy?.thingsToKnowKicker || 'Rental Etiquette',
                        thingsToKnowHeading: form.homeCopy?.thingsToKnowHeading || 'A Few Things to Know',
                        contactKicker: form.homeCopy?.contactKicker || 'Visit or Message Us',
                        contactHeading: form.homeCopy?.contactHeading || 'Appointments & Inquiries'
                      }
                    })
                  }
                  placeholder="Taytay, Rizal, Philippines"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Featured Eyebrow</label>
                <input
                  type="text"
                  value={form.homeCopy?.featuredKicker || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homeCopy: {
                        heroEyebrow: form.homeCopy?.heroEyebrow || 'Taytay, Rizal, Philippines',
                        featuredKicker: e.target.value,
                        featuredHeading: form.homeCopy?.featuredHeading || 'Featured Dress Collection',
                        howToRentKicker: form.homeCopy?.howToRentKicker || 'Atelier Process',
                        howToRentHeading: form.homeCopy?.howToRentHeading || 'How to Rent with AJIÉ',
                        thingsToKnowKicker: form.homeCopy?.thingsToKnowKicker || 'Rental Etiquette',
                        thingsToKnowHeading: form.homeCopy?.thingsToKnowHeading || 'A Few Things to Know',
                        contactKicker: form.homeCopy?.contactKicker || 'Visit or Message Us',
                        contactHeading: form.homeCopy?.contactHeading || 'Appointments & Inquiries'
                      }
                    })
                  }
                  placeholder="Curated Atelier Pieces"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">Featured Section Title</label>
                <input
                  type="text"
                  value={form.homeCopy?.featuredHeading || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homeCopy: {
                        heroEyebrow: form.homeCopy?.heroEyebrow || 'Taytay, Rizal, Philippines',
                        featuredKicker: form.homeCopy?.featuredKicker || 'Curated Atelier Pieces',
                        featuredHeading: e.target.value,
                        howToRentKicker: form.homeCopy?.howToRentKicker || 'Atelier Process',
                        howToRentHeading: form.homeCopy?.howToRentHeading || 'How to Rent with AJIÉ',
                        thingsToKnowKicker: form.homeCopy?.thingsToKnowKicker || 'Rental Etiquette',
                        thingsToKnowHeading: form.homeCopy?.thingsToKnowHeading || 'A Few Things to Know',
                        contactKicker: form.homeCopy?.contactKicker || 'Visit or Message Us',
                        contactHeading: form.homeCopy?.contactHeading || 'Appointments & Inquiries'
                      }
                    })
                  }
                  placeholder="Featured Dress Collection"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#5C4D50] mb-1">How to Rent Section Title</label>
                <input
                  type="text"
                  value={form.homeCopy?.howToRentHeading || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homeCopy: {
                        heroEyebrow: form.homeCopy?.heroEyebrow || 'Taytay, Rizal, Philippines',
                        featuredKicker: form.homeCopy?.featuredKicker || 'Curated Atelier Pieces',
                        featuredHeading: form.homeCopy?.featuredHeading || 'Featured Dress Collection',
                        howToRentKicker: form.homeCopy?.howToRentKicker || 'Atelier Process',
                        howToRentHeading: e.target.value,
                        thingsToKnowKicker: form.homeCopy?.thingsToKnowKicker || 'Rental Etiquette',
                        thingsToKnowHeading: form.homeCopy?.thingsToKnowHeading || 'A Few Things to Know',
                        contactKicker: form.homeCopy?.contactKicker || 'Visit or Message Us',
                        contactHeading: form.homeCopy?.contactHeading || 'Appointments & Inquiries'
                      }
                    })
                  }
                  placeholder="How to Rent with AJIÉ"
                  className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#5B0F1F]/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-xl text-[#5B0F1F]">
                  Rental Contract Terms &amp; Conditions
                </h4>
                <p className="text-xs text-[#5C4D50]">
                  Printed on every AJIÉ Dress Rental Contract and shown to clients before booking.
                  Put each numbered clause on its own line.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, rentalContractTerms: DEFAULT_RENTAL_CONTRACT_TERMS })
                }
                className="px-3 py-1.5 border border-[#5B0F1F]/25 text-xs text-[#5B0F1F] self-start cursor-pointer hover:bg-[#F8F5EF]"
              >
                Reset to Standard Terms
              </button>
            </div>
            <textarea
              rows={8}
              maxLength={4000}
              value={form.rentalContractTerms ?? DEFAULT_RENTAL_CONTRACT_TERMS}
              onChange={(e) =>
                setForm({ ...form, rentalContractTerms: e.target.value.slice(0, 4000) })
              }
              className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/20 px-3.5 py-2.5 text-xs leading-relaxed text-[#221719]"
            />
            <p className="text-[11px] text-[#5C4D50] tabular-nums text-right">
              {(form.rentalContractTerms ?? DEFAULT_RENTAL_CONTRACT_TERMS).length} / 4000 characters
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
          >
            {saving ? 'Saving Boutique Settings...' : 'Save All Boutique Content'}
          </button>
        </div>
      </form>

      {/* Beginner-Friendly Owner Guide */}
      <div className="bg-white border border-[#5B0F1F]/12 p-6 sm:p-8 space-y-4">
        <h3 className="font-display text-2xl text-[#5B0F1F]">
          AJIÉ Owner Quick-Start Guide
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs text-[#5C4D50] leading-relaxed">
          <div>
            <p className="font-semibold text-[#221719] mb-1">1. Database Connection</p>
            <p>
              Your boutique is connected to a permanent cloud database via Firebase Firestore, with
              separate records for Dresses, Customers, Bookings, Payments, Availability Blocks, and
              Admins. Click &ldquo;Publish Starter Collection&rdquo; in Inventory on first use.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#221719] mb-1">2. Adding &amp; Editing Dresses</p>
            <p>
              Open the <strong>Dress Inventory</strong> tab, click <strong>Add New Dress</strong> or{' '}
              <strong>Edit Details</strong>, and enter the dress code, measurements, category, and
              availability status.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#221719] mb-1">3. Uploading Dress Photos</p>
            <p>
              Inside the Dress Editor, click <strong>Upload Photo from Device</strong> to attach up
              to 4 photos directly from your phone or computer (automatically optimized for fast
              loading).
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#221719] mb-1">4. Rental Prices &amp; Down Payments</p>
            <p>
              Each dress has its own Rental Price, Custom Down Payment, and Refundable Security
              Deposit. Updating these in Inventory immediately updates the Booking Form calculations.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#221719] mb-1">5. Managing Bookings</p>
            <p>
              Open <strong>Bookings</strong>, search by customer name or booking reference, and
              click <strong>Manage</strong> to confirm reservations, record pickup balances and
              deposits, mark returns, or cancel with a reason.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#221719] mb-1">6. Verifying Payments</p>
            <p>
              Check the submitted reference or screenshot in <strong>Bookings</strong> or{' '}
              <strong>Payments</strong>, verify the transfer in your bank/GCash app, then click{' '}
              <strong>Verify DP &amp; Confirm Booking</strong>.
            </p>
          </div>
          <div className="md:col-span-2">
            <p className="font-semibold text-[#221719] mb-1">7. Publishing the Website</p>
            <p>
              Use the Publish button in AI Studio to share your live site URL on Facebook and
              Instagram. Only authorized admin emails can access this dashboard and customer contact
              information.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
