import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  MessageCircleQuestion,
  ShieldAlert,
  Sparkles,
  Square,
  TrendingDown,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import { fill, type Copy } from '../i18n';
import { inTen } from '../lib/causes';
import type { useSpeech } from '../lib/speech';
import type { Cause } from '../types';

type Props = {
  causes: Cause[];
  copy: Copy;
  /** In an emergency, getting help comes first, so the list starts closed. */
  emergency: boolean;
  /** A new answer is on its way, so these estimates may change. */
  updating: boolean;
  onAsk: (question: string) => void;
  speech: ReturnType<typeof useSpeech>;
  speechCode: string;
};

const SPEECH_ID = 'possible-causes';
const unfold = {
  initial: { height: 0, opacity: 0, filter: 'blur(8px)' },
  animate: { height: 'auto', opacity: 1, filter: 'blur(0px)' },
  exit: { height: 0, opacity: 0, filter: 'blur(8px)' },
  transition: { duration: 0.32, ease: 'easeOut' },
} as const;

const howLikely = (chance: number, copy: Copy) =>
  chance >= 50 ? copy.causesLikely : chance >= 25 ? copy.causesMaybe : copy.causesUnlikely;

/** The AI's own rough estimates, sent with its answer. One cause is open at a time. */
export function PossibleCauses({ causes, copy, emergency, updating, onAsk, speech, speechCode }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const hidden = emergency && !revealed;
  // '' means the person closed them all. A cause that has left the list falls back to the first.
  const open = picked === '' || causes.some(({ name }) => name === picked) ? picked : causes[0].name;
  const speaking = speech.speakingId === SPEECH_ID;
  const readAloud = () =>
    speech.speak(
      SPEECH_ID,
      [
        copy.causesNote,
        ...causes.map(
          ({ name, chance, why }) => `${name}: ${fill(copy.causesInTen, { n: String(inTen(chance)) })}. ${why ?? ''}`,
        ),
      ].join('\n\n'),
      speechCode,
    );

  return (
    <section aria-label={copy.causesTitle} className={`causes${updating ? ' updating' : ''}`}>
      <div className="causes-head">
        <Sparkles aria-hidden size={20} />
        <strong>{copy.causesTitle}</strong>
        {speech.supported && !hidden && (
          <button
            aria-label={`${speaking ? copy.stop : copy.listen}: ${copy.causesTitle}`}
            onClick={speaking ? speech.stop : readAloud}
            type="button"
          >
            {speaking ? <Square size={13} /> : <Volume2 size={16} />}
          </button>
        )}
      </div>
      <p className="causes-note">{copy.causesNote}</p>

      {hidden ? (
        <div className="causes-hold">
          <p>{copy.causesEmergency}</p>
          <button className="causes-ask" onClick={() => setRevealed(true)} type="button">
            {copy.causesShow}
          </button>
        </div>
      ) : (
        <>
          <ul>
            {causes.map((cause, index) => (
              <motion.li
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                className={cause.name === open ? 'cause open' : 'cause'}
                initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
                key={cause.name}
                layout="position"
                transition={{ duration: 0.4, delay: index * 0.07, ease: 'easeOut' }}
              >
                <CauseRow
                  cause={cause}
                  copy={copy}
                  onAsk={updating ? undefined : onAsk}
                  onToggle={() => setPicked(cause.name === open ? '' : cause.name)}
                  open={cause.name === open}
                />
              </motion.li>
            ))}
          </ul>
          <p className="causes-foot">{copy.causesUpdates}</p>
        </>
      )}
    </section>
  );
}

type RowProps = { cause: Cause; copy: Copy; open: boolean; onToggle: () => void; onAsk?: (question: string) => void };

function CauseRow({ cause, copy, open, onToggle, onAsk }: RowProps) {
  const { name, chance, was, why, check, serious } = cause;
  const changed = was !== undefined && was !== chance;
  return (
    <>
      <button aria-expanded={open} className="cause-top" onClick={onToggle} type="button">
        <span className="cause-name">
          <strong>{name}</strong>
          <small>{howLikely(chance, copy)}</small>
        </span>
        <motion.b
          animate={{ opacity: 1, filter: 'blur(0px)' }}
          initial={{ opacity: 0, filter: 'blur(6px)' }}
          key={chance}
          transition={{ duration: 0.45 }}
        >
          {chance}%
        </motion.b>
        <ChevronDown aria-hidden className="cause-arrow" size={16} />
      </button>
      {!open && (
        <div aria-hidden className="cause-bar">
          <motion.span
            animate={{ width: `${chance}%` }}
            initial={{ width: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
        </div>
      )}
      {(serious || changed) && (
        <div className="cause-tags">
          {serious && (
            <span className="cause-serious">
              <ShieldAlert aria-hidden size={14} /> {copy.causesSerious}
            </span>
          )}
          {changed && (
            <span>
              {chance > was ? <TrendingUp aria-hidden size={14} /> : <TrendingDown aria-hidden size={14} />}{' '}
              {fill(copy.causesWas, { n: String(was) })}
            </span>
          )}
        </div>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div {...unfold} className="cause-more">
            <TenPeople chance={chance} label={fill(copy.causesInTen, { n: String(inTen(chance)) })} />
            {why && (
              <p>
                <strong>{copy.causesWhy}</strong>
                {why}
              </p>
            )}
            {check && (
              <p>
                <strong>{copy.causesCheck}</strong>
                {check}
              </p>
            )}
            {onAsk && (
              <button className="causes-ask" onClick={() => onAsk(fill(copy.causesAskPrompt, { name }))} type="button">
                <MessageCircleQuestion aria-hidden size={16} /> {copy.causesAsk}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** "6 in 10" is easier to picture than "60%", and needs no reading. */
function TenPeople({ chance, label }: { chance: number; label: string }) {
  const filled = inTen(chance);
  return (
    <div className="ten-people">
      <div aria-hidden>
        {Array.from({ length: 10 }, (_, index) => (
          <motion.svg
            animate={{ opacity: 1, scale: 1 }}
            className={index < filled ? 'filled' : ''}
            initial={{ opacity: 0, scale: 0.4 }}
            key={index}
            transition={{ delay: 0.12 + index * 0.05, duration: 0.25 }}
            viewBox="0 0 12 24"
          >
            <circle cx="6" cy="4" r="3.2" />
            <path d="M6 8.6c-3 0-4.8 1.7-4.8 4.5v3.2c0 .8.6 1.3 1.3 1.3h.5l.5 4.7c.1.7.6 1.2 1.3 1.2h2.4c.7 0 1.2-.5 1.3-1.2l.5-4.7h.5c.7 0 1.3-.5 1.3-1.3v-3.2c0-2.8-1.8-4.5-4.8-4.5Z" />
          </motion.svg>
        ))}
      </div>
      <span>{label}</span>
    </div>
  );
}
