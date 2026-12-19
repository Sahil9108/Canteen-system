import { useState } from 'react';
import { Coffee, Cookie, Flame, Sandwich, Utensils } from 'lucide-react';
import type { MenuItem } from '../../types';

interface FoodVisualProps {
  item: Pick<MenuItem, 'name' | 'category' | 'imageUrl'>;
  className?: string;
}

function getCategoryPalette(category: string): {
  bg: string;
  accent: string;
  icon: typeof Utensils;
} {
  const normalized = category.toLowerCase();
  if (normalized.includes('beverage') || normalized.includes('drink') || normalized.includes('chai')) {
    return { bg: 'from-[#EFF6FF] to-[#E0F2FE]', accent: 'text-[#0369A1]', icon: Coffee };
  }
  if (normalized.includes('snack')) {
    return { bg: 'from-[#FFF7ED] to-[#FFEDD5]', accent: 'text-[#C2410C]', icon: Cookie };
  }
  if (normalized.includes('maggi') || normalized.includes('fast')) {
    return { bg: 'from-[#FEF3C7] to-[#FDE68A]/70', accent: 'text-[#B45309]', icon: Sandwich };
  }
  if (normalized.includes('special')) {
    return { bg: 'from-[#FEF2F2] to-[#FEE2E2]', accent: 'text-[#B91C1C]', icon: Flame };
  }
  return { bg: 'from-[#ECFDF5] to-[#D1FAE5]', accent: 'text-[#047857]', icon: Utensils };
}

export function FoodVisual({ item, className = '' }: FoodVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const palette = getCategoryPalette(item.category);
  const Icon = palette.icon;

  const resolvedSrc = item.imageUrl
    ? item.imageUrl.replace(/^\/src\/assets\//, './src/assets/')
    : '';

  if (resolvedSrc && !imgFailed) {
    return (
      <img
        src={resolvedSrc}
        alt={item.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full bg-gradient-to-br ${palette.bg} flex flex-col items-center justify-center p-4 text-center ${className}`}
      role="img"
      aria-label={`${item.name} illustration`}
    >
      <div className="w-12 h-12 rounded-2xl bg-white/80 flex items-center justify-center mb-2 shadow-sm">
        <Icon className={`w-6 h-6 ${palette.accent}`} strokeWidth={1.75} />
      </div>
      <span className="text-xs font-medium text-slate-600 line-clamp-1 max-w-[160px]">
        {item.category}
      </span>
    </div>
  );
}
