import { useState } from 'react';
import { Film } from 'lucide-react';
import { getInitials } from '../lib/format';

interface SafeImageProps {
  src: string | null;
  alt: string;
  className?: string;
  variant?: 'poster' | 'backdrop' | 'portrait';
  label?: string;
  loading?: 'lazy' | 'eager';
}

export function SafeImage({
  src,
  alt,
  className = '',
  variant = 'poster',
  label,
  loading = 'lazy',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1C22] via-[#141418] to-[#0E0E11] text-[#71717A] select-none ${className}`}
      >
        {variant === 'portrait' ? (
          <span className="font-display text-lg font-semibold tracking-tight text-[#A1A1AA]">
            {getInitials(label || alt)}
          </span>
        ) : (
          <div className="flex flex-col items-center gap-2 px-4 text-center">
            <Film className="h-6 w-6 text-[#52525B]" strokeWidth={1.5} />
            {label && (
              <span className="line-clamp-2 text-xs font-medium text-[#A1A1AA]">{label}</span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}
