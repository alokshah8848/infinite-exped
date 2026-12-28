// Shared pieces for the sample trips: helpers, packing lists, daily rhythm, safety and questions.
export const slots = (s) => (s ? s.split('|').map((x) => { const [, time, text] = x.trim().match(/^(\S+)\s+(.*)$/s); return { time, text }; }) : []);
const TH = 'Teahouse', BLD = 'Breakfast, lunch, dinner';
// title, sleeping altitude, walking or driving time, km on foot, what happens, 'HH:MM text | HH:MM text', extras
export const d = (title, altitude, time, distance, detail, schedule, x = {}) => ({ title, altitude, time, distance: distance || undefined, detail, schedule: slots(schedule), stay: TH, meals: BLD, span: 1, ...x });
export const H = 'Hotel', T = 'Tent', B = 'Breakfast';
export const pack = (o) => Object.entries(o).map(([group, items]) => ({ group, items }));

export const arrive = d('Arrive in Kathmandu', 1350, '', 0, 'We meet you at the airport and take you to your hotel. In the evening your guide goes through the route and checks your kit.',
  '12:00 Airport pick-up (any arrival time works) | 14:00 Hotel check-in and rest | 17:00 Trip briefing, permit photos and kit check | 19:00 Welcome dinner nearby, at your own cost', { stay: H, meals: 'None', tip: 'Bring your passport and two passport photos to the briefing.' });
export const leave = d('Fly home', 1350, '', 0, 'Transfer to the airport for your flight.', '08:00 Breakfast at the hotel | 11:00 Check-out (or later, to suit your flight) | 11:30 Airport drop, three hours before an international flight', { stay: 'None', meals: B });
export const flyKtm = d('Fly to Kathmandu', 1350, '35 minute flight', 0, 'Weather can delay this flight, so keep a spare day before you fly home.', '06:00 Breakfast and walk to the airstrip | 07:00 First flights leave, if the sky is clear | 08:30 Hotel check-in | 14:00 Free afternoon in the city', { stay: H, meals: B });

export const trekIncludes = ['Airport transfers', 'Licensed guide', 'One porter for every two trekkers', 'Teahouse beds and three meals a day on the trail', 'Permits and park fees', 'First-aid kit and oximeter'];
export const trekExcludes = ['International flights', 'Nepal visa', 'Travel and rescue insurance', 'Drinks, showers and charging on the trail', 'Tips'];
export const climbIncludes = [...trekIncludes, 'Climbing guide', 'Base camp tents and kitchen', 'Fixed rope and group climbing gear', 'Climbing permit'];
export const climbExcludes = [...trekExcludes, 'Personal climbing gear'];

export const trekRhythm = slots('06:00 Wake up with a hot drink | 06:30 Pack your main bag for the porter | 07:00 Breakfast | 08:00 Start walking, slowly for the first half hour | 10:00 Tea stop, 15 to 20 minutes | 12:00 Lunch, about an hour | 15:00 Reach the lodge, change into dry layers | 16:00 Short stroll higher up if the day calls for it | 18:30 Dinner | 19:30 Briefing for tomorrow, pulse and oxygen check | 20:30 Lights out');

