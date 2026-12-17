import React from 'react';
import { BrandMark } from './BrandMark';
import { useRituals } from '../store/RitualsContext';

interface PartnerHeaderProps {
  brandTitle: string;
  badgeText?: string;
  email: string;
}

export function PartnerHeader({ brandTitle, badgeText, email }: PartnerHeaderProps) {
  const { logout } = useRituals();

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest/90 backdrop-blur-md border-b border-light-outline-variant/80 shadow-[0_1px_12px_rgba(6,59,46,0.05)]">
      <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm">
            <BrandMark className="w-10 h-10" />
            <span className="font-headline text-title-lg text-light-on-surface whitespace-nowrap">{brandTitle}</span>
          </div>
          {badgeText && (
            <span className="hidden sm:inline-flex px-3 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap">
              {badgeText}
            </span>
          )}
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <span className="hidden md:inline px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface-variant">
            {email}
          </span>
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:border-light-primary hover:bg-light-surface-container-low whitespace-nowrap cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
