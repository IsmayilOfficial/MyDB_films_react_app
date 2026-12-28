import { useEffect, useState } from 'react';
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

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[var(--cinema-surface-subtle)] text-[var(--cinema-faint)] select-none ${className}`}
      >
        {variant === 'portrait' ? (
          <span className="font-display text-lg font-semibold tracking-tight text-[var(--cinema-muted)]">
            {getInitials(label || alt)}
          </span>
        ) : (
          <div className="flex flex-col items-center gap-2 px-4 text-center">
            <Film className="h-6 w-6 text-[var(--cinema-faint)]" strokeWidth={1.5} />
            {label && (
              <span className="line-clamp-2 text-xs font-medium text-[var(--cinema-muted)]">
                {label}
              </span>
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