const papers = ['Passport, and a photocopy kept apart from it', 'Four passport photos for permits', 'Insurance policy with rescue cover and the emergency number', 'Nepali rupees in cash: few card machines or ATMs on the trail'];
const health = ['Your own medicines, with a spare set', 'Blister plasters and tape', 'Rehydration salts', 'Painkillers and tablets for an upset stomach', 'Altitude medicine, only if your doctor has advised it', 'Water purification tablets or a filter', 'Sun cream SPF 50 and lip balm', 'Hand gel, wet wipes and toilet paper'];
export const teahousePack = pack({
  'Must carry in your day bag': ['Rain jacket', 'Warm layer', 'Two 1 litre bottles or a water bladder', 'Snacks for the day', 'Sunglasses, sun hat and sun cream', 'Head torch', 'Phone, power bank and cash', 'Your own medicines'],
  'Clothing': ['Two or three quick-dry base layers', 'Fleece or light insulated jacket', 'Down jacket', 'Waterproof jacket and trousers', 'Two pairs of trekking trousers', 'Thermal top and leggings for sleeping', 'Four pairs of wool socks', 'Warm hat, sun hat and a neck tube', 'Thin gloves and warm gloves'],
  'Feet': ['Waterproof walking boots, already worn in', 'Light shoes or sandals for the lodge', 'Trekking poles'],
  'Sleep and bags': ['Sleeping bag, comfort rating about -10 °C', 'Sleeping bag liner', '30 litre day pack with rain cover', 'Soft duffel for the porter, up to about 10 kg'],
  'Health and washing': health, 'Papers and money': papers,
});
const without = (list, group) => list.filter((g) => g.group !== group);
export const highPack = [...teahousePack, ...pack({ 'Extra for passes and high nights': ['Micro-spikes for icy ground', 'Sleeping bag rated to about -15 °C', 'Insulated trousers', 'Mitts to go over your gloves', 'Glacier-grade sunglasses', 'Chemical hand warmers', 'Vacuum flask'] })];
export const lowPack = teahousePack.map((g) => (g.group === 'Sleep and bags' ? { ...g, items: ['Sleeping bag, comfort rating about 0 °C', 'Sleeping bag liner', '25 litre day pack with rain cover', 'Soft duffel, up to about 10 kg'] } : g));
export const climbPack = [...highPack, ...pack({
  'Climbing gear': ['Double or insulated mountaineering boots', 'Crampons that fit those boots', 'Ice axe', 'Climbing harness', 'Helmet', 'Ascender and descender', 'Three locking and three plain carabiners', 'Two long slings and a safety lanyard', 'High-altitude gaiters'],
  'Summit clothing': ['Expedition down jacket', 'Insulated trousers', 'Expedition mitts and liner gloves', 'Balaclava and ski goggles', 'Sleeping bag rated to about -25 °C'],
})];
export const mustangPack = [...teahousePack, ...pack({ 'Extra for dust and wind': ['Buff or dust mask', 'Wraparound sunglasses', 'Eye drops and nose balm', 'Wind-proof jacket'] })];
export const tourPack = pack({
  'Must carry in your day bag': ['Water bottle', 'Sunglasses, hat and sun cream', 'Light scarf to cover shoulders in temples', 'Hand gel and tissues', 'Phone, power bank and cash'],
  'Clothing': ['Light long trousers and tops', 'One warm layer for evenings', 'Rain jacket from June to September', 'Comfortable shoes that slip off easily at temples', 'Muted greens or browns for wildlife walks'],
  'Health': ['Your own medicines', 'Insect repellent', 'Rehydration salts'], 'Papers and money': ['Passport and a copy', 'Travel insurance details', 'Cash in small notes'],
});
export const riverPack = pack({
  'Wear': ['Swimwear under quick-dry shorts', 'Quick-dry top, long sleeves for sun', 'Sandals with a heel strap or old trainers'],
  'Must carry': ['Full change of dry clothes in a plastic bag', 'Towel', 'Waterproof sun cream', 'Strap for glasses', 'Your own medicines, including inhalers', 'Cash for drinks and tips'],
  'Leave behind': ['Jewellery and watches', 'Flip-flops', 'Cotton jeans', 'Anything that cannot get wet'],
});
export const dayPack = (extra = {}) => pack({ 'Wear': ['Comfortable clothes you can move in', 'Closed shoes with good grip', 'Light jacket'], 'Must carry': ['1 litre of water', 'Snack', 'Sun cream and sunglasses', 'Your own medicines', 'Photo ID and cash'], ...extra });

// Shared by cultural, religious and seasonal tours
export const tourIncludes = ['Hotels and lodges on a twin-share basis', 'Private vehicle and driver', 'Domestic flights named in the plan', 'Local guide', 'Listed meals'];
export const tourExcludes = ['International flights', 'Nepal visa', 'Travel insurance', 'Meals not listed', 'Tips'];
export const tourRhythm = slots('07:30 Breakfast | 08:30 Meet your guide and driver | 12:30 Lunch stop | 16:30 Reach the hotel or lodge | 19:00 Dinner, then a short chat about tomorrow');
export const tourSafety = ['Drink bottled or filtered water only.', 'Cover shoulders and knees at temples, and take off shoes where asked.', 'Ask before you photograph people, ceremonies or cremations.', 'Wear a seat belt where one is fitted, and ask the driver to slow down if you are uneasy.', 'Carry your own medicines and tell us about allergies.'];

const signs = 'Altitude sickness signs are headache, nausea, dizziness and poor sleep. Tell your guide straight away.';
export const trekSafety = [signs, 'If symptoms get worse, you go down, whatever the hour or the plan.', 'Above 3,000 m we aim to raise the sleeping height by about 500 m a night, with rest days where a village makes a bigger step unavoidable.', 'Drink three to four litres a day and skip alcohol on the way up.', 'Stand on the uphill side when yaks or mules pass.', 'Your insurance must cover helicopter rescue at the highest point of the trip.'];
export const climbSafety = [...trekSafety, 'The climbing leader sets a turn-around time on summit day, and it is final.', 'You must show safe use of rope, harness and crampons before the climb.'];
export const lowSafety = ['Tell your guide about any health condition before you start.', 'Drink plenty of water and eat before you feel hungry.', 'Stone steps are slippery when wet. Take them slowly.', 'Travel insurance should cover walking at this height.'];

export const trekFaqs = [
  { q: 'Can I charge my phone and get online?', a: 'Most lodges have charging and Wi-Fi for a fee. It gets slower and dearer higher up, so carry a power bank. A local SIM works in many villages.' },
  { q: 'What is the food like?', a: 'Dal bhat, noodles, potatoes, soup, eggs and porridge. Vegetarian food is easy to find. Tell us about allergies when you enquire.' },
  { q: 'Are there hot showers and toilets?', a: 'Lower lodges often have hot showers for a fee. Higher up expect a bucket of hot water and shared toilets, often squat style.' },
  { q: 'How cold does it get?', a: 'Days are often mild in the sun. Above 4,000 m nights drop well below freezing, even in the main seasons.' },
];
export const dayFaqs = [
  { q: 'What if the weather is bad?', a: 'The guide or operator decides on the day. If it is not safe, you move to another date.' },
  { q: 'Do I need experience?', a: 'No, unless the page says so. You get a briefing and practice before you start.' },
];
