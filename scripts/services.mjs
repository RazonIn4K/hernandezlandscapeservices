// The quote form groups several services under one option. Keep the public
// page URL, localized name and form value together across both languages.
export const services = [
  { slug: 'tree-removal', en: 'Tree Removal', es: 'Retiro de árboles', option: 'tree-service' },
  { slug: 'tree-trimming-stump-grinding', en: 'Tree Trimming and Stump Grinding', es: 'Poda de árboles y trituración de tocones', option: 'tree-service' },
  { slug: 'emergency-tree-removal', en: 'Emergency Tree Removal', es: 'Retiro de árboles de emergencia', option: 'tree-service' },
  { slug: 'lawn-care', en: 'Lawn Care', es: 'Cuidado del césped' },
  { slug: 'landscaping-design', en: 'Landscaping Design', es: 'Diseño de jardines', option: 'landscaping' },
  { slug: 'leaf-removal', en: 'Leaf Removal', es: 'Recolección de hojas' },
  { slug: 'gutter-cleaning', en: 'Gutter Cleaning', es: 'Limpieza de canaletas' },
  { slug: 'pressure-washing', en: 'Pressure Washing', es: 'Lavado a presión' },
  { slug: 'snow-removal', en: 'Snow Removal', es: 'Remoción de nieve' },
];

export function serviceLinks(lang) {
  const home = lang === 'es' ? '/es/' : '/';
  return services.map(({ slug, option, ...names }) => ({
    name: names[lang],
    route: `${home}${slug}/`,
    quoteHref: `${home}?service=${option || slug}#quote`,
  }));
}
