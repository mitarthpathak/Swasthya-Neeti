import { useRef } from 'react';
import { motion, MotionConfig, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react';
import { BellRing, Bot, ChevronUp, Cross, FileText, LineChart, MessageCircle, Phone, Stethoscope, WifiOff } from 'lucide-react';
import { LANGUAGES } from '../../shared/languages.js';
import { Brand } from '../components/AppFrame';
import { HELPLINES } from '../config';
import type { AuthMode, User } from '../types';
import '../styles/home.css';

const kitPoints = [
  {
    eyebrow: 'Ask',
    title: 'Speak or type, in your language.',
    body: 'Say what is wrong the way you would tell a neighbour. Swasthya-Neeti understands ten languages, and can read the answer back to you.',
    badge: 'No account needed',
  },
  {
    eyebrow: 'Be safe',
    title: 'Danger signs come first.',
    body: 'Every message is checked for signs such as chest pain, a snake bite or heavy bleeding. If one is there, the right number to call shows at once, even with no internet.',
    badge: '112 and 108 in one tap',
  },
  {
    eyebrow: 'Act',
    title: 'Know what to do now.',
    body: 'Simple first aid steps in English and Hindi: what to do, and what not to do. Once you have opened the site, they stay on your phone.',
    badge: 'Works offline',
  },
  {
    eyebrow: 'Follow up',
    title: 'Keep track after the visit.',
    body: 'Set medicine reminders. Note blood pressure, sugar and fever. Get a lab report explained in plain words before you see the doctor.',
    badge: 'Only you can see it',
  },
];

const features = [
  { title: 'Medicine reminders', body: 'Add them to your phone calendar and the alarm rings even without internet.', Icon: BellRing, href: '#dashboard/reminders' },
  { title: 'Health readings', body: 'Blood pressure, sugar, oxygen, fever, pulse and weight, with a clear word on what each one means.', Icon: LineChart, href: '#dashboard/readings' },
  { title: 'Lab reports explained', body: 'Upload a report and get it in simple words, with questions to ask your doctor.', Icon: FileText, href: '#dashboard/reports' },
  { title: 'For slow phones', body: 'A simple version with big text, plain colours and very little data.', Icon: WifiOff, href: '#low-resources' },
];

const reveal = { initial: { opacity: 0, y: 32 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.25 }, transition: { duration: 0.55 } } as const;

type HomeProps = { user: User | null; onAuth: (mode: AuthMode) => void; onLanguage: (language: string) => void };

export default function Home({ user, onAuth, onLanguage }: HomeProps) {
  const storyRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: storyRef, offset: ['start start', 'end end'] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.25 });

  return (
    <MotionConfig reducedMotion="user">
      <div className="home" id="top">
        <header className="topbar">
          <Brand />
          <nav aria-label="Main">
            <a className="topbar-link" href="#first-aid">First aid</a>
            <a className="topbar-link" href="#dashboard">My health</a>
          </nav>
          {user ? (
            <a aria-label={`My account: ${user.username}`} className="avatar" href="#dashboard/account">{user.username.slice(0, 1).toUpperCase()}</a>
          ) : (
            <button className="button button-small button-plain" onClick={() => onAuth('signin')} type="button">Sign in</button>
          )}
        </header>

        <main>
          <section className="hero">
            <div className="hero-copy">
              <p className="eyebrow">Health guidance for every village in Bharat</p>
              <h1>
                {['Listen.', 'Guide.', 'Heal.'].map((word, index) => (
                  <motion.span animate={{ opacity: 1, y: 0 }} initial={{ opacity: 0, y: 40 }} key={word} transition={{ duration: 0.6, delay: index * 0.1 }}>{word}</motion.span>
                ))}
              </h1>
              <p className="hero-text">Tell it what is wrong, by voice or text. It answers in simple words, warns you about danger signs, and tells you when to see a doctor.</p>
              <div className="hero-actions">
                <a className="button button-large" href="#chat"><MessageCircle aria-hidden size={20} /> Ask a question</a>
                <a className="button button-large button-plain" href="#first-aid"><Cross aria-hidden size={20} /> First aid</a>
              </div>
              <div className="hero-languages">
                <p>Choose your language</p>
                <div>
                  {LANGUAGES.map(({ name, native, code }) => <a className="chip" href="#chat" key={name} lang={code} onClick={() => onLanguage(name)}>{native}</a>)}
                </div>
              </div>
            </div>
            <div aria-hidden className="hero-visual"><MedicalKit className="hero-box" progress={progress} /></div>
          </section>

          <section aria-label="How it helps" className="kit-story" id="kit-story" ref={storyRef}>
            <div className="kit-story-copy">
              {kitPoints.map((point) => (
                <motion.article className="kit-copy-card" key={point.eyebrow} {...reveal}>
                  <p className="eyebrow">{point.eyebrow}</p>
                  <h2>{point.title}</h2>
                  <p>{point.body}</p>
                  <span className="story-stat">{point.badge}</span>
                </motion.article>
              ))}
            </div>
            <div aria-hidden className="kit-story-visual">
              <div className="kit-visual-frame"><MedicalKit className="sticky-box" items progress={progress} /></div>
            </div>
          </section>

          <section className="features">
            <h2>Everything stays in one place.</h2>
            <div className="feature-grid">
              {features.map(({ title, body, Icon, href }) => (
                <motion.a className="feature-card" href={href} key={title} {...reveal}>
                  <span className="feature-icon"><Icon aria-hidden size={22} /></span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </motion.a>
              ))}
            </div>
          </section>

          <section className="home-help">
            <div>
              <h2>In an emergency, call first.</h2>
              <p>These numbers are free from any phone in India.</p>
            </div>
            <ul>
              {[
                [HELPLINES.emergency, 'Any emergency'],
                [HELPLINES.ambulance, 'Ambulance'],
                [HELPLINES.healthAdvice, 'Health advice (most states)'],
                [HELPLINES.mentalHealth, 'Tele-MANAS, mental health'],
              ].map(([number, label]) => <li key={number}><a href={`tel:${number}`}><Phone aria-hidden size={18} /><strong>{number}</strong><span>{label}</span></a></li>)}
            </ul>
          </section>
        </main>

        <footer className="home-foot">
          <p>Swasthya-Neeti gives general health information. It does not diagnose and is not a doctor.</p>
          <nav aria-label="More">
            <a href="#low-resources">Simple version</a>
            <a href="#first-aid">First aid</a>
            <a href="#privacy">Privacy and terms</a>
          </nav>
          <a className="scroll-top" href="#top"><ChevronUp aria-hidden size={18} /> Back to top</a>
        </footer>
      </div>
    </MotionConfig>
  );
}

