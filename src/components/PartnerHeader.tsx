import React from 'react';
import { useRituals } from '../store/RitualsContext';

interface PartnerHeaderProps {
  brandTitle: string;
  badgeText?: string;
  email: string;
}

export function PartnerHeader({ brandTitle, badgeText, email }: PartnerHeaderProps) {
  const { navigate } = useRituals();

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-[1280px] mx-auto px-gutter-md md:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md">
              R
            </span>
            <span className="font-headline text-title-lg text-light-on-surface whitespace-nowrap">{brandTitle}</span>
          </div>
          {badgeText && (
            <span className="hidden sm:inline-flex px-3 py-1 rounded-full bg-light-surface-container text-light-primary font-label text-label-sm whitespace-nowrap">
              {badgeText}
            </span>
          )}
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <span className="hidden md:inline font-mono text-mono-sm text-light-on-surface-variant">{email}</span>
          <button
            type="button"
            onClick={() => navigate('login')}
            className="px-4 py-2 rounded-full border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap cursor-pointer"
          >
            Switch role
          </button>
        </div>
      </div>
    </header>
  );
}
