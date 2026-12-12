import { useEffect, useState } from 'react';
import {
  Coffee,
  Cookie,
  CupSoda,
  Droplets,
  Heart,
  Package,
  ShoppingBasket,
  Sparkles,
  Wheat,
} from 'lucide-react';
import { getCategoryVisualMeta } from '../constants/defaults';

interface ProductImageProps {
  src?: string;
  alt: string;
  category?: string;
  className?: string;
  imgClassName?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function CategoryIcon({
  category,
  className = 'w-6 h-6',
}: {
  category: string;
  className?: string;
}) {
  const { symbol } = getCategoryVisualMeta(category);
  switch (symbol) {
    case 'grain':
      return <Wheat className={className} />;
    case 'wheat':
      return <ShoppingBasket className={className} />;
    case 'oil':
      return <Droplets className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'cookie':
      return <Cookie className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'cup':
      return <CupSoda className={className} />;
    default:
      return <Package className={className} />;
  }
}

export function ProductImage({
  src,
  alt,
  category = '',
  className = '',
  imgClassName = 'w-full h-full object-contain',
  size = 'md',
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const validSrc = Boolean(src && src.trim().length > 0 && !failed);
  const meta = getCategoryVisualMeta(category);

  if (validSrc) {
    return (
      <div className={`relative overflow-hidden bg-slate-50 ${className}`}>
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={imgClassName}
        />
      </div>
    );
  }

  const iconSize = size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';

  return (
    <div
      className={`relative overflow-hidden flex flex-col items-center justify-center p-3 text-center bg-slate-50 ${meta.accentText} ${className}`}
      aria-label={alt}
    >
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${meta.accentBg}`}>
        <CategoryIcon category={category} className={`${iconSize} opacity-80`} />
      </div>
      {size !== 'sm' && (
        <span className="mt-2 text-[13px] font-medium line-clamp-2 text-slate-600 leading-tight max-w-[90%]">
          {alt}
        </span>
      )}
    </div>
  );
}
