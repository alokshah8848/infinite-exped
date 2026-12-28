// The bot thinks in English. This turns a question typed in Nepali or Hindi into the English words brain.js knows,
// and shows its English buttons in the visitor's language.
import { tr } from '../i18n/index.js';

const UNWELL = /टाउको दुख|टाउको दुखे|सिर ?दर्द|सर ?दर्द|सिर में दर्द|चक्कर|रिँगटा|रिङ्गटा|वाकवाकी|बान्ता|उल्टी|सास फेर्न|सांस|साँस|बेहोस|बेहोश/;
// Longer phrases come first, so they win over the words inside them.
const WORDS = [
  ['लेक लाग|उचाइको रोग|उचाइ लाग|ऊंचाई की बीमारी|ऊँचाई की बीमारी|एल्टिट्यूड|अल्टिच्युड', 'altitude sickness'],
  ['कति दिन|कितने दिन|कितना समय|कति समय', 'how many days ?'], ['कति पर्छ|कति लाग्छ|कितना खर्च|कितने का|कितने की|खर्च|मूल्य|कीमत|क़ीमत|शुल्क|दाम|पैसा', 'cost ?'],
  ['मेरो योजना|मेरी यात्रा की योजना|यात्रा योजना|योजना बना|योजना', 'plan my trip'], ['फेरि सुरु|फिर से शुरू|नए सिरे', 'start again'], ['रद्द|बन्द गर|बंद कर', 'cancel'],
  ['कहिले|कब|मौसम|उपयुक्त समय|सही समय', 'season when ?'], ['के के बोक|के बोक|के ल्याउ|क्या ले जा|क्या लाना|क्या पैक|सामान|सामग्री|बोक्ने', 'pack ?'],
  ['अनुमति|परमिट|पर्मिट|भिसा|वीज़ा|वीजा', 'permit ?'], ['बाटो खुल|सडक खुल|रास्ता खुला|सड़क खुली|खुला छ|खुला है', 'road open ?'], ['सुरक्षा|सुरक्षित|बीमा|उद्धार|बचाव', 'safety ?'],
  ['दैनिक कार्यक्रम|मार्ग|बाटो|रास्ता|रूट|कार्यक्रम', 'route ?'], ['कसरी पुग|कैसे पहुंच|कैसे पहुँच|कैसे जाए', 'getting there ?'], ['के के समावेश|समावेश|शामिल', 'included ?'],
  ['कति गाह्रो|कितना कठिन|कितनी कठिन|गाह्रो|कठिन|मुश्किल', 'how difficult ?'], ['सम्पर्क|संपर्क|फोन|ह्वाट्सएप|व्हाट्सएप|इमेल|ईमेल|बुक|कार्यालय', 'contact'],
  ['नमस्ते|नमस्कार', 'namaste'], ['धन्यवाद|शुक्रिया', 'thanks'], ['थाहा छैन|पता नहीं|निश्चित छैन|जे भए पनि|कुछ भी|कोई भी', 'not sure'],
  ['एभरेस्ट|एवरेस्ट|सगरमाथा', 'everest'], ['बेस क्याम्प|बेस कैंप|बेस कैम्प|आधार शिविर', 'base camp'], ['अन्नपूर्ण', 'annapurna'], ['सर्किट|परिक्रमा', 'circuit'], ['मनास्लु', 'manaslu'], ['लाङटाङ|लाङ्टाङ|लांगटांग|लैंगटैंग', 'langtang'], ['मर्दी', 'mardi himal'], ['गोक्यो', 'gokyo'], ['गोसाइँकुण्ड|गोसाईंकुंड|गोसाइकुण्ड|गोसाईकुंड', 'gosaikunda'], ['मुस्ताङ|मुस्तांग|मुस्टांग', 'mustang'], ['अपर|माथिल्लो', 'upper'], ['त्सुम|चुम', 'tsum'], ['कञ्चनजङ्घा|कंचनजंगा|कञ्चनजंघा', 'kanchenjunga'], ['पिके', 'pikey'], ['रारा', 'rara'], ['पुन ?हिल|पून ?हिल', 'poon hill'], ['अमा ?दब्लम|आमा ?दब्लम|अमा ?डबलाम|आमा ?डबलाम', 'ama dablam'], ['आइल्यान्ड|आइलैंड', 'island'], ['मेरा पिक|मेरा पीक', 'mera peak'],
  ['मुक्तिनाथ', 'muktinath'], ['पशुपति', 'pashupatinath'], ['मनकामना', 'manakamana'], ['हलेसी|हलेसि', 'halesi'], ['पाथीभरा|पाथिभरा', 'pathibhara'], ['लुम्बिनी|लुंबिनी', 'lumbini'], ['जनकपुर', 'janakpur'], ['पोखरा', 'pokhara'], ['चितवन', 'chitwan'], ['बन्दीपुर|बंदीपुर', 'bandipur'], ['इलाम', 'ilam'], ['बौद्ध|बुद्ध', 'buddhist'], ['तिहार|दीपावली|दिवाली', 'tihar'], ['तिजी', 'tiji'], ['शिवपुरी', 'shivapuri'],
  ['प्याराग्लाइडिङ|पैराग्लाइडिंग', 'paragliding'], ['र्‍?याफ्टिङ|राफ्टिङ|राफ्टिंग|रैफ्टिंग', 'rafting'], ['बन्जी|बंजी', 'bungee'], ['जिपलाइन|ज़िपलाइन|जिपलाईन', 'zipline'], ['क्यानोनिङ|कैन्योनिंग|कैनियनिंग', 'canyoning'], ['कायाक|कयाक', 'kayaking'], ['सिनेमा|फिल्म|फ़िल्म', 'cinema'], ['योग|योगा', 'yoga'], ['मोटरसाइकल|मोटरसाइकिल|मोटरबाइक', 'motorbike'], ['त्रिशूली|त्रिशुली', 'trishuli'],
  ['धार्मिक|तीर्थ|मन्दिर|मंदिर', 'religious'], ['चाडपर्व|चाड|पर्व|उत्सव|त्योहार|त्यौहार|महोत्सव', 'festival'], ['हिमाल चढ|चोटी|शिखर|आरोहण|पर्वतारोहण|चढ़ाई', 'climb a peak expedition'], ['पदयात्रा|ट्रेकिङ|ट्रेकिंग|ट्रेक|हाइकिङ|हाइकिंग', 'trek'], ['सांस्कृतिक|संस्कृति|घुमघाम|भ्रमण|घूमना|टुर|टूर', 'tour'], ['बाहिरी गतिविधि|आउटडोर|गतिविधि', 'outdoor activity'],
  ['सजिलो|आसान|सरल', 'easy'], ['पहिलो पटक|पहिलो चोटि|पहली बार|नयाँ|शुरुआती|नौसिखिया|सुरुवाती', 'beginner first time new'], ['डोरी|रस्सी', 'climbed with ropes'], ['प्रायः|अक्सर|नियमित', 'often'],
  ['बच्चा|बच्च|परिवार', 'family with children'], ['एक्लै|म मात्र|अकेल|सिर्फ मैं', 'just me'], ['जना|लोग|व्यक्ति', 'people'], ['दिन', 'days'], ['हप्ता|हफ्ते|हफ़्ते|सप्ताह', 'weeks'],
  ['जनवरी', 'january'], ['फेब्रुअरी|फ़रवरी|फरवरी', 'february'], ['मार्च', 'march'], ['अप्रिल|अप्रैल', 'april'], ['जुन|जून', 'june'], ['जुलाई', 'july'], ['अगस्ट|अगस्त', 'august'], ['सेप्टेम्बर|सितंबर|सितम्बर', 'september'], ['अक्टोबर|अक्टूबर|अक्तूबर', 'october'], ['नोभेम्बर|नवंबर|नवम्बर', 'november'], ['डिसेम्बर|दिसंबर|दिसम्बर', 'december'],
  ['एक', '1'], ['दुई|दो(?![ऀ-ॿ])', '2'], ['तीन', '3'], ['चार', '4'], ['पाँच|पांच', '5'], ['कति|कितन|क्या|कैसे|कसरी|कुन|कौन', '?'],
].map(([native, english]) => [new RegExp(native, 'g'), ` ${english} `]);

export function toEnglish(raw) {
  let s = raw.normalize('NFC').replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d));
  if (!/[ऀ-ॿ]/.test(s)) return s;
  if (UNWELL.test(s)) return 'I have a headache and feel dizzy';
  s = s.replace(/(?<![ऀ-ॿ])(मे|मई)(मा|को)?(?![ऀ-ॿ])/g, ' in may ');
  for (const [native, english] of WORDS) s = s.replace(native, english);
  s = s.replace(/[ऀ-ॿ]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s.includes('?') ? `${s.replace(/\s*\?\s*/g, ' ').trim()}?` : s;
}

const PATTERNS = [[/^Plan (.+)$/, 'Plan {title}'], [/^What should I carry for (.+)\?$/, 'What should I carry for {title}?'], [/^Show the route for (.+)$/, 'Show the route for {title}'], [/^When is the best time for (.+)\?$/, 'When is the best time for {title}?'], [/^What does (.+) cost\?$/, 'What does {title} cost?']];
export function buttonText(say) {
  const whole = tr(say); if (whole !== say) return whole;
  for (const [re, text] of PATTERNS) { const m = say.match(re); if (m) return tr(text, { title: tr(m[1]) }); }
  return say;
}
