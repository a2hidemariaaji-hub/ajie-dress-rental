import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { DRESS_COLLECTIONS } from '../data/defaults.ts';
import type { Dress } from '../types/ajie.ts';
import { DressCard } from './DressCard.tsx';

interface CollectionPageProps {
  dresses: Dress[];
  isAdmin?: boolean;
  onAddDress?: () => void;
  onViewDress: (dress: Dress) => void;
  onBookDress: (dress: Dress) => void;
}

const CATEGORIES = ['All', ...DRESS_COLLECTIONS];

export function CollectionPage({
  dresses,
  isAdmin = false,
  onAddDress,
  onViewDress,
  onBookDress
}: CollectionPageProps) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSize, setSelectedSize] = useState('All');
  const [selectedAvailability, setSelectedAvailability] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const activeDresses = useMemo(
    () => dresses.filter((d) => d.status !== 'archived'),
    [dresses]
  );

  const uniqueSizes = useMemo(() => {
    const sizes = Array.from(new Set(activeDresses.map((d) => d.size)));
    return ['All', ...sizes];
  }, [activeDresses]);

  const filteredDresses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeDresses.filter((d) => {
      if (selectedCategory !== 'All' && d.category !== selectedCategory) return false;
      if (selectedSize !== 'All' && d.size !== selectedSize) return false;
      if (selectedAvailability !== 'All' && d.status !== selectedAvailability) return false;
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.code.toLowerCase().includes(q) &&
        !d.color.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeDresses, selectedCategory, selectedSize, selectedAvailability, searchQuery]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
        <div className="max-w-2xl">
          <p className="text-xs tracking-[0.2em] uppercase text-[#9A7544] font-medium mb-2">
            Find Your Dress
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#5B0F1F] mb-3">
            Dress Collection
          </h1>
          <p className="text-sm sm:text-base text-[#5C4D50] leading-relaxed">
            Explore our collection of dresses for every special occasion. Browse different styles,
            then filter by category, size, or availability to find the perfect dress for your event.
          </p>
        </div>

        {isAdmin && onAddDress && (
          <button
            type="button"
            onClick={onAddDress}
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.12em] uppercase whitespace-nowrap shrink-0 self-start sm:self-end hover:bg-[#430A16] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add New Dress
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 pb-5 border-b border-[#5B0F1F]/12 mb-6">
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`px-4 py-2 text-xs font-medium tracking-wide whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#5B0F1F] text-[#F8F5EF]'
                  : 'bg-white border border-[#5B0F1F]/15 text-[#5C4D50] hover:text-[#5B0F1F]'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Search & Select Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5C4D50] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by dress name, code, or color..."
            className="w-full bg-white border border-[#5B0F1F]/18 pl-10 pr-4 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
          />
        </div>

        <select
          value={selectedSize}
          onChange={(e) => setSelectedSize(e.target.value)}
          aria-label="Filter by size"
          className="w-full bg-white border border-[#5B0F1F]/18 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
        >
          {uniqueSizes.map((size) => (
            <option key={size} value={size}>
              {size === 'All' ? 'All Sizes' : `Size: ${size}`}
            </option>
          ))}
        </select>

        <select
          value={selectedAvailability}
          onChange={(e) => setSelectedAvailability(e.target.value)}
          aria-label="Filter by availability"
          className="w-full bg-white border border-[#5B0F1F]/18 px-3.5 py-2.5 text-sm text-[#221719] focus:outline-none focus:border-[#5B0F1F]"
        >
          <option value="All">All Availability Statuses</option>
          <option value="available">Available Only</option>
          <option value="unavailable">Currently Unavailable</option>
          <option value="maintenance">In Maintenance</option>
        </select>
      </div>

      {filteredDresses.length === 0 ? (
        <div className="bg-white border border-[#5B0F1F]/12 p-12 text-center">
          <h2 className="font-display text-2xl text-[#5B0F1F] mb-2">No dresses match your filters</h2>
          <p className="text-sm text-[#5C4D50] mb-5">
            Try clearing one of the filters or viewing all available pieces.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSelectedSize('All');
              setSelectedAvailability('All');
              setSearchQuery('');
            }}
            className="px-5 py-2.5 bg-[#5B0F1F] text-[#F8F5EF] text-xs font-medium tracking-[0.12em] uppercase cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredDresses.map((dress) => (
            <DressCard
              key={dress.id}
              dress={dress}
              onViewDetails={onViewDress}
              onBookNow={onBookDress}
            />
          ))}
        </div>
      )}
    </section>
  );
}
