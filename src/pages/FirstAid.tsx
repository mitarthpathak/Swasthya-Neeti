import { useMemo, useState } from 'react';
import {
  Ambulance,
  ArrowLeft,
  Baby,
  Bandage,
  Bone,
  Brain,
  ChevronRight,
  CircleX,
  Droplets,
  Flame,
  FlaskConical,
  HandHeart,
  HeartPulse,
  MapPin,
  Phone,
  Search,
  Square,
  Sun,
  Thermometer,
  Utensils,
  Volume2,
  Wind,
  Worm,
  Zap,
  BedSingle,
  type LucideIcon,
} from 'lucide-react';
import { assessMessage } from '../../shared/triage.js';
import { AppFrame } from '../components/AppFrame';
import { HELPLINES, HOSPITAL_SEARCH_URL } from '../config';
import { CALL_FIRST, guidesEn, guidesHi, type Guide, type GuideId } from '../content/firstAid';
import { useCopy } from '../i18n';
import type { Settings } from '../lib/settings';
import { useSpeech } from '../lib/speech';
import type { User } from '../types';

const icons: Record<GuideId, LucideIcon> = {
  'heart-attack': HeartPulse,
  unconscious: BedSingle,
  breathing: Wind,
  choking: Utensils,
  stroke: Brain,
  seizure: Zap,
  bleeding: Bandage,
  poisoning: FlaskConical,
  snakebite: Worm,
  heatstroke: Sun,
  burns: Flame,
  'animal-bite': Bone,
  diarrhoea: Droplets,
  fever: Thermometer,
  'child-fever': Baby,
  pregnancy: Baby,
  'mental-health': HandHeart,
};
const ids = Object.keys(guidesEn) as GuideId[];

const words = {
  en: {
    lead: 'Works without internet once you have opened this site.',
    search: 'What happened?',
    none: 'Nothing found. If you are worried, call 112.',
    all: 'All topics',
    call: 'Call for help first',
    do: 'Do this',
    dont: 'Do not',
    signs: 'Signs',
    more: 'Also see',
    ask: 'Ask the assistant',
    note: 'General first aid only. It does not replace a doctor or first aid training.',
    other: 'हिन्दी में पढ़ें',
    tel112: 'Call 112',
    tel108: 'Ambulance 108',
    maps: 'Hospitals near me',
  },
  hi: {
    lead: 'एक बार खोलने के बाद यह बिना इंटरनेट के भी चलता है।',
    search: 'क्या हुआ?',
    none: 'कुछ नहीं मिला। चिंता हो तो 112 पर कॉल करें।',
    all: 'सभी विषय',
    call: 'पहले मदद के लिए कॉल करें',
    do: 'यह करें',
    dont: 'यह न करें',
    signs: 'पहचान',
    more: 'यह भी देखें',
    ask: 'सहायक से पूछें',
    note: 'यह केवल सामान्य प्राथमिक उपचार है। यह डॉक्टर या प्रशिक्षण की जगह नहीं लेता।',
    other: 'Read in English',
    tel112: '112 पर कॉल करें',
    tel108: 'एम्बुलेंस 108',
    maps: 'पास के अस्पताल',
  },
};

/** Match on the words of a page, or on meaning through the same rules the chat uses ("saanp ne kata"). */
export function findGuides(query: string, guides: Record<GuideId, Guide>): GuideId[] {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return ids;
  const understood = assessMessage(query).matches.map(({ guide }) => guide as GuideId);
  const byText = ids.filter((id) =>
    `${guidesEn[id].title} ${guides[id].title} ${guides[id].signs}`.toLowerCase().includes(wanted),
  );
  return [...new Set([...understood, ...byText])].filter((id) => id in guides);
}

export default function FirstAid({
  topic,
  user,
  settings,
  onSignIn,
}: {
  topic: string;
  user: User | null;
  settings: Settings;
  onSignIn: () => void;
}) {
  const [choice, setChoice] = useState<'en' | 'hi' | null>(null);
  const lang = choice ?? (settings.language === 'Hindi' ? 'hi' : 'en');
  const guides: Record<GuideId, Guide> = lang === 'hi' ? guidesHi : guidesEn;
  const text = words[lang];
  const id = Object.hasOwn(guidesEn, topic) ? (topic as GuideId) : null;
  const appCopy = useCopy(settings.language);

  return (
    <AppFrame
      copy={appCopy}
      onSignIn={onSignIn}
      lite={settings.lite}
      page="first-aid"
      tools={
        <button
          className="chip"
          lang={lang === 'hi' ? 'en' : 'hi'}
          onClick={() => setChoice(lang === 'hi' ? 'en' : 'hi')}
          type="button"
        >
          {text.other}
        </button>
      }
      user={user}
    >
      <main className="page" lang={lang}>
        {id ? (
          <Topic guide={guides[id]} id={id} key={id} lang={lang} lite={settings.lite} />
        ) : (
          <Topics guides={guides} lang={lang} />
        )}
        <p className="muted page-note">{text.note}</p>
      </main>
    </AppFrame>
  );
}

