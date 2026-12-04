import React, { useState } from 'react';
import { resolveMediaUrl } from '../store/apiClient';
import { Product } from '../types';

interface ProductVisualProps {
  product: Product;
}

const TONE_STYLES: Record<NonNullable<Product['visualTone']>, { bg: string; icon: string; accent: string }> = {
  citrus: {
    bg: 'bg-gradient-to-br from-[#FFF3D6] via-[#FFE0B2] to-[#FFD180]',
    icon: 'local_drink',
    accent: 'text-[#8C5000]',
  },
  berry: {
    bg: 'bg-gradient-to-br from-[#FFE4E6] via-[#FFDAD6] to-[#FECDD3]',
    icon: 'local_bar',
    accent: 'text-[#7E2500]',
  },
  tropical: {
    bg: 'bg-gradient-to-br from-[#DCFCE7] via-[#C4EED0] to-[#BBF7D0]',
    icon: 'nutrition',
    accent: 'text-[#146C2E]',
  },
  mart: {
    bg: 'bg-gradient-to-br from-[#EDEDF9] via-[#E0E1F4] to-[#D9D9E5]',
    icon: 'inventory_2',
    accent: 'text-[#0036B1]',
  },
};

export function ProductVisual({ product }: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const resolvedSrc = resolveMediaUrl(product.imageUrl);

  if (resolvedSrc && !imgFailed) {
    return (
      <img
        src={resolvedSrc}
        alt={product.imageAlt || product.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`w-full h-40 object-cover ${!product.available ? 'grayscale opacity-60' : ''}`}
      />
    );
  }

  const tone = TONE_STYLES[product.visualTone ?? (product.store === 'Juice & Fruit Bar' ? 'citrus' : 'mart')];

  return (
    <div
      className={`w-full h-40 ${tone.bg} flex flex-col items-center justify-center gap-gutter-xs px-gutter-md ${
        !product.available ? 'grayscale opacity-60' : ''
      }`}
    >
      <span className={`material-symbols-outlined text-display-lg ${tone.accent}`} aria-hidden="true">
        {tone.icon}
      </span>
      <span className={`font-label text-label-sm ${tone.accent}`}>{product.store}</span>
    </div>
  );
}
