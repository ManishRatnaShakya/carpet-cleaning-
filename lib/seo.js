// Structured data (JSON-LD) builders.
// schema.org wants two-letter days: "Mon-Sat 07:00-18:00" -> "Mo-Sa 07:00-18:00"
const DAYS = { mon: 'Mo', tue: 'Tu', wed: 'We', thu: 'Th', fri: 'Fr', sat: 'Sa', sun: 'Su' };
const hours = (t) => (t ? String(t).replace(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?/gi, (m, d) => DAYS[d.toLowerCase()]) : undefined);
const lines = (t) => String(t || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

function business(s, base, areas, services) {
  const o = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': base + '/#business',
    name: s.businessName,
    description: s.seoDescription,
    url: base + '/',
    telephone: s.phone,
    email: s.email,
    image: base + '/og.png',
    priceRange: '$$',
    address: {
      '@type': 'PostalAddress',
      streetAddress: s.street || undefined,
      addressLocality: s.suburb,
      addressRegion: s.region,
      postalCode: s.postcode,
      addressCountry: 'AU'
    },
    areaServed: areas.map((a) => ({ '@type': 'City', name: a.name + ' ' + s.region })),
    openingHours: hours(s.hours),
    sameAs: [s.googleProfileUrl, s.facebookUrl, s.instagramUrl].filter(Boolean),
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Cleaning services',
      itemListElement: services.map((x) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: x.name, url: base + '/services/' + x.slug } }))
    }
  };
  if (!o.sameAs.length) delete o.sameAs;
  return o;
}

function service(s, base, x, areaName) {
  const o = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: x.name + (areaName ? ' in ' + areaName : ''),
    serviceType: x.name,
    description: x.metaDescription || x.short,
    provider: { '@id': base + '/#business' },
    areaServed: { '@type': 'City', name: (areaName || s.suburb) + ' ' + s.region }
  };
  if (s.showPrices === 'yes' && Number(x.priceFrom) > 0) {
    o.offers = { '@type': 'Offer', priceCurrency: 'AUD', price: String(x.priceFrom), description: 'From price, ' + x.priceUnit };
  }
  return o;
}

const faq = (faqs) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } }))
});

const crumbs = (base, trail) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: base + url }))
});

const website = (s, base) => ({ '@context': 'https://schema.org', '@type': 'WebSite', name: s.businessName, url: base + '/' });

module.exports = { business, service, faq, crumbs, website, lines };
