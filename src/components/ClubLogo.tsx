import React, { useState } from 'react';
import { APP_CONFIG } from '../config/appConfig';

interface ClubLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-9 w-9 p-0.5',
  md: 'h-14 w-14 p-1',
  lg: 'h-16 w-16 p-1',
};

export const ClubLogo: React.FC<ClubLogoProps> = ({
  size = 'sm',
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white border border-crimson-600/30 shadow-xs ${SIZE_CLASSES[size]} ${className}`}
    >
      {!hasError ? (
        <img
          src={APP_CONFIG.clubLogoPath}
          alt="Escudo oficial Chapultepec Voleibol"
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="h-full w-full rounded-full object-contain"
        />
      ) : (
        <span className="font-display text-sm font-bold text-crimson-600">
          CV
        </span>
      )}
    </div>
  );
};
