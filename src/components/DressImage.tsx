import { useState } from 'react';
import { Sparkles } from 'lucide-react';

export function DressImage({
  src,
  alt,
  className = ''
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-[#F1ECE3] via-[#E8D7D1]/50 to-[#F8F5EF] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <Sparkles className="w-6 h-6 text-[#9A7544] mb-2" />
        <p className="font-display text-lg text-[#5B0F1F]">{alt}</p>
        <p className="text-xs text-[#5C4D50] mt-1">AJIÉ Atelier</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
