// Keys match the check constraint in the categories migration.
export const CATEGORIES = ['hair', 'barber', 'nails', 'makeup', 'brows', 'depilation', 'massage', 'face'] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_PICTURES: Record<Category, number> = {
  hair: require('../../assets/categories/hair.png'),
  barber: require('../../assets/categories/barber.png'),
  nails: require('../../assets/categories/nails.png'),
  makeup: require('../../assets/categories/makeup.png'),
  brows: require('../../assets/categories/brows.png'),
  depilation: require('../../assets/categories/depilation.png'),
  massage: require('../../assets/categories/massage.png'),
  face: require('../../assets/categories/face.png'),
};
