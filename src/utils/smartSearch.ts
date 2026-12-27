import { Category, Product } from '../types';
import { isProductSizeAvailable, isProductVariantAvailable } from '../config/storeConfig';
import { getProductAdditionalCategories } from './productCategories';

export interface SmartSearchResult {
  product: Product;
  score: number;
  matchedColors: string[];
  matchedSizes: string[];
  matchedTokenCount: number;
  totalTokenCount: number;
  isExactAllMatch: boolean;
  /** True if the user asked for a specific size on this product but it is out of stock */
  unavailableRequestedSizes: string[];
}

export const POPULAR_SEARCH_CHIPS = [
  'كعب عالي أسود',
  'حقيبة يد',
  'صندل بيج',
  'حذاء رياضي',
  'مقاس 38',
  'ذهبي سهرة',
];

const STOP_WORDS = new Set([
  'نمره',
  'نمر',
  'مقاس',
  'مقاسات',
  'قياس',
  'قياسات',
  'لون',
  'بلون',
  'الوان',
  'في',
  'من',
  'علي',
  'عن',
  'مع',
  'او',
  'و',
  'الي',
  'بدي',
  'اريد',
  'عندكم',
  'متوفر',
]);

/**
 * Bidirectional synonym groups using normalized Arabic / lowercase English forms.
 */
const SYNONYM_GROUPS: string[][] = [
  // Product groups
  ['حذاء', 'احذيه', 'شوز', 'كندره', 'كنادر', 'صباط', 'بوط', 'بوت', 'جزمه', 'footwear', 'shoe', 'shoes'],
  ['حقيبه', 'حقائب', 'شنطه', 'شنط', 'شنته', 'شنتايه', 'شنتات', 'جزدان', 'جزدانات', 'باغ', 'handbag', 'bag', 'bags'],
  // Shoe categories & styles
  ['كعب', 'كعوب', 'عالي', 'عاليه', 'ستيليتو', 'هيلز', 'سهره', 'سواريه', 'heels', 'heel'],
  ['مسطح', 'مسطحه', 'فلات', 'باليرينا', 'ناطي', 'بدون كعب', 'واطي', 'flat', 'flats'],
  ['رياضي', 'رياضيه', 'سنيكرز', 'سنيكر', 'سبور', 'سبورت', 'مشي', 'كوتشي', 'ترينر', 'sneaker', 'sneakers', 'sport'],
  ['صندل', 'صنادل', 'شبشب', 'شباشب', 'سليبر', 'شحاطه', 'شحاط', 'مفتوح', 'صيفي', 'sandal', 'slipper'],
  ['يومي', 'يوميه', 'عملي', 'عمليه', 'كاجوال', 'مريح', 'مريحه', 'لوفر', 'daily', 'casual'],
  // Bag categories & styles
  ['كلاتش', 'محفظه', 'محافظ', 'بورتفيه', 'بورتيفو', 'واليت', 'wallet', 'clutch'],
  ['كتف', 'كروس', 'كروس بودي', 'سلاسل', 'سلسله', 'جانبيه', 'crossbody', 'shoulder'],
  // Colors
  ['اسود', 'سوداء', 'سودا', 'سود', 'بلاك', 'كحل', 'black', 'noir'],
  ['ابيض', 'بيضاء', 'بيضا', 'بيض', 'لؤلؤي', 'لولوي', 'سكري', 'اوف وايت', 'عاجي', 'white', 'ivory'],
  ['بيج', 'نود', 'كريمي', 'كريم', 'رملي', 'شوفان', 'beige', 'nude', 'cream'],
  ['ذهبي', 'دهبي', 'شامبين', 'جولد', 'قش', 'gold', 'champagne'],
  ['فضي', 'سيلفر', 'معدني', 'silver'],
  ['بني', 'كاكاو', 'شوكولا', 'عسلي', 'جملي', 'هافان', 'قرفه', 'كراميل', 'brown', 'camel', 'tan'],
  ['احمر', 'حمراء', 'حمرا', 'نبيذي', 'نبيتي', 'خمري', 'عنابي', 'برغندي', 'ريد', 'red', 'burgundy', 'wine'],
  ['وردي', 'زهري', 'بينك', 'فوشيا', 'كشمير', 'روز', 'pink', 'rose'],
  ['ازرق', 'زرقاء', 'زرقا', 'كحلي', 'سماوي', 'بيبي بلو', 'نيفي', 'blue', 'navy'],
  ['اخضر', 'خضراء', 'خضرا', 'زيتي', 'زمردي', 'منت', 'فستقي', 'green', 'olive'],
  ['رمادي', 'رصاصي', 'سكني', 'غري', 'سلفر', 'gray', 'grey'],
  ['موف', 'بنفسجي', 'ليلكي', 'لافندر', 'purple', 'lavender'],
  // Materials
  ['جلد', 'ليذر', 'طبيعي', 'leather'],
  ['شمواه', 'شامواه', 'مخمل', 'سويد', 'قطيفه', 'suede', 'velvet'],
  ['ساتان', 'حرير', 'satin', 'silk'],
  ['لامع', 'لكيه', 'ورنيش', 'ملمع', 'patent'],
];

