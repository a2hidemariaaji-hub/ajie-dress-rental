import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { PageView } from '../types/ajie.ts';

interface NavbarProps {
  businessName: string;
  logoUrl?: string;
  activePage: PageView;
  onNavigate: (page: PageView) => void;
}

export function Navbar({ businessName, logoUrl, activePage, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: PageView) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  const navItems: { label: string; page: PageView }[] = [
    { label: 'Collection', page: 'collection' },
    { label: 'Availability', page: 'calendar' },
    { label: 'How to Rent', page: 'how-to-rent' },
    { label: 'Contact', page: 'contact' },
    { label: 'Admin', page: 'admin' }
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#F8F5EF]/95 backdrop-blur-sm border-b border-[#5B0F1F]/12">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark or logo */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-3 font-display text-2xl sm:text-3xl font-semibold tracking-[0.18em] text-[#5B0F1F] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#5B0F1F]"
        >
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={businessName}
              referrerPolicy="no-referrer"
              className="h-9 sm:h-11 w-auto max-w-[150px] object-contain"
            />
          ) : (
            businessName
          )}
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive =
              activePage === item.page ||
              (item.page === 'collection' && activePage === 'dress-detail');
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.page)}
                className={`text-sm font-medium tracking-wide whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer border-b ${
                  isActive
                    ? 'text-[#5B0F1F] border-[#5B0F1F]'
                    : 'text-[#5C4D50] border-transparent hover:text-[#5B0F1F] hover:border-[#D4AF7F]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('booking')}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.12em] uppercase whitespace-nowrap shrink-0 hover:bg-[#430A16] transition-colors cursor-pointer"
          >
            Book Now
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2.5 text-[#5B0F1F] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#F8F5EF] border-t border-[#5B0F1F]/12 px-6 py-5 space-y-3">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className={`block w-full text-left py-2 text-sm font-medium ${
              activePage === 'home' ? 'text-[#5B0F1F]' : 'text-[#5C4D50]'
            }`}
          >
            Home
          </button>
          {navItems.map((item) => (
            <button
              key={item.page}
              type="button"
              onClick={() => handleNav(item.page)}
              className={`block w-full text-left py-2 text-sm font-medium ${
                activePage === item.page ? 'text-[#5B0F1F]' : 'text-[#5C4D50]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleNav('booking')}
            className="w-full mt-2 py-3 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.12em] uppercase"
          >
            Book a Dress
          </button>
        </div>
      )}
    </header>
  );
}
