import type { PageView, SiteSettings } from '../types/ajie.ts';

export function Footer({
  settings,
  onNavigate
}: {
  settings: SiteSettings;
  onNavigate: (page: PageView) => void;
}) {
  return (
    <footer className="bg-[#221719] text-[#F8F5EF] border-t border-[#D4AF7F]/25 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="md:col-span-2">
          <p className="font-display text-3xl tracking-[0.18em] text-[#F8F5EF] mb-2">
            {settings.businessName}
          </p>
          <p className="font-display italic text-lg text-[#D4AF7F] mb-4">{settings.tagline}</p>
          <p className="text-sm text-[#E8D7D1]/80 max-w-md leading-relaxed">
            {settings.location} · {settings.fittingHours}
          </p>
        </div>

        <div>
          <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF7F] mb-4">Shop</p>
          <ul className="space-y-2.5 text-sm text-[#E8D7D1]/90">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('collection')}
                className="hover:text-[#D4AF7F] transition-colors cursor-pointer"
              >
                Dress Collection
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="hover:text-[#D4AF7F] transition-colors cursor-pointer"
              >
                Availability Calendar
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('booking')}
                className="hover:text-[#D4AF7F] transition-colors cursor-pointer"
              >
                Book a Dress
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('how-to-rent')}
                className="hover:text-[#D4AF7F] transition-colors cursor-pointer"
              >
                How to Rent
              </button>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF7F] mb-4">Rental Contact</p>
          <ul className="space-y-2.5 text-sm text-[#E8D7D1]/90">
            <li className="tabular-nums">{settings.mobileNumber}</li>
            <li>{settings.email}</li>
            <li>Instagram: {settings.instagramHandle}</li>
            {settings.tiktokHandle && <li>TikTok: {settings.tiktokHandle}</li>}
            <li>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="hover:text-[#D4AF7F] transition-colors cursor-pointer"
              >
                Contact &amp; Inquiries
              </button>
            </li>
            <li className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="text-xs tracking-[0.12em] uppercase text-[#D4AF7F] hover:underline cursor-pointer"
              >
                Admin Portal
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#E8D7D1]/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#E8D7D1]/65">
          <span>
            &copy; {new Date().getFullYear()} {settings.businessName} Dress Rental. All rights reserved.
          </span>
          <span>Taytay, Rizal, Philippines</span>
        </div>
      </div>
    </footer>
  );
}