const TOKEN_SYNONYM_MAP = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    const norm = normalizeTerm(term);
    if (!norm) continue;
    const existing = TOKEN_SYNONYM_MAP.get(norm) || [];
    for (const alt of group) {
      const altNorm = normalizeTerm(alt);
      if (altNorm && altNorm !== norm && !existing.includes(altNorm)) {
        existing.push(altNorm);
      }
    }
    TOKEN_SYNONYM_MAP.set(norm, existing);
  }
}

export function normalizeDigitsToLatin(raw: string): string {
  return raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function normalizeTerm(raw: string): string {
  return normalizeDigitsToLatin(raw)
    .toLowerCase()
    // Remove Arabic diacritics (tashkeel) and tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Unify Alef forms
    .replace(/[إأآٱ]/g, 'ا')
    // Unify Alif Maqsura -> Ya
    .replace(/ى/g, 'ي')
    // Unify Ta Marbuta -> Ha
    .replace(/ة/g, 'ه')
    // Remove punctuation except spaces and hyphens inside codes
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeArabicText(raw: string): string {
  return normalizeTerm(raw);
}

/**
 * Strip leading definite article "ال" when word is long enough to keep stem meaningful.
 */
function stripDefiniteArticle(word: string): string {
  if (word.startsWith('ال') && word.length >= 4) {
    return word.slice(2);
  }
  return word;
}

/**
 * Lightweight Arabic plural/suffix stem fallback (very conservative to avoid false matches).
 */
function stemArabicToken(word: string): string {
  const base = stripDefiniteArticle(word);
  if (base.length >= 5 && (base.endsWith('ات') || base.endsWith('ين') || base.endsWith('ون'))) {
    return base.slice(0, -2);
  }
  return base;
}

function tokenizeQuery(rawQuery: string): {
  normalizedFull: string;
  tokens: string[];
  sizeTokens: Set<string>;
} {
  const normalizedFull = normalizeArabicText(rawQuery);
  if (!normalizedFull) {
    return { normalizedFull: '', tokens: [], sizeTokens: new Set() };
  }

  const rawParts = normalizedFull
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const tokens: string[] = [];
  const sizeTokens = new Set<string>();

  for (const part of rawParts) {
    const bare = stripDefiniteArticle(part);
    if (!part || (STOP_WORDS.has(part) && rawParts.length > 1) || (STOP_WORDS.has(bare) && rawParts.length > 1)) {
      continue;
    }

    // Detect numeric shoe size (34–45)
    if (/^\d{2}$/.test(part)) {
      const n = Number(part);
      if (n >= 34 && n <= 45) {
        sizeTokens.add(part);
      }
    }

    if (!tokens.includes(part)) {
      tokens.push(part);
    }
  }

  // Fallback if user only typed stop words
  if (tokens.length === 0 && rawParts.length > 0) {
    return { normalizedFull, tokens: rawParts, sizeTokens };
  }

  return { normalizedFull, tokens, sizeTokens };
}

/**
 * Compute bounded Levenshtein distance for typo tolerance (max threshold 2).
 */
function editDistanceWithin(a: string, b: string, maxDist: number): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > maxDist) return false;

  const dp = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) dp[j] = j;

  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    let rowMin = dp[0];
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
      if (dp[j] < rowMin) rowMin = dp[j];
    }
    if (rowMin > maxDist) return false;
  }

  return dp[b.length] <= maxDist;
}

