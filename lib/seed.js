// First-run content. Everything here is editable in the admin panel.
// Items flagged sample:true are placeholders and are listed on the dashboard launch checklist.
let n = 0;
const id = () => 'i' + Date.now().toString(36) + (n++).toString(36);

module.exports = function seed() {
  return {
    settings: {
      businessName: 'FreshWeave Carpet Care',
      tagline: 'Carpet, rug and upholstery cleaning across Perth',
      phone: '(08) 5550 0123',
      email: 'hello@example.com.au',
      street: '',
      suburb: 'Perth',
      region: 'WA',
      postcode: '6000',
      abn: '',
      hours: 'Mon-Sat 07:00-18:00',
      hoursText: 'Monday to Saturday, 7am to 6pm',
      siteUrl: '',
      gaId: '',
      googleProfileUrl: '',
      facebookUrl: '',
      instagramUrl: '',
      heroLineLight: 'Perth carpet',
      heroLineBold: 'cleaning',
      heroSub: 'Hot water extraction that lifts the dirt vacuuming leaves behind. Fixed quotes before we start, and carpets dry enough to walk on the same day.',
      trustPoints: 'Fully insured\nPolice-cleared technicians\nFixed quotes, no call-out fee\nRe-clean guarantee',
      guarantee: 'If a spot we said we could remove comes back within 14 days, we return and re-clean it at no charge.',
      aboutIntro: 'FreshWeave is a locally owned carpet cleaning company working across the Perth metro area. We clean homes, rentals at end of lease, offices and shops.',
      aboutBody: 'We started with one van and a simple rule: tell people what will and will not come out before we start. That rule still runs the business.\nEvery job gets a fibre check, a pre-treatment matched to the stain, and a hot water extraction rinse that leaves no sticky residue behind. We bring our own water-fed equipment, move light furniture, and leave air movers running on jobs that need to dry fast.\nWe would rather quote a job honestly and lose it than promise a result the carpet cannot give.',
      seoTitle: 'Carpet Cleaning Perth | FreshWeave Carpet Care',
      seoDescription: 'Carpet cleaning across Perth with fixed quotes and a re-clean guarantee. Steam and dry cleaning, end of lease, stain and pet odour removal, rugs and upholstery.',
      showPrices: 'yes'
    },
    services: [
      { name: 'Carpet steam cleaning', slug: 'carpet-steam-cleaning', short: 'Hot water extraction for a deep clean that reaches the base of the pile.', body: 'Steam cleaning, properly called hot water extraction, is the method most carpet manufacturers recommend. We pre-spray the carpet, agitate the fibres, then rinse and extract with heated water under pressure.\nIt is the right choice for carpets that have gone a year or more without a professional clean, for homes with pets or children, and for anything with ground-in soil in traffic lanes.\nMost carpets are dry enough to walk on within 4 to 8 hours. Open windows, fans and air conditioning shorten that.', includes: 'Fibre and stain inspection\nPre-vacuum of open areas\nPre-treatment of traffic lanes and spots\nHot water extraction rinse\nDeodoriser on request\nPile grooming', priceFrom: 35, priceUnit: 'per room', metaTitle: 'Carpet Steam Cleaning Perth | Hot Water Extraction', metaDescription: 'Carpet steam cleaning in Perth from a fixed per-room price. Deep hot water extraction, stain pre-treatment and same-day walk-on drying.' },
      { name: 'Carpet dry cleaning', slug: 'carpet-dry-cleaning', short: 'Low-moisture cleaning for a quick refresh, ready to walk on in about an hour.', body: 'Dry cleaning uses very little water. We apply a cleaning compound, work it through the pile with a rotary machine and absorbent pads, and lift the soil out with it.\nIt suits offices that need to reopen quickly, wool and delicate fibres, and regular maintenance between deep cleans.\nFor heavily soiled carpet we will tell you if steam cleaning would give you a better result.', includes: 'Fibre and stain inspection\nPre-vacuum\nSpot treatment\nLow-moisture rotary clean\nPile grooming', priceFrom: 45, priceUnit: 'per room', metaTitle: 'Carpet Dry Cleaning Perth | Walk On in an Hour', metaDescription: 'Low-moisture carpet dry cleaning in Perth. Suits offices, wool carpet and regular maintenance. Dry in about an hour.' },
      { name: 'End of lease carpet cleaning', slug: 'end-of-lease-carpet-cleaning', short: 'Vacate cleans with a receipt your property manager will accept.', body: 'Most Perth tenancy agreements ask for carpets to be professionally cleaned when you move out. We clean to the standard property managers inspect for and give you a dated receipt for your final inspection.\nBook us for after the furniture has gone so we can clean wall to wall.\nIf the agent raises a carpet issue at inspection, send us their note and we will come back and sort it.', includes: 'Wall-to-wall hot water extraction\nStain and traffic-lane pre-treatment\nDeodoriser\nDated receipt for your agent\nFree return visit if the agent flags the carpet', priceFrom: 210, priceUnit: 'per property', metaTitle: 'End of Lease Carpet Cleaning Perth | Receipt for Your Agent', metaDescription: 'Vacate carpet cleaning in Perth with a dated receipt for your property manager and a free return visit if the agent flags the carpet.' },
      { name: 'Stain and pet odour removal', slug: 'stain-and-pet-odour-removal', short: 'Targeted treatment for wine, coffee, ink and pet accidents.', body: 'Different stains need different chemistry. Tannin stains like coffee and wine need an acid-side treatment; protein stains need enzymes; pet urine needs the salts broken down in the underlay, not just the surface cleaned.\nWe test the fibre first, treat the stain, then rinse it out so nothing is left to attract new dirt.\nSome stains are permanent: bleach marks and old dye transfer, for example. We will tell you which before we start.', includes: 'Stain identification and fibre test\nTargeted spot treatment\nEnzyme treatment for pet urine\nRinse and extraction\nHonest advice on what will not come out', priceFrom: 35, priceUnit: 'per stain', metaTitle: 'Carpet Stain and Pet Odour Removal Perth', metaDescription: 'Carpet stain removal in Perth for wine, coffee, ink and pet urine. Enzyme odour treatment and honest advice on what will and will not come out.' },
      { name: 'Upholstery and lounge cleaning', slug: 'upholstery-cleaning', short: 'Fabric lounges, dining chairs and mattresses cleaned in place.', body: 'Lounges collect body oils, food and dust in the places you sit most. We check the fabric code, test for colour fastness, and clean with a low-moisture upholstery tool so cushions dry quickly.\nWe clean fabric lounges, dining chairs, ottomans, bedheads and mattresses.', includes: 'Fabric check and colour test\nPre-vacuum\nPre-spray and hand agitation\nLow-moisture extraction\nFabric protection on request', priceFrom: 130, priceUnit: 'per lounge', metaTitle: 'Upholstery and Lounge Cleaning Perth', metaDescription: 'Fabric lounge, dining chair and mattress cleaning in Perth. Colour-tested, low-moisture cleaning that dries fast.' },
      { name: 'Rug cleaning', slug: 'rug-cleaning', short: 'Wool, synthetic and shag rugs cleaned on site.', body: 'Rugs take more foot traffic per square metre than fitted carpet and hold a surprising amount of grit. We dust, pre-treat and extract both sides where the construction allows.\nTell us what the rug is made of when you book. Hand-knotted and silk rugs need specialist washing and we will refer you if yours is one.', includes: 'Fibre identification\nDusting and pre-vacuum\nPre-treatment\nExtraction clean\nFringe detail', priceFrom: 70, priceUnit: 'per rug', metaTitle: 'Rug Cleaning Perth | Wool and Synthetic Rugs', metaDescription: 'On-site rug cleaning in Perth for wool, synthetic and shag rugs. Dusting, pre-treatment and extraction.' },
      { name: 'Tile and grout cleaning', slug: 'tile-and-grout-cleaning', short: 'Pressure-rinse cleaning that brings grout lines back to their colour.', body: 'Mopping pushes dirty water into grout, which is porous and holds it. We apply an alkaline cleaner, scrub the grout lines, then rinse with a contained high-pressure tool that vacuums the slurry away as it cleans.\nSealing afterwards makes the grout far easier to keep clean.', includes: 'Pre-sweep\nAlkaline pre-spray and grout scrub\nContained pressure rinse\nGrout sealing on request', priceFrom: 5, priceUnit: 'per square metre', metaTitle: 'Tile and Grout Cleaning Perth', metaDescription: 'Tile and grout cleaning in Perth with a contained pressure rinse. Grout sealing available.' },
      { name: 'Commercial carpet cleaning', slug: 'commercial-carpet-cleaning', short: 'Offices, shops, childcare and strata, cleaned after hours.', body: 'Commercial carpet wears in lanes: entries, corridors, around desks. A maintenance plan that cleans those lanes more often than the rest costs less than replacing carpet early.\nWe work after hours and on weekends, carry public liability cover, and can supply safety data sheets and a job safety analysis for your site.', includes: 'Site walk-through and written quote\nAfter-hours and weekend scheduling\nLow-moisture or extraction clean to suit the carpet\nScheduled maintenance plans\nInsurance certificate and safety documents', priceFrom: 4, priceUnit: 'per square metre', metaTitle: 'Commercial Carpet Cleaning Perth | Offices and Strata', metaDescription: 'After-hours commercial carpet cleaning in Perth for offices, retail, childcare and strata. Maintenance plans and insurance documents supplied.' }
    ].map((x, i) => ({ id: id(), order: i + 1, published: 'yes', ...x })),
    areas: [
      ['Perth CBD', '6000', 'Apartments and offices in the city usually mean lift access, visitor parking limits and body corporate hours. We carry portable equipment for buildings where a truck-mount hose cannot reach.'],
      ['Subiaco', '6008', 'Many Subiaco homes have wool carpet over older timber floors. Wool needs cooler water and a neutral rinse, which is how we clean it.'],
      ['Fremantle', '6160', 'Sea air and sand work into carpet near the coast. A thorough dry vacuum before any water goes down makes the biggest difference here.'],
      ['Joondalup', '6027', 'Family homes in the northern suburbs tend to have large carpeted living areas. We quote these by area so you are not paying per-room rates for an open plan.'],
      ['Scarborough', '6019', 'Beach sand is abrasive and cuts carpet fibre at the base. Regular extraction cleaning in beachside homes is as much about protecting the carpet as how it looks.'],
      ['Victoria Park', '6100', 'Vic Park has a lot of rentals and share houses close to Curtin. We do a steady run of end of lease cleans here and know what the local agents check.'],
      ['Morley', '6062', 'Older homes in Morley often have carpet laid over concrete slab. We control moisture carefully on slab floors so the carpet dries from the base up.'],
      ['Cannington', '6107', 'From units near the shopping centre to family homes, most of our Cannington work is whole-house steam cleans and vacate cleans.'],
      ['Midland', '6056', 'Red-brown soil tracked in from the hills side shows quickly on light carpet. Pre-treatment of entry lanes is where we spend the time.'],
      ['Rockingham', '6168', 'We run south to Rockingham on set days each week. Book ahead for the best choice of times.']
    ].map(([name, postcode, localNotes], i) => ({ id: id(), order: i + 1, published: 'yes', name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), postcode, intro: '', localNotes })),
    portfolio: [
      ['Living room traffic lanes', 'Subiaco', 'Carpet steam cleaning', 'Wool-blend carpet with dark walking lanes from the hallway to the kitchen.', '#cfd3b4'],
      ['Three-bedroom vacate clean', 'Victoria Park', 'End of lease carpet cleaning', 'Whole-house clean after a four-year tenancy, with a receipt for the agent.', '#d8d2bd'],
      ['Red wine on cream loop pile', 'Scarborough', 'Stain and pet odour removal', 'Tannin treatment and rinse on a week-old spill.', '#e2dcc8'],
      ['Open-plan office', 'Perth CBD', 'Commercial carpet cleaning', 'Carpet tiles cleaned after hours, ready for staff the next morning.', '#b9c2ae'],
      ['Fabric corner lounge', 'Joondalup', 'Upholstery and lounge cleaning', 'Five-seat lounge with headrest and arm soiling.', '#c9cdb6'],
      ['Hallway runner', 'Fremantle', 'Rug cleaning', 'Wool runner dusted and extraction cleaned on site.', '#d3c9b0']
    ].map(([title, suburb, service, summary, tone], i) => ({ id: id(), order: i + 1, published: 'yes', sample: 'yes', title, suburb, service, summary, tone, beforeImage: '', afterImage: '' })),
    clients: [],
    testimonials: [],
    faqs: [
      ['How much does carpet cleaning cost in Perth?', 'We price per room for homes and per square metre for commercial sites. Send us the number of rooms and your suburb and we will give you a fixed quote before we arrive. There is no call-out fee.'],
      ['How long does carpet take to dry?', 'After steam cleaning, most carpet is dry enough to walk on in 4 to 8 hours. Dry cleaning takes about an hour. Airflow is what dries carpet, so open windows or run the air conditioning.'],
      ['Is steam cleaning or dry cleaning better?', 'Steam cleaning cleans deeper and is the better choice for dirty carpet, pets and end of lease. Dry cleaning is quicker to dry and suits maintenance cleans and offices. We will recommend one after looking at your carpet.'],
      ['Will you get every stain out?', 'Most, not all. Bleach marks, some dyes and stains that have been set by heat or the wrong cleaner can be permanent. We test and tell you what to expect before we start.'],
      ['Do I need to move my furniture?', 'We move light items like chairs and coffee tables. Please clear small and fragile things. Beds, wardrobes and heavy cabinets stay where they are and we clean around them.'],
      ['Do you give a receipt for end of lease cleans?', 'Yes. You get a dated receipt showing the property address and the work done, which is what property managers ask for.'],
      ['Are your products safe for children and pets?', 'We rinse the carpet with clean water after treatment so residues are extracted, not left in the pile. Keep children and pets off the carpet until it is dry.']
    ].map(([question, answer], i) => ({ id: id(), order: i + 1, published: 'yes', question, answer })),
    leads: [],
    bookings: [],
    notifications: [],
    views: {},
    admin: null
  };
};
