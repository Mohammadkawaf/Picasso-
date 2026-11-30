import { Category } from '../types';

export const CATEGORIES: Category[] = [
  // الأحذية
  {
    id: 'cat-high-heels',
    slug: 'high-heels',
    name: 'أحذية كعب عالي',
    group: 'shoes',
    groupLabel: 'الأحذية',
    description: 'تصاميم مسائية وكلاسيكية بكعب رفيع أو هندسي تضفي حضوراً أنيقاً في كل مناسبة.',
  },
  {
    id: 'cat-flats',
    slug: 'flats',
    name: 'أحذية مسطحة',
    group: 'shoes',
    groupLabel: 'الأحذية',
    description: 'أحذية باليرينا ولوفر من الجلد الطبيعي بتفاصيل ذهبية ناعمة لراحة تدوم طوال اليوم.',
  },
  {
    id: 'cat-sneakers',
    slug: 'sneakers',
    name: 'أحذية رياضية',
    group: 'shoes',
    groupLabel: 'الأحذية',
    description: 'سنيكرز جلدية عصرية تجمع بين الخفة والأناقة الراقية للإطلالات النهارية.',
  },
  {
    id: 'cat-daily-shoes',
    slug: 'daily-shoes',
    name: 'أحذية يومية',
    group: 'shoes',
    groupLabel: 'الأحذية',
    description: 'خيارات عملية متقنة الصنع تلائم العمل والمشاوير اليومية بأعلى درجات الراحة.',
  },
  {
    id: 'cat-sandals',
    slug: 'sandals',
    name: 'صنادل وشباشب',
    group: 'shoes',
    groupLabel: 'الأحذية',
    description: 'صنادل وميولز بتفاصيل معدنية فاخرة مناسبة للأجواء الدافئة والسهرات الصيفية.',
  },

  // الحقائب
  {
    id: 'cat-handbags',
    slug: 'handbags',
    name: 'حقائب يد',
    group: 'bags',
    groupLabel: 'الحقائب',
    description: 'حقائب يد هيكلية من الجلد المحبب بأقفال معدنية مطلية بالذهب لإطلالة متكاملة.',
  },
  {
    id: 'cat-shoulder-bags',
    slug: 'shoulder-bags',
    name: 'حقائب كتف',
    group: 'bags',
    groupLabel: 'الحقائب',
    description: 'حقائب كتف انسيابية بسلاسل وأحزمة جلدية قابلة للتعديل تجمع بين العملية والفخامة.',
  },
  {
    id: 'cat-evening-bags',
    slug: 'evening-bags',
    name: 'حقائب سهرة',
    group: 'bags',
    groupLabel: 'الحقائب',
    description: 'كلاتش وحقائب سهرة مطرزة ومزدانة بإكسسوارات ذهبية للمناسبات الخاصة.',
  },
  {
    id: 'cat-daily-bags',
    slug: 'daily-bags',
    name: 'حقائب يومية',
    group: 'bags',
    groupLabel: 'الحقائب',
    description: 'حقائب توت رحبة وعملية بتنظيم داخلي مدروس تناسب يومك الكامل.',
  },
  {
    id: 'cat-wallets',
    slug: 'wallets',
    name: 'محافظ نسائية',
    group: 'bags',
    groupLabel: 'الحقائب',
    description: 'محافظ جلدية أنيقة بجيوب متعددة للبطاقات والنقود وإغلاق محكم.',
  },
];

export const SHOE_SIZES = ['36', '37', '38', '39', '40', '41'];
