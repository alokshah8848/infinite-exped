// Travel guide: general advice for visiting Nepal. Keep it free of prices and dates that go out of date quickly.
import { Link } from 'react-router-dom';
import { useTitle } from '../api.js';
import { tr } from '../i18n/index.js';
import { Footer } from '../ui.jsx';

const PARTS = [['seasons', 'When to come'], ['festivals', 'Festivals'], ['arrive', 'Visa and arrival'], ['permits', 'Permits and guides'], ['altitude', 'Altitude'], ['money', 'Money and phones'], ['temples', 'Temple manners'], ['health', 'Food and health'], ['care', 'Travel with care'], ['questions', 'Questions']];
const SEASONS = [
  ['Spring', 'March to May', 'Warm days, rhododendrons in flower and the main season for climbing Everest. Haze can build up in the hills by late April.', 'Good for treks, expeditions, Tiji and cycling'],
  ['Monsoon', 'June to September', 'Rain most afternoons, green hills and few visitors. Landslides can close roads. Upper Mustang lies behind the mountains and stays drier.', 'Good for Upper Mustang, rice planting and city culture'],
  ['Autumn', 'October to November', 'The clearest skies of the year and steady weather. It is also the busiest season, so book rooms and flights early.', 'Good for almost everything'],
  ['Winter', 'December to February', 'Sunny, quiet and cold, with freezing nights in the hills. High passes may close with snow. Fog can delay flights to the plains.', 'Good for Lumbini, Janakpur, Chitwan and wellness hikes'],
];
const FESTIVALS = [
  ['Maha Shivaratri', 'February or March', 'Pilgrims and holy men fill Pashupatinath for the night of Shiva.'],
  ['Holi', 'March', 'Coloured powder and water. The hills and the plains often celebrate a day apart.'],
  ['Bisket Jatra', 'April', 'Bhaktapur pulls its great chariot to welcome the Nepali new year.'],
  ['Buddha Jayanti', 'April or May', 'The birth of the Buddha, marked at Lumbini, Boudhanath and Swayambhunath.'],
  ['Tiji', 'May, sometimes June', 'Three days of masked dances in Lo Manthang.'],
  ['Asar 15', 'End of June', 'National Paddy Day, with rice planting, mud, curd and beaten rice.'],
  ['Teej', 'August or September', 'Women in red fast, sing and dance, most famously at Pashupatinath.'],
  ['Indra Jatra', 'September', 'Masked dancers and the living goddess\'s chariot in old Kathmandu.'],
  ['Dashain', 'September or October', 'The longest family festival. Many offices and shops close, and buses are full.'],
  ['Tihar', 'October or November', 'Five days of lamps, garlands for animals and blessings between brothers and sisters.'],
  ['Chhath', 'October or November', 'Prayers to the setting and rising sun by the ponds of Janakpur.'],
  ['Mani Rimdu', 'October or November', 'Monks dance at Tengboche monastery, below Ama Dablam.'],
];
const FAQS = [
  ['Do I need to be very fit to trek?', 'Not for every route. If you can walk four to five hours on hills with a small pack, the easier treks will suit you. Start regular walks with some climbing six to eight weeks before you come.'],
  ['Can I travel with children or older parents?', 'Yes. City tours, Chitwan, Pokhara, Lumbini and Manakamana work well. Tell us about anyone\'s health needs, and we choose the pace and the height to match.'],
  ['What insurance do I need?', 'A policy that covers your activity by name, the highest point of your trip, medical care and helicopter rescue. Bring a copy and the emergency number.'],
  ['Can I leave luggage in Kathmandu?', 'Hotels usually keep a bag while you are on the trail. Leave it locked and keep valuables with you.'],
  ['Can we change the plan?', 'Yes. Every itinerary on this site is a starting point. We can add rest days, join two trips together or make one shorter.'],
  ['What if a flight or road is closed?', 'Mountain weather and landslides do cause delays. We keep spare time where we can, tell you early and offer another route. Try not to book your international flight for the day after a mountain flight.'],
  ['How much should I tip?', 'Tips are welcome but never required. Groups often collect one amount for the crew at the end. Ask us for a guide figure for your trip.'],
];
const Part = ({ id, children }) => <section id={id} className="guide-part"><h2>{tr(PARTS.find(([k]) => k === id)[1])}</h2>{children}</section>;

