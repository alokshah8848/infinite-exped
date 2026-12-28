import { B, H, arrive, d, tourPack } from './common.js';
const L = 'Lodge';
const safety = ['Keep hands and feet inside the jeep or canoe, and follow the naturalist\'s signals near wildlife.', 'Drink bottled or filtered water only.', 'Ask before you photograph people, ceremonies or cremations.', 'Monkeys at temples take food and bags, so keep yours closed.'];
const rhythm = [['07:30', 'Breakfast at the hotel'], ['09:00', 'Meet your guide and driver'], ['12:30', 'Lunch stop'], ['16:30', 'Back at the hotel or arrive at the next one'], ['19:00', 'Free evening, with ideas for dinner']].map(([time, text]) => ({ time, text }));
const base = { category: 'tour', grade: 'Easy', groupSize: '1 to 16', packing: tourPack, safety, dailyRhythm: rhythm };
export default [
  {
    ...base, title: 'Kathmandu, Chitwan and Pokhara', tourType: 'other', region: 'Central Nepal', season: 'All year, best October to April', price: 590, featured: true, photo: 'pokhara', order: 1,
    summary: 'Old cities, jungle and a lake under the Annapurnas. Seven days, no trekking.',
    overview: 'A first look at Nepal by road, with time to stop. It works well for families and before or after a trek.',
    highlights: ['Boudhanath and Patan', 'Jeep safari in Chitwan National Park', 'Boat ride on Phewa Lake', 'Sunrise from Sarangkot'],
    permits: ['Chitwan National Park entry', 'Heritage site tickets'],
    fitness: 'Light walking on uneven streets and some temple steps. Tell us if anyone uses a wheelchair or needs shorter walks.',
    gettingThere: 'Private vehicle all the way, with drives of five to nine hours. You can fly Pokhara to Kathmandu at extra cost.',
    faqs: [{ q: 'Is this good for children?', a: 'Yes. Drives are broken up with stops, and the safari and boats suit all ages. Ask your lodge about the minimum age for canoe rides.' }, { q: 'Will I see a rhino?', a: 'Often, but never for certain. Early morning gives the best chance.' }],
    includes: ['Hotels and lodge on a twin-share basis', 'Private vehicle and driver', 'City guide', 'Chitwan safari activities', 'Listed meals'], excludes: ['International flights', 'Nepal visa', 'Travel insurance', 'Meals not listed', 'Tips'],
    itinerary: [arrive,
      d('Kathmandu Valley sights', 1350, 'Full day', 5, 'Boudhanath, Pashupatinath and the courtyards of Patan.', '08:30 Boudhanath stupa, with the morning walkers | 11:00 Pashupatinath temple on the Bagmati river | 13:00 Lunch | 14:30 Patan Durbar Square and museum | 17:00 Back at the hotel', { stay: H, meals: B }),
      d('Drive to Chitwan', 200, '6 to 7 hours by road', 0, 'Down to the plains, with a riverside walk at dusk.', '07:30 Leave Kathmandu | 10:30 Tea stop | 14:00 Late lunch at the lodge | 16:30 Walk to the river for sunset | 19:00 Tharu dance show and dinner', { stay: L, high: 1350 }),
      d('Chitwan safari', 200, 'Full day', 4, 'Look for rhino, deer and crocodiles by jeep and canoe.', '06:30 Canoe on the Rapti river | 08:30 Breakfast | 10:00 Walk with a naturalist | 12:30 Lunch and rest | 14:30 Jeep safari, about three hours | 19:00 Dinner', { stay: L, tip: 'Wear muted colours and closed shoes. Avoid perfume.' }),
      d('Drive to Pokhara', 820, '5 to 7 hours by road', 0, 'Afternoon boat ride on the lake.', '08:00 Leave Chitwan | 12:30 Lunch on the way | 15:00 Pokhara hotel | 16:30 Boat on Phewa Lake', { stay: H, meals: B }),
      d('Sarangkot sunrise and Pokhara', 820, 'Full day', 5, 'Dawn over the Annapurnas, then caves, falls or a slow day at the lake.', '05:00 Drive to Sarangkot | 06:15 Sunrise | 08:30 Breakfast at the hotel | 10:30 Devi\'s Falls and Gupteshwor cave | 13:00 Lunch | 15:00 International Mountain Museum, or free time', { stay: H, meals: B, high: 1592 }),
      d('Return to Kathmandu', 1350, '7 to 9 hours by road', 0, 'By road, or a 25 minute flight at extra cost.', '07:30 Leave Pokhara | 12:00 Lunch on the road | 16:00 Kathmandu', { stay: 'None', meals: B })],
  },
  {
    ...base, title: 'Kathmandu Valley heritage tour', region: 'Kathmandu Valley', season: 'All year', price: 190, photo: 'bhaktapur', order: 4,
    summary: 'Three royal squares, two great stupas and a hill-top sunrise in three days.',
    overview: 'The valley has seven groups of World Heritage monuments within an hour of each other. This tour takes them at walking pace, with time for tea.',
    highlights: ['Bhaktapur old town', 'Swayambhunath and Boudhanath stupas', 'Patan Durbar Square and museum', 'Sunrise from Nagarkot'],
    permits: ['Heritage site tickets'],
    fitness: 'Two to three hours of slow walking a day. Swayambhunath has 365 steps, with a road option round the back.',
    gettingThere: 'We pick you up from your hotel in Kathmandu and bring you back on day three.',
    faqs: [{ q: 'What should I wear?', a: 'Cover shoulders and knees at temples, and choose shoes that slip off easily.' }, { q: 'Can we add a cooking or pottery class?', a: 'Yes. Bhaktapur is known for pottery. Mention it in your enquiry.' }],
    includes: ['Two hotel nights with breakfast', 'Private vehicle and driver', 'City guide'], excludes: ['Lunch and dinner', 'Heritage site tickets', 'Tips'],
    itinerary: [
      d('Kathmandu and Patan', 1350, 'Full day', 5, 'Swayambhunath, Kathmandu Durbar Square, then Patan.', '08:30 Swayambhunath, before the crowds | 10:30 Kathmandu Durbar Square and the Kumari\'s house | 12:30 Newari lunch | 14:00 Patan Durbar Square and museum | 16:30 Metalworkers\' lanes | 17:30 Hotel', { stay: H, meals: B }),
      d('Boudhanath, Bhaktapur and Nagarkot', 2175, 'Full day', 5, 'Morning at the stupa, afternoon in Bhaktapur, night on the ridge.', '08:30 Boudhanath stupa | 11:00 Drive to Bhaktapur | 11:45 Durbar Square and Nyatapola temple | 13:30 Lunch, with juju dhau, the local yogurt | 15:00 Pottery Square | 16:30 Drive to Nagarkot for sunset', { stay: H, meals: B }),
      d('Nagarkot sunrise and Changu Narayan', 1350, 'Half day', 5, 'Sunrise, a gentle walk to the temple, then back to the city.', '05:45 Sunrise from the ridge | 07:30 Breakfast | 09:00 Drive, then walk to Changu Narayan | 11:00 Temple visit | 13:00 Back in Kathmandu', { stay: 'None', meals: B, high: 2175 })],
  },
];
