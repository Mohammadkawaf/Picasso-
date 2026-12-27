import { Category, CategoryGroup, Product } from '../types';

/**
 * Normalizes additional category IDs: unique strings, excluding the primary category ID.
 */
export function getUniqueAdditionalCategoryIds(
  primaryCategoryId: string,
  additionalIds?: string[]
): string[] {
  if (!Array.isArray(additionalIds) || additionalIds.length === 0) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of additionalIds) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim();
    if (!id || id === primaryCategoryId || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

/**
 * Returns all category IDs assigned to a product (primary first, then unique additional IDs).
 */
export function getProductCategoryIds(product: Product): string[] {
  return [
    product.categoryId,
    ...getUniqueAdditionalCategoryIds(product.categoryId, product.additionalCategoryIds),
  ];
}

/**
 * Resolves additional Category objects for a product, ignoring deleted/inactive IDs.
 */
export function getProductAdditionalCategories(
  product: Product,
  categories: Category[]
): Category[] {
  const additionalIds = getUniqueAdditionalCategoryIds(
    product.categoryId,
    product.additionalCategoryIds
  );
  if (additionalIds.length === 0) return [];
  const catById = new Map(categories.map((c) => [c.id, c]));
  return additionalIds
    .map((id) => catById.get(id))
    .filter((c): c is Category => Boolean(c));
}

/**
 * Returns all Category objects assigned to a product (primary first).
 */
export function getProductAllCategories(
  product: Product,
  categories: Category[]
): Category[] {
  const ids = getProductCategoryIds(product);
  const catById = new Map(categories.map((c) => [c.id, c]));
  return ids
    .map((id) => catById.get(id))
    .filter((c): c is Category => Boolean(c));
}

/**
 * True if a product belongs to the given category (either primary or additional).
 */
export function productBelongsToCategory(
  product: Product,
  category: Pick<Category, 'id' | 'slug'>
): boolean {
  if (product.categoryId === category.id || product.categorySlug === category.slug) {
    return true;
  }
  return Boolean(product.additionalCategoryIds?.includes(category.id));
}

/**
 * True if a product belongs to the given top-level group (shoes/bags) via primary or additional category.
 */
export function productBelongsToGroup(
  product: Product,
  group: CategoryGroup,
  categories: Category[]
): boolean {
  if (product.group === group) return true;
  const additional = getProductAdditionalCategories(product, categories);
  return additional.some((cat) => cat.group === group);
}