export default function Guide() {
  useTitle('Travel guide to Nepal');
  return (<>
    <main className="page guide">
      <h1>{tr('Before you come to Nepal')}</h1>
      <p className="lead">{tr('The things our guests ask most, in one place. Rules and fees can change, so we confirm the details for your dates when you book.')}</p>
      <nav className="jump" aria-label={tr('In this guide')}>{PARTS.map(([id, name]) => <a key={id} href={`#${id}`}>{tr(name)}</a>)}</nav>

      <Part id="seasons"><div className="season-grid">{SEASONS.map(([name, months, text, good]) => <article key={name}><h3>{tr(name)}</h3><p className="muted">{tr(months)}</p><p>{tr(text)}</p><p><strong>{tr(good)}</strong></p></article>)}</div>
        <Link className="btn quiet" to="/trips?category=seasonal">{tr('See seasonal events')}</Link></Part>

      <Part id="festivals"><p>{tr('Most festivals follow the lunar calendar, so the date moves each year. Ask us for the exact days before you book flights.')}</p>
        <dl className="festivals">{FESTIVALS.map(([name, when, text]) => <div key={name}><dt>{tr(name)}<span>{tr(when)}</span></dt><dd>{tr(text)}</dd></div>)}</dl></Part>

      <Part id="arrive"><ul className="guide-list">
        <li>{tr('Many nationalities can get a tourist visa on arrival at Kathmandu airport for 15, 30 or 90 days. Some must apply before they travel, so check with the Department of Immigration or a Nepali embassy.')}</li>
        <li>{tr('Your passport should be valid for at least six months from the day you arrive.')}</li>
        <li>{tr('Bring US dollars in cash for the visa, in case the card machines are not working.')}</li>
        <li>{tr('Indian citizens do not need a visa, but should carry a passport or voter ID card.')}</li>
        <li>{tr('Send us your flight number, and we meet you outside arrivals.')}</li></ul></Part>

      <Part id="permits"><ul className="guide-list">
        <li>{tr('Most treks need a national park or conservation area permit. We arrange it with a copy of your passport.')}</li>
        <li>{tr('Upper Mustang, Manaslu, Tsum and Kanchenjunga are restricted areas. They need an extra permit and a licensed guide.')}</li>
        <li>{tr('Climbing peaks needs a climbing permit in the name of each climber.')}</li>
        <li>{tr('Heritage squares and large temples sell entry tickets at the gate, and foreign visitors pay a different rate.')}</li></ul></Part>

      <Part id="altitude"><p>{tr('Altitude sickness can affect anyone, however fit. It is most common above 2,500 m, and going up slowly is the best protection.')}</p><ul className="guide-list">
        <li>{tr('Above 3,000 m, try to sleep no more than about 500 m higher each night, and rest every three or four days.')}</li>
        <li>{tr('Headache with nausea, dizziness or poor sleep is a warning. Tell your guide and do not go higher.')}</li>
        <li>{tr('Confusion, unsteady walking or breathlessness at rest is an emergency. Go down at once and call for rescue.')}</li>
        <li>{tr('Drink plenty, eat well and avoid alcohol and sleeping tablets on the way up.')}</li>
        <li>{tr('Talk to your doctor about medicine such as acetazolamide before you travel.')}</li></ul></Part>

      <Part id="money"><ul className="guide-list">
        <li>{tr('The currency is the Nepali rupee. Cities have cash machines, but trails mostly do not, so carry small notes.')}</li>
        <li>{tr('Cards work in larger hotels and shops, often with an extra charge.')}</li>
        <li>{tr('A local SIM or eSIM is easy to set up with your passport. Signal is good in towns and patchy in high valleys.')}</li>
        <li>{tr('Teahouses usually charge for hot showers, Wi-Fi and phone charging. A power bank saves money.')}</li>
        <li>{tr('Power is 230 V, with type C, D and M sockets. Bring an adapter.')}</li></ul></Part>

      <Part id="temples"><ul className="guide-list">
        <li>{tr('Cover shoulders and knees, and take off your shoes where others do.')}</li>
        <li>{tr('Walk round stupas, shrines and mani walls clockwise.')}</li>
        <li>{tr('Some inner temples are open to Hindus only. Your guide will tell you and find the best place to watch.')}</li>
        <li>{tr('Leave leather belts and bags outside Hindu temples if asked.')}</li>
        <li>{tr('Ask before you take photos of people or prayers. Never photograph cremations up close.')}</li>
        <li>{tr('Give and receive with your right hand, or with both hands.')}</li></ul>
        <Link className="btn quiet" to="/trips?category=religious">{tr('See religious tours')}</Link></Part>

      <Part id="health"><ul className="guide-list">
        <li>{tr('Do not drink tap water. Use boiled, filtered or treated water, and refill your own bottle.')}</li>
        <li>{tr('Dal bhat, the plate of rice, lentils and vegetables, is fresh, filling and usually comes with seconds.')}</li>
        <li>{tr('On high trails, vegetarian food is the safer choice because meat is carried up without cooling.')}</li>
        <li>{tr('Ask a travel clinic about vaccines a few weeks before you leave.')}</li>
        <li>{tr('Bring enough of your own medicines for the whole trip, with the prescription.')}</li></ul></Part>

      <Part id="care"><ul className="guide-list">
        <li>{tr('Carry your rubbish down, and say no to plastic bottles where refills are sold.')}</li>
        <li>{tr('Eat and sleep in local lodges, and buy crafts from the people who make them.')}</li>
        <li>{tr('Do not give sweets or money to children. Ask us about schools or health posts that accept help.')}</li>
        <li>{tr('Porters need warm clothes, insurance and fair loads. Ask any company about this, including us.')}</li></ul></Part>

      <Part id="questions"><div className="faqs">{FAQS.map(([q, a]) => <details key={q}><summary>{tr(q)}</summary><p>{tr(a)}</p></details>)}</div>
        <Link className="btn" to="/contact">{tr('Ask us something else')}</Link></Part>
    </main><Footer />
  </>);
}
