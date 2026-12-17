import React from 'react';
import ritualsLogo from '../assets/images/rituals-logo.jpg';

interface BrandMarkProps {
  className?: string;
}

/**
 * Shared circular Rituals logo mark used across headers and auth screens.
 */
export function BrandMark({ className = 'w-9 h-9' }: BrandMarkProps) {
  return (
    <img
      src={ritualsLogo}
      alt=""
      aria-hidden="true"
      className={`${className} rounded-full object-cover ring-1 ring-light-outline-variant shrink-0`}
    />
  );
}
