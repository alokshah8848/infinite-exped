// Pilgrimages and temple visits, Hindu and Buddhist.
import { B, H, arrive, d, pack, tourExcludes, tourIncludes, tourPack, tourRhythm, tourSafety } from './common.js';
const L = 'Lodge';
const yatraPack = [...tourPack, ...pack({ 'For prayers and high places': ['Clean, modest clothes kept for temple visits', 'Slip-on shoes and spare socks for cold stone floors', 'Small bag for offerings', 'Down jacket, hat and gloves above 2,500 m', 'Small towel if you plan to bathe'] })];
const safety = [...tourSafety, 'Hold the rail and take your time on wet temple steps.', 'Tell us about heart, lung or knee problems before you book.'];
const high = [...safety, 'Above 2,500 m, headache, nausea or dizziness can mean altitude sickness. Tell your guide straight away, and go down if it gets worse.'];
const base = { category: 'religious', grade: 'Easy', groupSize: '1 to 20', packing: yatraPack, safety, dailyRhythm: tourRhythm, includes: tourIncludes, excludes: [...tourExcludes, 'Offerings, special puja and donations'] };
const veg = { q: 'Can we have pure vegetarian food?', a: 'Yes. Tell us when you enquire, including no onion or garlic, and we choose kitchens to suit.' };
const elders = (a) => ({ q: 'Is it suitable for older family members?', a });
export default [
  {
    ...base, title: 'Muktinath yatra', region: 'Mustang', season: 'March to June, September to November', price: 690, featured: true, photo: 'muktinath', order: 1,
    summary: 'To the 108 sacred spouts at 3,710 m, holy to Hindus and Buddhists. Seven days.',
    overview: 'Muktinath is where Vaishnava pilgrims come for release from rebirth, and where Buddhists honour Guru Rinpoche and the flame that burns beside water. This plan sleeps lower and visits the temple by day, which is kinder to older pilgrims.',
    highlights: ['The 108 water spouts and two pools', 'Jwala Mai, the natural flame', 'Kagbeni, where families make offerings for ancestors', 'Shaligram stones along the Kali Gandaki'],
    permits: ['Annapurna Conservation Area permit'],
    routeNote: 'Landslides and floods closed the road between Beni and Jomsom several times in 2026, and repairs were still reported in November 2026. We check it before you leave Pokhara. If it is closed, we fly between Pokhara and Jomsom, weather allowing, at extra cost.',
    fitness: 'About 30 minutes uphill from the jeep stop to the temple at high altitude. Ponies or motorbikes can usually be hired for part of the way.',
    gettingThere: 'By road through Pokhara and Tatopani. Flying from Pokhara to Jomsom takes about 20 minutes and can be added.',
    packing: yatraPack, safety: high,
    faqs: [elders('Often, yes, if their doctor agrees to a visit to 3,710 m. We go slowly, sleep near 2,800 m and carry an oximeter.'), veg, { q: 'Can I bathe under the spouts?', a: 'Yes. The water is icy, so bring a towel and warm dry clothes, and do not stay under it long.' }, { q: 'Can we bring home a shaligram?', a: 'Buy only from a licensed local seller and ask for a receipt. Rules on taking stones out of Nepal can change, so we check for you.' }],
    itinerary: [arrive,
      d('Drive to Pokhara', 820, '7 to 9 hours by road', 0, 'A long but scenic road day, ending at the lake.', '07:00 Leave Kathmandu | 12:30 Lunch on the way | 16:30 Pokhara hotel | 18:00 Evening aarti by Phewa Lake', { stay: H, meals: B }),
      d('Drive to Tatopani', 1200, '5 to 6 hours by jeep', 1, 'Follow the Kali Gandaki into its deep valley and rest in the hot springs.', '08:00 Leave Pokhara | 12:30 Lunch in Beni | 15:30 Reach Tatopani | 16:30 Hot springs', { stay: L, high: 1200 }),
      d('Drive to Kagbeni', 2810, '6 to 7 hours by jeep', 2, 'From green gorge to dry, windy Mustang.', '07:30 Leave Tatopani | 10:00 Stop at Rupse waterfall | 12:30 Lunch in Marpha, the apple village | 15:30 Reach Kagbeni | 17:00 Walk by the river confluence', { stay: L, tip: 'Drink plenty and take the evening slowly. You have gained a lot of height today.' }),
      d('Muktinath temple darshan', 2720, '3 hours by jeep', 3, 'The temple in the calm of the morning, then down to sleep lower in Jomsom.', '06:30 Drive up to Ranipauwa | 07:30 Walk to the temple | 08:15 Puja, the 108 spouts and Jwala Mai | 11:00 Tea and rest | 12:30 Lunch | 14:30 Drive down to Jomsom', { stay: L, high: 3710, tip: 'Go before 10:00. The wind picks up later in the day.' }),
      d('Drive to Pokhara', 820, '8 to 9 hours by jeep', 0, 'Back down the valley, or a short flight at extra cost.', '07:00 Leave Jomsom | 12:00 Lunch in Tatopani | 16:30 Pokhara hotel', { stay: H, high: 2720 }),
      d('Drive to Kathmandu', 1350, '7 to 9 hours by road', 0, 'The journey ends in Kathmandu.', '07:30 Leave Pokhara | 12:30 Lunch on the road | 16:30 Kathmandu', { stay: 'None', meals: B })],
  },
  {
    ...base, title: 'Pashupatinath and valley temples', region: 'Kathmandu Valley', season: 'All year', price: 160, featured: true, photo: 'pashupati', order: 2,
    summary: 'Pashupatinath, Guhyeshwari, Budhanilkantha, Dakshinkali and Changu Narayan in two unhurried days.',
    overview: 'The great Shiva temple on the Bagmati, the sleeping Vishnu, a goddess in a forest gorge and the oldest temple in the valley. We time the visits for morning puja and evening aarti, when the temples are most alive.',
    highlights: ['Evening aarti on the Bagmati', 'The reclining Vishnu at Budhanilkantha', 'Dakshinkali in its forest gorge', 'Changu Narayan, a World Heritage temple'],
    permits: ['Temple and heritage tickets for foreign visitors'],
    fitness: 'Two to three hours of slow walking a day, with steps at every temple.',
    gettingThere: 'We pick you up from your hotel in Kathmandu and bring you back each day.',
    faqs: [{ q: 'Can everyone go inside Pashupatinath?', a: 'Only Hindus may enter the main temple. Other visitors see it from the terraces across the river, where the evening aarti is also held.' }, { q: 'What should I know about Dakshinkali?', a: 'Animals are offered there, mainly on Tuesdays and Saturdays. We go on another day unless you ask.' }, veg, { q: 'When is Shivaratri?', a: 'In February or March, by the lunar calendar. Pashupatinath fills with pilgrims and holy men, so book early and expect long queues.' }],
    includes: ['One hotel night with breakfast', 'Private vehicle and driver', 'Local guide'],
    itinerary: [
      d('Dakshinkali temple and Pashupatinath aarti', 1350, 'Full day', 4, 'South to the goddess in the morning, and the Bagmati after dark.', '07:00 Hotel pick-up | 08:15 Dakshinkali temple | 10:30 Pharping, holy to Hindus and Buddhists | 12:30 Lunch | 15:30 Guhyeshwari and the Pashupatinath terraces | 18:00 Bagmati evening aarti | 19:30 Hotel', { stay: H, meals: B, high: 1650, tip: 'Never photograph cremations or mourners up close.' }),
      d('Budhanilkantha and Changu Narayan temple', 1350, 'Full day', 4, 'Morning puja at the sleeping Vishnu, then the hill temple with the oldest stone writing in the valley.', '06:30 Hotel pick-up | 07:15 Morning puja at Budhanilkantha | 09:00 Breakfast | 11:00 Changu Narayan | 13:00 Lunch with a valley view | 15:00 Swayambhunath | 17:00 Back at your hotel', { stay: 'None', meals: B, high: 1540 })],
  },
  {
    ...base, title: 'Manakamana and Gorakhnath pilgrimage', region: 'Gorkha', season: 'September to June', price: 210, featured: true, photo: 'manakamana', order: 3,
    summary: 'Ride the cable car to the goddess who grants wishes, then climb to Gorakhnath\'s cave. Two days.',
    overview: 'Families come to Manakamana to ask for a wish and return to give thanks. The cable car makes it an easy journey from the highway. The next morning visits Gorkha, with its Kali temple and the cave shrine of Gorakhnath.',
    highlights: ['Cable car over the Trishuli valley', 'Manakamana temple', 'Gorakhnath cave and Gorakhkali temple', 'Mountain views from the ridge'],
    routeNote: 'A landslide in September 2026 blocked the road up to Manakamana village, while the cable car kept running. The cable car also closes for yearly maintenance. We confirm both before you travel.',
    fitness: 'Short walks with steps. At festival time you may stand in a queue for several hours.',
    gettingThere: 'Three to four hours by road from Kathmandu to the cable car station at Kurintar, then about 10 minutes up.',
    faqs: [{ q: 'When is it busiest?', a: 'Saturdays, Dashain in September or October, and Nag Panchami in July or August. A weekday morning is much quieter.' }, { q: 'Are animals offered here?', a: 'Yes, some families offer goats or birds. Your guide can help you avoid that part of the grounds.' }, elders('Yes. The cable car removes the climb, and we can plan a slower second day without Gorkha\'s steps.'), veg],
    itinerary: [
      d('Drive to Kurintar, cable car to Manakamana temple', 1060, '6 hours by road in total', 2, 'Up to the temple before lunch, then on to Gorkha.', '06:30 Leave Kathmandu | 10:00 Cable car from Kurintar | 10:45 Darshan at the temple | 13:00 Lunch on the hill | 14:30 Cable car down | 17:00 Hotel in Gorkha', { stay: H, meals: 'Breakfast, lunch', high: 1350, tip: 'Buy offerings near the temple rather than carrying them up.' }),
      d('Gorakhnath and Gorakhkali temple, drive to Kathmandu', 1350, '5 to 6 hours by road', 3, 'The ridge at dawn, the palace temple and the road home.', '06:00 Walk or drive up to Gorkha Durbar | 07:00 Gorakhkali temple and Gorakhnath cave | 09:00 Breakfast | 10:30 Leave Gorkha | 16:30 Kathmandu', { stay: 'None', meals: B, high: 1450 })],
  },
  {
    ...base, title: 'Halesi Mahadev and Maratika caves', region: 'Khotang', season: 'October to May', price: 340, photo: 'halesi', order: 4,
    summary: 'A cave shrine holy to Hindus, Buddhists and Kirat people alike. Three days in the eastern hills.',
    overview: 'Hindus know Halesi as a place where Shiva hid from a demon. Buddhists call it Maratika, where Guru Rinpoche gained long life. Light falls through the roof of the great cave onto the shrine below.',
    highlights: ['The great Halesi cave and its natural skylight', 'Monastery prayers at dawn', 'Views over the Dudh Koshi hills', 'Three faiths sharing one shrine'],
    routeNote: 'The usual road uses the BP Highway, where about 30 km is being rebuilt after flood damage. Expect delays. We confirm the route and driving time before you book.',
    fitness: 'Steep, damp steps down into the cave. The drives are long and bumpy.',
    gettingThere: 'Eight to ten hours by jeep from Kathmandu, and longer after rain.',
    faqs: [elders('The road is tiring, and the cave steps are steep. Fit older guests manage well with a spare day added.'), veg, { q: 'When are the main fairs?', a: 'Shivaratri in February or March, Ram Navami in March or April and Bala Chaturdashi in November or December.' }],
    itinerary: [
      d('Drive to Halesi', 1450, '8 to 10 hours by jeep', 1, 'East along the river valleys, then up to the ridge.', '05:30 Leave Kathmandu | 08:30 Breakfast stop | 13:00 Lunch by the Sunkoshi | 16:30 Reach Halesi | 18:00 Evening prayers', { stay: L, meals: 'Breakfast, lunch, dinner' }),
      d('Halesi cave temple and Maratika monastery', 1450, 'Full day', 4, 'The caves before the crowds, then the monastery and viewpoint.', '06:00 Morning puja in the great cave | 08:00 Breakfast | 09:30 Basaha cave | 11:00 Maratika monastery | 13:00 Lunch | 15:30 Walk to the hill-top viewpoint', { stay: L, tip: 'Bring a torch and shoes with grip. The cave floor is wet all year.' }),
      d('Drive to Kathmandu', 1350, '8 to 10 hours by jeep', 0, 'The same road back, with an early start.', '06:30 Leave Halesi | 12:00 Lunch on the way | 17:00 Kathmandu', { stay: 'None', meals: 'Breakfast, lunch', high: 1450 })],
  },
  {
    ...base, title: 'Pathibhara Devi yatra', region: 'Taplejung, far east', grade: 'Moderate', season: 'March to May, October to November', price: 720, photo: 'pathibhara', order: 5,
    summary: 'A walk to the goddess at 3,794 m, facing Kanchenjunga. Six days with one pilgrim climb.',
    overview: 'Pathibhara is one of the most loved shrines in eastern Nepal. The hill is also sacred to the Limbu people, who call it Mukkumlung. You climb from the road end at dawn, make your offering and look across to Kanchenjunga if the sky is clear.',
    highlights: ['The hill-top shrine at 3,794 m', 'Kanchenjunga views', 'Rhododendron forest in spring', 'Tea gardens on the drive'],
    fitness: 'Four to five hours uphill and about three down, in one day at high altitude. You need to be comfortable with long stone steps.',
    gettingThere: 'Fly to Bhadrapur in about 45 minutes, then a full day by jeep to Taplejung.',
    safety: high,
    faqs: [{ q: 'Is there a cable car?', a: 'One has been proposed and is disputed locally. We plan this trip on foot.' }, elders('The walk is hard, and there is no easy way down. We suggest Muktinath or Manakamana for guests with heart, lung or knee trouble.'), veg],
    itinerary: [
      d('Fly to Bhadrapur, drive to Ilam', 1200, '45 minute flight and 4 hours by jeep', 0, 'Across the plains and up into the tea hills.', '08:00 Drive to the airport | 10:00 Flight to Bhadrapur | 12:00 Lunch | 13:00 Drive through Kanyam | 17:00 Hotel in Ilam', { stay: H, meals: 'Lunch, dinner' }),
      d('Drive to Taplejung', 1820, '6 to 7 hours by jeep', 0, 'A winding hill road to the bazaar at Phungling.', '08:00 Leave Ilam | 12:30 Lunch in Phidim | 15:30 Reach Taplejung | 17:00 Bazaar walk', { stay: L }),
      d('Drive to Kaflepati, short walk', 2700, '2 hours by jeep', 4, 'Gain height gently and rest before the climb.', '09:00 Drive up through Suketar | 11:00 Reach Kaflepati | 12:30 Lunch | 14:30 Walk in the forest to help you adjust | 18:00 Early dinner', { stay: L, high: 2950 }),
      d('Pathibhara temple climb and return', 2700, '7 to 8 hours on foot', 10, 'Up for the morning puja, and back to the lodge by afternoon.', '04:30 Start walking by torchlight | 09:00 Reach the temple | 09:30 Darshan and mountain views | 10:30 Start down | 13:30 Lunch at Kaflepati | 15:00 Rest', { stay: L, high: 3794, tip: 'Snow and ice are possible from November to March. Bring micro-spikes if your guide advises it.' }),
      d('Drive to Ilam', 1200, '8 hours by jeep', 0, 'Down to the tea country.', '07:00 Leave Kaflepati | 12:00 Lunch in Phidim | 16:00 Hotel in Ilam', { stay: H, high: 2700 }),
      d('Drive to Bhadrapur, fly to Kathmandu', 1350, '4 hours by jeep and a 45 minute flight', 0, 'Back to the city by afternoon.', '07:30 Leave Ilam | 12:00 Lunch near the airport | 13:30 Flight to Kathmandu | 15:00 Arrive', { stay: 'None', meals: B })],
  },
  {
    ...base, title: 'Buddhist pilgrimage around Kathmandu', region: 'Kathmandu Valley', season: 'All year, best October to April', price: 290, photo: 'boudha', order: 6,
    summary: 'Boudhanath, Swayambhunath, the Pharping caves and a night at Namobuddha monastery. Three days.',
    overview: 'Three great pilgrimage sites, Boudhanath, Swayambhunath and Namobuddha, lie within a day of each other. This trip follows them at the pace of the monks: walking the circuit at dawn, sitting in on prayers and sleeping where the chanting starts before sunrise.',
    highlights: ['Dawn circuit at Boudhanath', 'Guru Rinpoche\'s caves at Pharping', 'A night at Namobuddha', 'Morning prayers with the monks'],
    permits: ['Boudhanath and Swayambhunath tickets for foreign visitors'],
    fitness: 'Easy walks, with 365 steps at Swayambhunath or a road to the top.',
    gettingThere: 'Private vehicle from your hotel in Kathmandu.',
    faqs: [{ q: 'Do I need to be Buddhist?', a: 'No. Sit quietly, keep your phone silent and follow what the monks do.' }, { q: 'What is the monastery guesthouse like?', a: 'Plain, clean rooms and vegetarian meals, with quiet hours at night. If it is full, we use a lodge nearby.' }, { q: 'When is Buddha Jayanti?', a: 'On the full moon in April or May. Boudhanath and Swayambhunath are lit with butter lamps.' }],
    itinerary: [
      d('Swayambhunath and Boudhanath stupa', 1350, 'Full day', 5, 'The hill-top stupa in the morning and the great dome at dusk.', '08:30 Swayambhunath | 11:30 Visit a thangka painting school | 13:00 Lunch | 15:00 Kopan monastery, when open to visitors | 17:00 Butter lamps at Boudhanath | 19:00 Hotel by the stupa', { stay: H, meals: B }),
      d('Pharping caves, drive to Namobuddha monastery', 1750, '4 hours by road', 3, 'The meditation caves, then up to the monastery on the ridge.', '05:45 Dawn circuit of Boudhanath | 07:30 Breakfast | 09:30 Asura and Yangleshö caves at Pharping | 12:30 Lunch | 15:30 Reach Namobuddha | 17:00 Evening prayers', { stay: 'Monastery guesthouse', meals: 'Breakfast, dinner' }),
      d('Namobuddha morning prayers, drive to Kathmandu', 1350, '2 hours by road', 4, 'The story of the prince and the tigress, told where it is said to have happened.', '05:30 Morning prayers | 07:00 Breakfast | 08:30 Walk to the tigress shrine and stupa | 11:00 Drive back | 13:00 Kathmandu', { stay: 'None', meals: B, high: 1750 })],
  },
];