function fieldContainsToken(
  fieldText: string,
  fieldWords: string[],
  token: string,
  allowFuzzy: boolean
): 'exact' | 'prefix' | 'substring' | 'fuzzy' | null {
  if (!fieldText) return null;
  const bare = stripDefiniteArticle(token);
  const stem = stemArabicToken(token);

  if (fieldWords.some((w) => w === token || w === bare || stripDefiniteArticle(w) === bare)) {
    return 'exact';
  }
  if (bare.length >= 2 && fieldWords.some((w) => stripDefiniteArticle(w).startsWith(bare) || w.startsWith(bare))) {
    return 'prefix';
  }
  if (bare.length >= 2 && fieldText.includes(bare)) {
    return 'substring';
  }
  if (stem.length >= 3 && fieldText.includes(stem)) {
    return 'substring';
  }
  if (allowFuzzy && bare.length >= 4) {
    const maxDist = bare.length >= 8 ? 2 : 1;
    if (fieldWords.some((w) => {
      const wb = stripDefiniteArticle(w);
      return wb.length >= 3 && editDistanceWithin(wb, bare, maxDist);
    })) {
      return 'fuzzy';
    }
  }
  return null;
}

function expandTokenSynonyms(token: string): string[] {
  const candidates = new Set<string>();
  const forms = [token, stripDefiniteArticle(token), stemArabicToken(token)];
  for (const f of forms) {
    const alts = TOKEN_SYNONYM_MAP.get(f);
    if (alts) {
      for (const a of alts) candidates.add(a);
    }
  }
  return Array.from(candidates);
}

interface IndexedProduct {
  product: Product;
  nameNorm: string;
  nameWords: string[];
  skuNorm: string;
  catNorm: string;
  catWords: string[];
  groupText: string;
  groupWords: string[];
  materialNorm: string;
  materialWords: string[];
  descNorm: string;
  descWords: string[];
  colors: Array<{ original: string; norm: string; words: string[]; id: string }>;
}

