import type { Category } from '@/types';

/** Stable, non-empty filter key for a category (slug, else numeric id). Shared so every link filters the same way. */
export function categoryKey(cat: Pick<Category, 'id' | 'slug'>): string {
  const slug = cat.slug?.trim();
  return slug || String(cat.id);
}

export const categoryHref = (cat: Pick<Category, 'id' | 'slug'>) => `/explore?category=${encodeURIComponent(categoryKey(cat))}`;
