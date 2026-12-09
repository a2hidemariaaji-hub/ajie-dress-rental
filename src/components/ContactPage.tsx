import { Clock, ExternalLink, Instagram, Mail, MapPin, Music2, Phone } from 'lucide-react';
import type { PageView, SiteSettings } from '../types/ajie.ts';

export function ContactPage({
  settings,
  onNavigate
}: {
  settings: SiteSettings;
  onNavigate: (page: PageView) => void;
}) {
  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
      <div className="max-w-2xl mb-10">
        <p className="text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium mb-2">
          Taytay, Rizal Atelier
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#5B0F1F] mb-3">
          Contact AJIÉ
        </h1>
        <p className="text-sm sm:text-base text-[#5C4D50] leading-relaxed">
          Private home-based dress rental boutique in {settings.location}. Reach out
          to ask measurement questions, schedule a fitting appointment, or follow up on your
          reservation.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white border border-[#5B0F1F]/12 p-8 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
              <Phone className="w-4 h-4" />
              <span>Mobile Number</span>
            </div>
            <p className="text-base font-medium text-[#221719] tabular-nums">
              {settings.mobileNumber}
            </p>
          </div>

          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
              <Mail className="w-4 h-4" />
              <span>Email Address</span>
            </div>
            <p className="text-base font-medium text-[#221719] break-all">{settings.email}</p>
          </div>

          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
              <Instagram className="w-4 h-4" />
              <span>Instagram</span>
            </div>
            <p className="text-base font-medium text-[#221719]">{settings.instagramHandle}</p>
          </div>

          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
              <ExternalLink className="w-4 h-4" />
              <span>Facebook Page</span>
            </div>
            <p className="text-base font-medium text-[#221719] break-all">{settings.facebookUrl}</p>
          </div>

          {settings.tiktokHandle && (
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
                <Music2 className="w-4 h-4" />
                <span>TikTok</span>
              </div>
              <p className="text-base font-medium text-[#221719] break-all">
                {settings.tiktokHandle}
              </p>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#5B0F1F]/12 p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
                <MapPin className="w-4 h-4" />
                <span>Atelier Address</span>
              </div>
              <p className="text-sm text-[#221719] leading-relaxed">{settings.address}</p>
            </div>

            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#9A7544] mb-1.5">
                <Clock className="w-4 h-4" />
                <span>Fitting Hours</span>
              </div>
              <p className="text-sm text-[#221719] leading-relaxed">{settings.fittingHours}</p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#5B0F1F]/10 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('booking')}
              className="px-6 py-3 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
            >
              Request Booking
            </button>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="px-6 py-3 border border-[#5B0F1F]/30 text-[#5B0F1F] text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
            >
              Check Calendar
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
