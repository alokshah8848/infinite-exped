import { useLocation } from 'react-router-dom';
import { useApi, useTitle } from '../api.js';
import { tr } from '../i18n/index.js';
import { EnquiryForm, Footer, Social } from '../ui.jsx';
export default function Contact() {
  useTitle('Plan a trip');
  const { state, key } = useLocation(), fill = state?.fill;
  const { data: s } = useApi('/settings');
  return (<><main className="page"><section className="ask contact"><div>
    <h1>{tr('Plan a trip')}</h1><p>{tr(fill ? 'Your SherpaBot plan is in the form. Check it, add your name and email, then send it.' : 'Tell us when you want to come and what you want to do. A rough idea is enough to start.')}</p>
    {s && <address>{[s.phone, s.phone2].filter(Boolean).map((p) => <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`}>{p}</a>)}{s.whatsapp && <a href={`https://wa.me/${s.whatsapp.replace(/\D/g, '')}`}>{tr('WhatsApp')}</a>}{s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}{s.address && <span>{s.address}</span>}</address>}
    <Social settings={s} />
    {s?.about && <p>{tr(s.about)}</p>}
  </div><EnquiryForm key={key} fill={fill} /></section></main><Footer /></>);
}