function Topics({ guides, lang }: { guides: Record<GuideId, Guide>; lang: 'en' | 'hi' }) {
  const text = words[lang];
  const [query, setQuery] = useState('');
  const found = useMemo(() => findGuides(query, guides), [query, guides]);
  return (
    <>
      <h1 className="page-title">{lang === 'hi' ? 'प्राथमिक उपचार' : 'First aid'}</h1>
      <p className="muted">{text.lead}</p>
      <CallRow lang={lang} />
      <label className="search">
        <Search aria-hidden size={20} />
        <input
          aria-label={text.search}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={text.search}
          type="search"
          value={query}
        />
      </label>
      <ul className="topics">
        {found.map((id) => {
          const Icon = icons[id];
          return (
            <li key={id}>
              <a href={`#first-aid/${id}`}>
                <span className={CALL_FIRST.has(id) ? 'topic-icon topic-icon-urgent' : 'topic-icon'}>
                  <Icon aria-hidden size={22} />
                </span>
                <strong>{guides[id].title}</strong>
                <ChevronRight aria-hidden size={18} />
              </a>
            </li>
          );
        })}
      </ul>
      {!found.length && <p role="status">{text.none}</p>}
    </>
  );
}

function CallRow({ lang }: { lang: 'en' | 'hi' }) {
  const text = words[lang];
  return (
    <div className="call-row">
      <a className="button button-danger" href={`tel:${HELPLINES.emergency}`}>
        <Phone aria-hidden size={18} /> {text.tel112}
      </a>
      <a className="button button-danger" href={`tel:${HELPLINES.ambulance}`}>
        <Ambulance aria-hidden size={18} /> {text.tel108}
      </a>
      <a className="button button-plain" href={HOSPITAL_SEARCH_URL} rel="noreferrer" target="_blank">
        <MapPin aria-hidden size={18} /> {text.maps}
      </a>
    </div>
  );
}

function Topic({ id, guide, lang, lite }: { id: GuideId; guide: Guide; lang: 'en' | 'hi'; lite: boolean }) {
  const text = words[lang];
  const speech = useSpeech();
  const speaking = speech.speakingId === id;
  const spoken = [guide.title, ...guide.steps, `${text.dont}:`, ...guide.avoid].join('. ');
  return (
    <article className="topic">
      <a className="text-button" href="#first-aid">
        <ArrowLeft aria-hidden size={18} /> {text.all}
      </a>
      <h1 className="page-title">{guide.title}</h1>
      <p className="topic-signs">
        <b>{text.signs}:</b> {guide.signs}
      </p>
      {CALL_FIRST.has(id) && <p className="topic-call">{text.call}</p>}
      {id === 'mental-health' ? (
        <div className="call-row">
          <a className="button" href={`tel:${HELPLINES.mentalHealth}`}>
            <Phone aria-hidden size={18} /> Tele-MANAS {HELPLINES.mentalHealth}
          </a>
        </div>
      ) : (
        <CallRow lang={lang} />
      )}
      {speech.supported && (
        <button
          className="chip"
          onClick={() => (speaking ? speech.stop() : speech.speak(id, spoken, lang))}
          type="button"
        >
          {speaking ? <Square aria-hidden size={14} /> : <Volume2 aria-hidden size={18} />}{' '}
          {lang === 'hi' ? (speaking ? 'रोकें' : 'सुनें') : speaking ? 'Stop' : 'Listen'}
        </button>
      )}
      <h2>{text.do}</h2>
      <ol className="steps">
        {guide.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <h2>{text.dont}</h2>
      <ul className="avoid">
        {guide.avoid.map((item) => (
          <li key={item}>
            <CircleX aria-hidden size={20} /> {item}
          </li>
        ))}
      </ul>
      <a className="text-button" href={lite ? '#low-resources' : '#chat'}>
        {text.ask} <ChevronRight aria-hidden size={18} />
      </a>
    </article>
  );
}
