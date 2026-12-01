import React, { useState } from 'react';
import { theme } from '../theme/theme';

interface SiraPortraitProps {
  customUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'portrait' | 'full-turquoise' | 'full-traditional';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-8 h-8 text-[10px]',
  sm: 'w-11 h-11 text-[11px]',
  md: 'w-14 h-14 text-xs',
  lg: 'w-24 h-24 text-xs',
  xl: 'w-36 h-36 sm:w-44 sm:h-44 text-xs',
};

/**
 * Affiche exclusivement le portrait officiel ou les illustrations officielles fournies de Sira.
 * Aucun robot, aucune étoile Gemini, aucun avatar généré.
 */
export const SiraPortrait: React.FC<SiraPortraitProps> = ({
  customUrl = null,
  size = 'md',
  variant = 'portrait',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  const assetMap = {
    // Versions WebP allégées (originaux JPEG conservés dans public/assets)
    portrait: '/assets/sira-official-384.webp',
    'full-turquoise': '/assets/sira-full-turquoise-600.webp',
    'full-traditional': '/assets/sira-full-traditional-600.webp',
  };

  const src = customUrl || (!imgError ? assetMap[variant] : null);

  if (variant !== 'portrait') {
    return (
      <div
        className={`relative overflow-hidden bg-white border flex items-center justify-center ${className}`}
        style={{
          borderColor: theme.palette.border,
          borderRadius: '18px',
        }}
      >
        {src && (
          <img
            src={src}
            alt="Illustration officielle de Sira"
            width={600}
            height={800}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-contain"
            onError={() => setImgError(true)}
          />
        )}
      </div>
    );
  }

  const borderColor = theme.palette.primary;

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center ${className}`}>
      <div
        className={`${SIZE_CLASSES[size]} rounded-full border-2 overflow-hidden flex items-center justify-center select-none`}
        style={{
          backgroundColor: theme.palette.tintViolet,
          borderColor,
          color: theme.palette.primary,
        }}
        title="Sira — Portrait officiel Care4All"
      >
        {src ? (
          <img
            src={src}
            alt="Portrait officiel de Sira"
            width={384}
            height={384}
            decoding="async"
            className="w-full h-full object-cover scale-[1.06]"
            onError={() => {
              if (!customUrl) setImgError(true);
            }}
          />
        ) : (
          <span className="font-display font-extrabold">SIRA</span>
        )}
      </div>
    </div>
  );
};
