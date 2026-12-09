import type { PageView, SiteSettings } from '../types/ajie.ts';

export function HowToRentPage({
  settings,
  onNavigate
}: {
  settings: SiteSettings;
  onNavigate: (page: PageView) => void;
}) {
  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
      <div className="max-w-2xl mb-12">
        <p className="text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium mb-2">
          Atelier Guide
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#5B0F1F] mb-3">
          How to Rent
        </h1>
        <p className="text-sm sm:text-base text-[#5C4D50] leading-relaxed">
          Clear guidelines for reserving, fitting, paying, picking up, and returning your dress at
          AJIÉ Dress Rental in {settings.location}.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
        {settings.howToRent.map((item) => (
          <div key={item.step} className="bg-white border border-[#5B0F1F]/12 p-7 sm:p-8">
            <p className="font-display text-3xl text-[#9A7544] tabular-nums mb-2">{item.step}.</p>
            <h2 className="font-display text-2xl font-medium text-[#5B0F1F] mb-3">{item.title}</h2>
            <p className="text-sm text-[#5C4D50] leading-relaxed">{item.description}</p>
          </div>
        ))}
      </div>

      {/* Payment Rules & Methods */}
      <div className="bg-white border border-[#5B0F1F]/12 p-7 sm:p-10 mb-12">
        <h2 className="font-display text-3xl text-[#5B0F1F] mb-4">Accepted Payment Methods</h2>
        <p className="text-sm text-[#5C4D50] mb-6">
          Each dress carries its own reservation down payment, payable prior to booking
          confirmation. Remaining rental balance and refundable security deposit are settled
          separately on pickup day.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {settings.paymentMethods.map((method) => (
            <div key={method.id} className="bg-[#F8F5EF] border border-[#5B0F1F]/10 p-5">
              <p className="text-sm font-semibold text-[#5B0F1F] mb-1">{method.label}</p>
              <p className="text-xs font-medium text-[#221719]">{method.accountName}</p>
              <p className="text-xs text-[#221719] tabular-nums mb-2">{method.accountNumber}</p>
              <p className="text-xs text-[#5C4D50] leading-relaxed">{method.instructions}</p>
            </div>
          ))}
        </div>
      </div>

      {/* A Few Things to Know */}
      <div className="mb-12">
        <h2 className="font-display text-3xl text-[#5B0F1F] mb-6">A Few Things to Know</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#5B0F1F]/12 p-6">
            <h3 className="font-display text-2xl text-[#5B0F1F] mb-2">Reservations</h3>
            <p className="text-sm text-[#5C4D50] leading-relaxed">
              {settings.thingsToKnow.reservations}
            </p>
          </div>
          <div className="bg-white border border-[#5B0F1F]/12 p-6">
            <h3 className="font-display text-2xl text-[#5B0F1F] mb-2">Fitting &amp; Sizing</h3>
            <p className="text-sm text-[#5C4D50] leading-relaxed">
              {settings.thingsToKnow.fittingAndSizing}
            </p>
          </div>
          <div className="bg-white border border-[#5B0F1F]/12 p-6">
            <h3 className="font-display text-2xl text-[#5B0F1F] mb-2">Care &amp; Returns</h3>
            <p className="text-sm text-[#5C4D50] leading-relaxed">
              {settings.thingsToKnow.careAndReturns}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <button
          type="button"
          onClick={() => onNavigate('collection')}
          className="px-6 py-3 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
        >
          Browse Dresses
        </button>
        <button
          type="button"
          onClick={() => onNavigate('booking')}
          className="px-6 py-3 border border-[#5B0F1F]/30 text-[#5B0F1F] text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
        >
          Book Now
        </button>
      </div>
    </section>
  );
}
