// Describes every editable content type. The admin list and form screens are generated from this.
const meta = [
  { name: 'metaTitle', label: 'Search title', type: 'text', count: 60, help: 'Shown as the blue link in Google. Lead with the main keyword and the place.' },
  { name: 'metaDescription', label: 'Search description', type: 'textarea', rows: 2, count: 155, help: 'The grey text under the link in Google.' }
];

module.exports = {
  services: {
    label: 'Services', singular: 'Service', titleField: 'name', sub: (x) => (x.priceFrom ? `From $${x.priceFrom} ${x.priceUnit || ''}` : ''), view: (x) => '/services/' + x.slug,
    fields: [
      { name: 'name', label: 'Service name', type: 'text' },
      { name: 'slug', label: 'Page address', type: 'slug', help: 'Lowercase words joined by hyphens. Changing this changes the page URL.' },
      { name: 'short', label: 'One-line summary', type: 'textarea', rows: 2 },
      { name: 'body', label: 'Page text', type: 'textarea', rows: 9, help: 'Start a new line for each paragraph.' },
      { name: 'includes', label: 'What is included', type: 'textarea', rows: 6, help: 'One item per line.' },
      { name: 'priceFrom', label: 'Price from ($)', type: 'number' },
      { name: 'priceUnit', label: 'Price unit', type: 'text', help: 'For example: per room, per rug, per square metre.' },
      ...meta
    ]
  },
  areas: {
    label: 'Suburbs', singular: 'Suburb', titleField: 'name', sub: (x) => x.postcode, view: (x) => '/carpet-cleaning-' + x.slug,
    fields: [
      { name: 'name', label: 'Suburb name', type: 'text' },
      { name: 'slug', label: 'Page address', type: 'slug', help: 'The page lives at /carpet-cleaning-[this].' },
      { name: 'postcode', label: 'Postcode', type: 'text' },
      { name: 'intro', label: 'Opening paragraph', type: 'textarea', rows: 3, help: 'Optional. Leave empty to use the standard opening.' },
      { name: 'localNotes', label: 'Local notes', type: 'textarea', rows: 5, help: 'What is specific to cleaning in this suburb: housing, carpet types, parking, jobs you have done here. This is what makes the page worth ranking.' }
    ]
  },
  portfolio: {
    label: 'Our work', singular: 'Job', titleField: 'title', sub: (x) => [x.suburb, x.service].filter(Boolean).join(', '), hasSample: true,
    fields: [
      { name: 'title', label: 'Job title', type: 'text' },
      { name: 'suburb', label: 'Suburb', type: 'select', options: 'areas' },
      { name: 'service', label: 'Service', type: 'select', options: 'services' },
      { name: 'summary', label: 'What was done', type: 'textarea', rows: 3 },
      { name: 'beforeImage', label: 'Before photo', type: 'image' },
      { name: 'afterImage', label: 'After photo', type: 'image', help: 'Take both photos from the same spot. JPEG, PNG or WebP under 6 MB.' }
    ]
  },
  clients: {
    label: 'Clients', singular: 'Client', titleField: 'name', sub: (x) => x.sector,
    fields: [
      { name: 'name', label: 'Client name', type: 'text', help: 'Only list clients who have agreed to be named.' },
      { name: 'sector', label: 'Type of client', type: 'text', help: 'For example: Property management, Childcare, Strata.' },
      { name: 'note', label: 'What you do for them', type: 'textarea', rows: 2 },
      { name: 'logo', label: 'Logo', type: 'image' }
    ]
  },
  testimonials: {
    label: 'Reviews', singular: 'Review', titleField: 'author', sub: (x) => x.suburb,
    fields: [
      { name: 'author', label: 'Customer name', type: 'text', help: 'Only publish real reviews, word for word, with the customer’s permission.' },
      { name: 'suburb', label: 'Suburb', type: 'text' },
      { name: 'text', label: 'Review', type: 'textarea', rows: 4 },
      { name: 'source', label: 'Where it was left', type: 'text', help: 'For example: Google.' }
    ]
  },
  faqs: {
    label: 'Questions', singular: 'Question', titleField: 'question', sub: () => '',
    fields: [
      { name: 'question', label: 'Question', type: 'text' },
      { name: 'answer', label: 'Answer', type: 'textarea', rows: 4 }
    ]
  },
  _settings: [
    { title: 'Business details', note: 'Name, address and phone must match your Google Business Profile character for character.', fields: [
      { name: 'businessName', label: 'Business name', type: 'text' },
      { name: 'tagline', label: 'Tagline', type: 'text' },
      { name: 'phone', label: 'Phone', type: 'text' },
      { name: 'email', label: 'Email', type: 'text' },
      { name: 'street', label: 'Street address', type: 'text' },
      { name: 'suburb', label: 'City or suburb', type: 'text' },
      { name: 'region', label: 'State', type: 'text' },
      { name: 'postcode', label: 'Postcode', type: 'text' },
      { name: 'abn', label: 'ABN', type: 'text' },
      { name: 'hoursText', label: 'Opening hours as shown on the site', type: 'text' },
      { name: 'hours', label: 'Opening hours for Google', type: 'text', help: 'Format: Mon-Sat 07:00-18:00' }
    ] },
    { title: 'Home page', fields: [
      { name: 'heroLineLight', label: 'Headline, first line', type: 'text' },
      { name: 'heroLineBold', label: 'Headline, second line', type: 'text' },
      { name: 'heroSub', label: 'Text under the headline', type: 'textarea', rows: 3 },
      { name: 'trustPoints', label: 'Trust points', type: 'textarea', rows: 4, help: 'One per line. Only list what is true for your business.' },
      { name: 'guarantee', label: 'Guarantee', type: 'textarea', rows: 2 },
      { name: 'showPrices', label: 'Show "from" prices on the site', type: 'checkbox' }
    ] },
    { title: 'About page', fields: [
      { name: 'aboutIntro', label: 'Opening line', type: 'textarea', rows: 2 },
      { name: 'aboutBody', label: 'Story', type: 'textarea', rows: 7, help: 'Start a new line for each paragraph.' }
    ] },
    { title: 'Search and tracking', fields: [
      { name: 'siteUrl', label: 'Live website address', type: 'text', help: 'For example https://www.yourdomain.com.au. Used for canonical links and the sitemap.' },
      { name: 'seoTitle', label: 'Home page search title', type: 'text', count: 60 },
      { name: 'seoDescription', label: 'Home page search description', type: 'textarea', rows: 2, count: 155 },
      { name: 'gaId', label: 'Google Analytics 4 ID', type: 'text', help: 'Looks like G-XXXXXXXXXX.' },
      { name: 'googleProfileUrl', label: 'Google Business Profile link', type: 'text' },
      { name: 'facebookUrl', label: 'Facebook link', type: 'text' },
      { name: 'instagramUrl', label: 'Instagram link', type: 'text' }
    ] }
  ]
};