function indexProduct(product: Product, allCategories?: Category[]): IndexedProduct {
  const nameNorm = normalizeArabicText(product.name);
  const skuNorm = normalizeArabicText(product.sku);
  const extraCategories = allCategories
    ? getProductAdditionalCategories(product, allCategories)
    : [];
  const catNamesCombined = [
    product.categoryName,
    ...extraCategories.map((c) => c.name),
  ]
    .filter(Boolean)
    .join(' ');
  const catNorm = normalizeArabicText(catNamesCombined);
  const hasShoesGroup =
    product.group === 'shoes' || extraCategories.some((c) => c.group === 'shoes');
  const hasBagsGroup =
    product.group === 'bags' || extraCategories.some((c) => c.group === 'bags');
  const groupText = [
    hasShoesGroup ? 'احذيه حذاء شوز كندره footwear shoes' : '',
    hasBagsGroup ? 'حقائب حقيبه شنطه شنط جزدان bags handbags' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const materialNorm = normalizeArabicText(product.material || '');
  const descNorm = normalizeArabicText(product.description || '');

  return {
    product,
    nameNorm,
    nameWords: nameNorm.split(/\s+/).filter(Boolean),
    skuNorm,
    catNorm,
    catWords: catNorm.split(/\s+/).filter(Boolean),
    groupText,
    groupWords: groupText.split(/\s+/).filter(Boolean),
    materialNorm,
    materialWords: materialNorm.split(/\s+/).filter(Boolean),
    descNorm,
    descWords: descNorm.split(/\s+/).filter(Boolean),
    colors: product.colors.map((c) => {
      const norm = normalizeArabicText(c.name);
      return {
        original: c.name,
        id: c.id,
        norm,
        words: norm.split(/\s+/).filter(Boolean),
      };
    }),
  };
}

function evaluateTokenAgainstProduct(
  indexed: IndexedProduct,
  token: string,
  sizeTokens: Set<string>
): {
  score: number;
  matched: boolean;
  matchedColor?: string;
  matchedColorId?: string;
  matchedSize?: string;
  unavailableSize?: string;
} {
  const { product } = indexed;
  let score = 0;
  let matched = false;
  let matchedColor: string | undefined;
  let matchedColorId: string | undefined;
  let matchedSize: string | undefined;
  let unavailableSize: string | undefined;

  // 1. Numeric size intent (real stock check!)
  if (sizeTokens.has(token)) {
    const hasSizeDefined = Boolean(product.sizes?.includes(token));
    const isAvailable = hasSizeDefined && isProductSizeAvailable(product, token);
    if (isAvailable) {
      return { score: 30, matched: true, matchedSize: token };
    }
    if (hasSizeDefined) {
      // Product exists in that size historically, but currently sold out
      unavailableSize = token;
    }
  }

  // 2. Direct SKU match (for codes like PIC-101 or 101)
  if (indexed.skuNorm && indexed.skuNorm.includes(token)) {
    score = Math.max(score, 32);
    matched = true;
  }

  // 3. Direct Name match
  const nameHit = fieldContainsToken(indexed.nameNorm, indexed.nameWords, token, true);
  if (nameHit) {
    score = Math.max(score, nameHit === 'exact' ? 28 : nameHit === 'prefix' ? 24 : nameHit === 'substring' ? 20 : 14);
    matched = true;
  }

  // 4. Colors match
  for (const col of indexed.colors) {
    const colHit = fieldContainsToken(col.norm, col.words, token, true);
    if (colHit) {
      const colScore = colHit === 'exact' ? 24 : colHit === 'prefix' ? 20 : 15;
      if (colScore >= score) {
        score = colScore;
      }
      matched = true;
      matchedColor = col.original;
      matchedColorId = col.id;
      break;
    }
  }

  // 5. Category match
  const catHit = fieldContainsToken(indexed.catNorm, indexed.catWords, token, true);
  if (catHit) {
    score = Math.max(score, catHit === 'exact' ? 22 : catHit === 'prefix' ? 18 : 14);
    matched = true;
  }

  // 6. Group match (shoes/bags)
  const grpHit = fieldContainsToken(indexed.groupText, indexed.groupWords, token, false);
  if (grpHit) {
    score = Math.max(score, 16);
    matched = true;
  }

  // 7. Material match
  const matHit = fieldContainsToken(indexed.materialNorm, indexed.materialWords, token, true);
  if (matHit) {
    score = Math.max(score, matHit === 'exact' ? 18 : 14);
    matched = true;
  }

  // 8. Description match
  const descHit = fieldContainsToken(indexed.descNorm, indexed.descWords, token, false);
  if (descHit) {
    score = Math.max(score, descHit === 'exact' ? 12 : descHit === 'prefix' ? 10 : 8);
    matched = true;
  }

  // 9. Synonym expansion (checks name, color, category, group, material, description)
  if (!matched || score < 16) {
    const synonyms = expandTokenSynonyms(token);
    for (const syn of synonyms) {
      const synIsMulti = syn.includes(' ');
      if (
        (synIsMulti && indexed.nameNorm.includes(syn)) ||
        (!synIsMulti && fieldContainsToken(indexed.nameNorm, indexed.nameWords, syn, false))
      ) {
        score = Math.max(score, 18);
        matched = true;
      }
      for (const col of indexed.colors) {
        if (
          (synIsMulti && col.norm.includes(syn)) ||
          (!synIsMulti && fieldContainsToken(col.norm, col.words, syn, false))
        ) {
          score = Math.max(score, 18);
          matched = true;
          if (!matchedColor) {
            matchedColor = col.original;
            matchedColorId = col.id;
          }
        }
      }
      if (
        (synIsMulti && indexed.catNorm.includes(syn)) ||
        (!synIsMulti && fieldContainsToken(indexed.catNorm, indexed.catWords, syn, false))
      ) {
        score = Math.max(score, 16);
        matched = true;
      }
      if (
        !synIsMulti &&
        fieldContainsToken(indexed.groupText, indexed.groupWords, syn, false)
      ) {
        score = Math.max(score, 13);
        matched = true;
      }
      if (
        !synIsMulti &&
        fieldContainsToken(indexed.materialNorm, indexed.materialWords, syn, false)
      ) {
        score = Math.max(score, 13);
        matched = true;
      }
      if (
        (synIsMulti && indexed.descNorm.includes(syn)) ||
        (!synIsMulti && fieldContainsToken(indexed.descNorm, indexed.descWords, syn, false))
      ) {
        score = Math.max(score, 9);
        matched = true;
      }
    }
  }

  return {
    score,
    matched,
    matchedColor,
    matchedColorId,
    matchedSize,
    unavailableSize,
  };
}

/**
 * Smart multi-field Arabic-aware product search with ranking, synonyms,
 * typo tolerance, and real-stock size verification.
 */
export function searchProductsSmart(
  products: Product[],
  rawQuery: string,
  categories?: Category[]
): SmartSearchResult[] {
  const { normalizedFull, tokens, sizeTokens } = tokenizeQuery(rawQuery);
  if (!normalizedFull || tokens.length === 0) {
    return products.map((product) => ({
      product,
      score: 0,
      matchedColors: [],
      matchedSizes: [],
      matchedTokenCount: 0,
      totalTokenCount: 0,
      isExactAllMatch: true,
      unavailableRequestedSizes: [],
    }));
  }

  const allResults: SmartSearchResult[] = [];

  for (const product of products) {
    const indexed = indexProduct(product, categories);
    let totalScore = 0;
    let matchedTokenCount = 0;
    const matchedColors: string[] = [];
    const matchedColorIds: string[] = [];
    const matchedSizes: string[] = [];
    const unavailableRequestedSizes: string[] = [];

    // Full phrase bonus in name or description
    if (indexed.nameNorm.includes(normalizedFull)) {
      totalScore += 45;
    } else if (indexed.catNorm.includes(normalizedFull)) {
      totalScore += 28;
    } else if (indexed.descNorm.includes(normalizedFull)) {
      totalScore += 14;
    }

    for (const token of tokens) {
      const res = evaluateTokenAgainstProduct(indexed, token, sizeTokens);
      if (res.matched) {
        matchedTokenCount += 1;
        totalScore += res.score;
        if (res.matchedColor && !matchedColors.includes(res.matchedColor)) {
          matchedColors.push(res.matchedColor);
        }
        if (res.matchedColorId && !matchedColorIds.includes(res.matchedColorId)) {
          matchedColorIds.push(res.matchedColorId);
        }
        if (res.matchedSize && !matchedSizes.includes(res.matchedSize)) {
          matchedSizes.push(res.matchedSize);
        }
      } else if (res.unavailableSize && !unavailableRequestedSizes.includes(res.unavailableSize)) {
        unavailableRequestedSizes.push(res.unavailableSize);
      }
    }

    if (matchedTokenCount === 0) continue;

    // Bonus when BOTH a matched color and a matched size are actually available together!
    if (matchedColorIds.length > 0 && matchedSizes.length > 0) {
      const comboAvailable = matchedColorIds.some((cId) =>
        matchedSizes.some((sz) => isProductVariantAvailable(product, cId, sz))
      );
      if (comboAvailable) {
        totalScore += 25;
      }
    }

    const isExactAllMatch = matchedTokenCount === tokens.length;
    if (isExactAllMatch) {
      totalScore += 35;
    }

    // Small tie-breakers favoring in-stock / featured pieces
    if (product.stock > 0) totalScore += 4;
    if (product.isBestSeller) totalScore += 2;
    if (product.isNew) totalScore += 1;

    allResults.push({
      product,
      score: totalScore,
      matchedColors,
      matchedSizes,
      matchedTokenCount,
      totalTokenCount: tokens.length,
      isExactAllMatch,
      unavailableRequestedSizes,
    });
  }

  // Prefer products matching ALL tokens when at least one exists;
  // otherwise keep partial matches sorted by token coverage then score.
  const exactMatches = allResults.filter((r) => r.isExactAllMatch);
  const finalPool = exactMatches.length > 0 ? exactMatches : allResults;

  finalPool.sort((a, b) => {
    if (b.matchedTokenCount !== a.matchedTokenCount) {
      return b.matchedTokenCount - a.matchedTokenCount;
    }
    return b.score - a.score;
  });

  return finalPool;
}
