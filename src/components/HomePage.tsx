import React, { useEffect, useState } from 'react';
import { ArrowRight, Calendar, Check, Edit3, Instagram, Mail, MapPin, Music2, Phone, Upload, X } from 'lucide-react';
import { DEFAULT_HOME_COPY, HERO_ATELIER_IMAGE } from '../data/defaults.ts';
import { saveSiteSettings } from '../services/firestoreService.ts';
import type { Dress, HomeCopySettings, PageView, SiteSettings } from '../types/ajie.ts';
import { compressImageFile } from '../utils/imageUpload.ts';
import { DressCard } from './DressCard.tsx';
import { DressImage } from './DressImage.tsx';

interface HomePageProps {
  settings: SiteSettings;
  dresses: Dress[];
  isAdmin?: boolean;
  onRefreshPublic?: () => Promise<void>;
  onNotify?: (type: 'success' | 'error', message: string) => void;
  onNavigate: (page: PageView) => void;
  onViewDress: (dress: Dress) => void;
  onBookDress: (dress: Dress) => void;
}

export function HomePage({
  settings,
  dresses,
  isAdmin = false,
  onRefreshPublic,
  onNotify,
  onNavigate,
  onViewDress,
  onBookDress
}: HomePageProps) {
  const [editingText, setEditingText] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [draft, setDraft] = useState<SiteSettings>(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const activeSettings = editingText ? draft : settings;
  const homeCopy: HomeCopySettings = {
    ...DEFAULT_HOME_COPY,
    ...(activeSettings.homeCopy || {})
  };

  const updateHomeCopy = (key: keyof HomeCopySettings, value: string) => {
    setDraft((prev) => ({
      ...prev,
      homeCopy: {
        ...DEFAULT_HOME_COPY,
        ...(prev.homeCopy || {}),
        [key]: value
      }
    }));
  };

  const handleSaveInline = async () => {
    setSaving(true);
    try {
      await saveSiteSettings({
        ...draft,
        homeCopy: {
          ...DEFAULT_HOME_COPY,
          ...(draft.homeCopy || {})
        }
      });
      if (onRefreshPublic) await onRefreshPublic();
      setEditingText(false);
      onNotify?.('success', 'All page text changes saved.');
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Unable to save page text.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelInline = () => {
    setDraft(settings);
    setEditingText(false);
  };

  const handleHeroImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      const compressed = await compressImageFile(file, 1200, 155000);
      const nextSettings: SiteSettings = { ...settings, heroImageUrl: compressed };
      setDraft(nextSettings);
      await saveSiteSettings(nextSettings);
      if (onRefreshPublic) await onRefreshPublic();
      onNotify?.('success', 'Hero banner photo updated and saved.');
    } catch (err) {
      onNotify?.('error', err instanceof Error ? err.message : 'Unable to upload hero image.');
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  const featuredDresses = dresses
    .filter((d) => d.status !== 'archived' && d.featured)
    .slice(0, 3);
  const displayFeatured =
    featuredDresses.length > 0
      ? featuredDresses
      : dresses.filter((d) => d.status !== 'archived').slice(0, 3);

  return (
    <div>
      {/* 1. Editorial Split Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-8 sm:pt-12 pb-16 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center py-4 lg:py-10">
            {editingText ? (
              <input
                type="text"
                aria-label="Hero Eyebrow"
                value={homeCopy.heroEyebrow}
                onChange={(e) => updateHomeCopy('heroEyebrow', e.target.value)}
                className="w-full bg-white border border-[#5B0F1F]/35 px-3 py-1.5 text-xs tracking-[0.22em] uppercase text-[#9A7544] font-medium mb-4"
              />
            ) : (
              <p className="text-xs tracking-[0.22em] uppercase text-[#9A7544] font-medium mb-4">
                {homeCopy.heroEyebrow}
              </p>
            )}

            {editingText ? (
              <textarea
                rows={2}
                aria-label="Main Headline"
                value={draft.tagline}
                onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                className="w-full bg-white border border-[#5B0F1F]/35 px-3 py-2 font-display text-4xl sm:text-5xl font-medium text-[#5B0F1F] leading-[1.08] mb-6"
              />
            ) : (
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-medium text-[#5B0F1F] leading-[1.08] text-balance mb-6">
                {activeSettings.tagline}
              </h1>
            )}

            {editingText ? (
              <textarea
                rows={3}
                aria-label="Hero Description"
                value={draft.subheadline}
                onChange={(e) => setDraft({ ...draft, subheadline: e.target.value })}
                className="w-full bg-white border border-[#5B0F1F]/35 px-3 py-2 text-base text-[#5C4D50] leading-relaxed max-w-xl mb-8"
              />
            ) : (
              <p className="text-base text-[#5C4D50] leading-relaxed max-w-xl mb-8">
                {activeSettings.subheadline}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('collection')}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.14em] uppercase whitespace-nowrap hover:bg-[#430A16] transition-colors cursor-pointer"
              >
                Browse Dresses
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#5B0F1F]/30 text-[#5B0F1F] text-xs font-medium tracking-[0.14em] uppercase whitespace-nowrap hover:bg-white transition-colors cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                Check Availability
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-[16/11] lg:aspect-auto lg:h-full min-h-[340px] bg-[#F1ECE3] border border-[#5B0F1F]/12 overflow-hidden">
              <DressImage
                src={activeSettings.heroImageUrl || HERO_ATELIER_IMAGE}
                alt="AJIÉ Dress Rental in Taytay, Rizal"
                className="w-full h-full object-cover"
              />
              {isAdmin && (
                <label className="absolute bottom-3 right-3 inline-flex items-center gap-2 bg-[#221719]/90 text-[#F8F5EF] border border-[#D4AF7F]/45 px-3.5 py-2 text-xs font-medium tracking-[0.1em] uppercase cursor-pointer hover:bg-[#5B0F1F] transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingHero ? 'Uploading...' : 'Change Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingHero}
                    onChange={handleHeroImageUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Dress Collection */}
      <section className="bg-white/70 border-y border-[#5B0F1F]/10 py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div className="space-y-2 flex-1 max-w-xl">
              {editingText ? (
                <input
                  type="text"
                  aria-label="Featured Collection Eyebrow"
                  value={homeCopy.featuredKicker}
                  onChange={(e) => updateHomeCopy('featuredKicker', e.target.value)}
                  className="w-full bg-white border border-[#5B0F1F]/35 px-3 py-1 text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium"
                />
              ) : (
                <p className="text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium mb-2">
                  {homeCopy.featuredKicker}
                </p>
              )}

              {editingText ? (
                <input
                  type="text"
                  aria-label="Featured Collection Heading"
                  value={homeCopy.featuredHeading}
                  onChange={(e) => updateHomeCopy('featuredHeading', e.target.value)}
                  className="w-full bg-white border border-[#5B0F1F]/35 px-3 py-1.5 font-display text-3xl font-medium text-[#5B0F1F]"
                />
              ) : (
                <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#5B0F1F]">
                  {homeCopy.featuredHeading}
                </h2>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('collection')}
              className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.14em] uppercase text-[#5B0F1F] border-b border-[#5B0F1F]/40 pb-1 hover:border-[#5B0F1F] transition-colors self-start sm:self-auto cursor-pointer"
            >
              View All Dresses
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {displayFeatured.map((dress) => (
              <DressCard
                key={dress.id}
                dress={dress}
                onViewDetails={onViewDress}
                onBookNow={onBookDress}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 3. How to Rent */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-16 sm:py-24">
        <div className="max-w-2xl mb-12 space-y-2">
          {editingText ? (
            <input
              type="text"
              aria-label="How to Rent Eyebrow"
              value={homeCopy.howToRentKicker}
              onChange={(e) => updateHomeCopy('howToRentKicker', e.target.value)}
              className="w-full bg-white border border-[#5B0F1F]/35 px-3 py-1 text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium"
            />
          ) : (
            <p className="text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium mb-2">
              {homeCopy.howToRentKicker}
            </p>
          )}

          {editingText ? (
            <input
              type="text"
              aria-label="How to Rent Heading"
              value={homeCopy.howToRentHeading}
              onChange={(e) => updateHomeCopy('howToRentHeading', e.target.value)}
              className="w-full bg-white border border-[#5B0F1F]/35 px-3 py-1.5 font-display text-3xl font-medium text-[#5B0F1F]"
            />
          ) : (
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#5B0F1F]">
              {homeCopy.howToRentHeading}
            </h2>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {activeSettings.howToRent.map((item, idx) => (
            <div key={`${item.step}-${idx}`} className="border-t border-[#D4AF7F] pt-5">
              {editingText ? (
                <input
                  type="text"
                  aria-label={`Step ${idx + 1} number`}
                  value={item.step}
                  onChange={(e) => {
                    const next = [...draft.howToRent];
                    next[idx] = { ...next[idx], step: e.target.value };
                    setDraft({ ...draft, howToRent: next });
                  }}
                  className="w-20 bg-white border border-[#5B0F1F]/35 px-2 py-1 font-display text-xl text-[#9A7544] tabular-nums mb-2"
                />
              ) : (
                <p className="font-display text-2xl text-[#9A7544] tabular-nums mb-2">
                  {item.step}.
                </p>
              )}

              {editingText ? (
                <input
                  type="text"
                  aria-label={`Step ${idx + 1} title`}
                  value={item.title}
                  onChange={(e) => {
                    const next = [...draft.howToRent];
                    next[idx] = { ...next[idx], title: e.target.value };
                    setDraft({ ...draft, howToRent: next });
                  }}
                  className="w-full bg-white border border-[#5B0F1F]/35 px-2.5 py-1.5 font-display text-xl font-medium text-[#221719] mb-2.5"
                />
              ) : (
                <h3 className="font-display text-2xl font-medium text-[#221719] mb-2.5">
                  {item.title}
                </h3>
              )}

              {editingText ? (
                <textarea
                  rows={4}
                  aria-label={`Step ${idx + 1} description`}
                  value={item.description}
                  onChange={(e) => {
                    const next = [...draft.howToRent];
                    next[idx] = { ...next[idx], description: e.target.value };
                    setDraft({ ...draft, howToRent: next });
                  }}
                  className="w-full bg-white border border-[#5B0F1F]/35 px-2.5 py-1.5 text-sm text-[#5C4D50] leading-relaxed"
                />
              ) : (
                <p className="text-sm text-[#5C4D50] leading-relaxed">{item.description}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 4. A Few Things to Know */}
      <section className="bg-[#F1ECE3]/80 border-y border-[#5B0F1F]/10 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="mb-10 max-w-xl space-y-2">
            {editingText ? (
              <input
                type="text"
                aria-label="Things to Know Eyebrow"
                value={homeCopy.thingsToKnowKicker}
                onChange={(e) => updateHomeCopy('thingsToKnowKicker', e.target.value)}
                className="w-full bg-white border border-[#5B0F1F]/35 px-3 py-1 text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium"
              />
            ) : (
              <p className="text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium mb-2">
                {homeCopy.thingsToKnowKicker}
              </p>
            )}

            {editingText ? (
              <input
                type="text"
                aria-label="Things to Know Heading"
                value={homeCopy.thingsToKnowHeading}
                onChange={(e) => updateHomeCopy('thingsToKnowHeading', e.target.value)}
                className="w-full bg-white border border-[#5B0F1F]/35 px-3 py-1.5 font-display text-3xl font-medium text-[#5B0F1F]"
              />
            ) : (
              <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#5B0F1F]">
                {homeCopy.thingsToKnowHeading}
              </h2>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-[#F8F5EF] border border-[#5B0F1F]/12 p-7">
              <h3 className="font-display text-2xl text-[#5B0F1F] mb-3">Reservations</h3>
              {editingText ? (
                <textarea
                  rows={4}
                  aria-label="Reservations policy"
                  value={draft.thingsToKnow.reservations}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      thingsToKnow: { ...draft.thingsToKnow, reservations: e.target.value }
                    })
                  }
                  className="w-full bg-white border border-[#5B0F1F]/35 px-2.5 py-2 text-sm text-[#5C4D50] leading-relaxed"
                />
              ) : (
                <p className="text-sm text-[#5C4D50] leading-relaxed">
                  {activeSettings.thingsToKnow.reservations}
                </p>
              )}
            </div>
            <div className="bg-[#F8F5EF] border border-[#5B0F1F]/12 p-7">
              <h3 className="font-display text-2xl text-[#5B0F1F] mb-3">Fitting &amp; Sizing</h3>
              {editingText ? (
                <textarea
                  rows={4}
                  aria-label="Fitting and sizing policy"
                  value={draft.thingsToKnow.fittingAndSizing}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      thingsToKnow: { ...draft.thingsToKnow, fittingAndSizing: e.target.value }
                    })
                  }
                  className="w-full bg-white border border-[#5B0F1F]/35 px-2.5 py-2 text-sm text-[#5C4D50] leading-relaxed"
                />
              ) : (
                <p className="text-sm text-[#5C4D50] leading-relaxed">
                  {activeSettings.thingsToKnow.fittingAndSizing}
                </p>
              )}
            </div>
            <div className="bg-[#F8F5EF] border border-[#5B0F1F]/12 p-7">
              <h3 className="font-display text-2xl text-[#5B0F1F] mb-3">Care &amp; Returns</h3>
              {editingText ? (
                <textarea
                  rows={4}
                  aria-label="Care and returns policy"
                  value={draft.thingsToKnow.careAndReturns}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      thingsToKnow: { ...draft.thingsToKnow, careAndReturns: e.target.value }
                    })
                  }
                  className="w-full bg-white border border-[#5B0F1F]/35 px-2.5 py-2 text-sm text-[#5C4D50] leading-relaxed"
                />
              ) : (
                <p className="text-sm text-[#5C4D50] leading-relaxed">
                  {activeSettings.thingsToKnow.careAndReturns}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Contact Information */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-16 sm:pt-24 pb-6">
        <div className="bg-white border border-[#5B0F1F]/12 p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-3">
            {editingText ? (
              <input
                type="text"
                aria-label="Contact Eyebrow"
                value={homeCopy.contactKicker}
                onChange={(e) => updateHomeCopy('contactKicker', e.target.value)}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/35 px-3 py-1 text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium"
              />
            ) : (
              <p className="text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium mb-2">
                {homeCopy.contactKicker}
              </p>
            )}

            {editingText ? (
              <input
                type="text"
                aria-label="Contact Heading"
                value={homeCopy.contactHeading}
                onChange={(e) => updateHomeCopy('contactHeading', e.target.value)}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/35 px-3 py-1.5 font-display text-3xl font-medium text-[#5B0F1F]"
              />
            ) : (
              <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#5B0F1F] mb-4">
                {homeCopy.contactHeading}
              </h2>
            )}

            {editingText ? (
              <input
                type="text"
                aria-label="Atelier Address"
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/35 px-3 py-2 text-sm text-[#5C4D50]"
              />
            ) : (
              <p className="text-sm text-[#5C4D50] leading-relaxed mb-6">
                {activeSettings.address}
              </p>
            )}

            {editingText ? (
              <input
                type="text"
                aria-label="Fitting Hours"
                value={draft.fittingHours}
                onChange={(e) => setDraft({ ...draft, fittingHours: e.target.value })}
                className="w-full bg-[#F8F5EF] border border-[#5B0F1F]/35 px-3 py-2 text-sm text-[#221719] font-medium"
              />
            ) : (
              <p className="text-sm text-[#221719] font-medium mb-6">
                {activeSettings.fittingHours}
              </p>
            )}

            <button
              type="button"
              onClick={() => onNavigate('booking')}
              className="px-6 py-3 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.14em] uppercase hover:bg-[#430A16] transition-colors cursor-pointer"
            >
              Reserve Your Fitting &amp; Dress
            </button>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t lg:border-t-0 lg:border-l border-[#5B0F1F]/12 pt-8 lg:pt-0 lg:pl-10">
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
                <Phone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </div>
              <p className="text-sm font-medium text-[#221719] tabular-nums">
                {activeSettings.mobileNumber}
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </div>
              <p className="text-sm font-medium text-[#221719] break-all">{activeSettings.email}</p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
                <Instagram className="w-3.5 h-3.5" />
                <span>Instagram</span>
              </div>
              <p className="text-sm font-medium text-[#221719]">{activeSettings.instagramHandle}</p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>Facebook</span>
              </div>
              <p className="text-sm font-medium text-[#221719] break-all">
                {activeSettings.facebookUrl}
              </p>
            </div>
            {activeSettings.tiktokHandle && (
              <div>
                <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
                  <Music2 className="w-3.5 h-3.5" />
                  <span>TikTok</span>
                </div>
                <p className="text-sm font-medium text-[#221719] break-all">
                  {activeSettings.tiktokHandle}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Admin-only floating inline text editor bar */}
      {isAdmin && (
        <div className="fixed bottom-5 left-5 z-40 bg-[#221719] text-[#F8F5EF] border border-[#D4AF7F]/40 shadow-lg px-4 py-2.5 flex items-center gap-3">
          {!editingText ? (
            <button
              type="button"
              onClick={() => setEditingText(true)}
              className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.1em] uppercase cursor-pointer hover:text-[#D4AF7F]"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Home Text
            </button>
          ) : (
            <>
              <span className="text-xs text-[#D4AF7F]">Editing Page Text</span>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveInline}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium uppercase tracking-wider cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleCancelInline}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E8D7D1]/30 text-xs cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