/** Narrow screens have less room for the kit's contents to spread. */
const spread = () => (window.innerWidth <= 640 ? 0.48 : window.innerWidth <= 1080 ? 0.72 : 1);

function MedicalKit({ progress, className, items = false }: { progress: MotionValue<number>; className: string; items?: boolean }) {
  const rotate = useTransform(progress, [0, 1], [-8, 4]);
  const scale = useTransform(progress, [0, 0.38, 0.7, 1], [1, 1.04, 0.95, 0.85]);
  const lidRotate = useTransform(progress, [0, 0.15, 0.36, 1], [0, 0, -160, -168]);
  const y = useTransform(progress, [0.15, 0.36], ['0%', '-22%']); // Make room for the open lid.
  const baseScale = useTransform(progress, [0.2, 0.55, 1], [1, 0.96, 0.88]);

  return (
    <motion.div className={`medical-box ${className}`} style={{ rotate, scale, y }}>
      <div className="box-shadow" />
      {/* x is set here because motion replaces the whole CSS transform. */}
      <motion.div className="box-lid" style={{ x: '-50%', rotateX: lidRotate }}>
        <div className="lid-handle" />
        <div className="lid-latch left" />
        <div className="lid-latch right" />
        <div className="cross-mark horizontal" />
        <div className="cross-mark vertical" />
      </motion.div>
      <motion.div className="box-base" style={{ x: '-50%', scale: baseScale }}>
        <div className="box-rim" />
        <div className="box-inner-shadow" />
        <div className="box-organizer organizer-left" />
        <div className="box-organizer organizer-center" />
        <div className="box-organizer organizer-right" />
      </motion.div>
      {items && <KitItems progress={progress} />}
    </motion.div>
  );
}

function KitItems({ progress }: { progress: MotionValue<number> }) {
  const opacity = useTransform(progress, [0.3, 0.45], [0, 1]);
  const y = useTransform(progress, [0.3, 0.6, 1], [56, -18, -64]);
  const out = useTransform(progress, [0.32, 0.65, 1], [0, 0.75, 1]);
  const bottleX = useTransform(out, (value) => value * -190 * spread());
  const stripX = useTransform(out, (value) => value * -78 * spread());
  const stripRotate = useTransform(out, (value) => value * -16);
  const cardX = useTransform(out, (value) => value * 132 * spread());
  const cardRotate = useTransform(out, (value) => value * 11);
  const chatX = useTransform(out, (value) => value * 216 * spread());
  const stethoX = useTransform(out, (value) => value * 46 * spread());

  return (
    <>
      <motion.div className="kit-item item-bottle" style={{ opacity, y, x: bottleX }}><div className="item-top" /></motion.div>
      <motion.div className="kit-item item-strip" style={{ opacity, y, x: stripX, rotate: stripRotate }} />
      <motion.div className="kit-item item-card" style={{ opacity, y, x: cardX, rotate: cardRotate }}><span /><span /><span /></motion.div>
      <motion.div className="kit-item item-chat" style={{ opacity, y, x: chatX }}><Bot size={22} /></motion.div>
      <motion.div className="kit-item item-stetho" style={{ opacity, y, x: stethoX }}><Stethoscope size={22} /></motion.div>
    </>
  );
}
