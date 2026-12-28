import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  BellDot,
  ChevronDown,
  ChevronRight,
  Clock3,
  Expand,
  HeartPulse,
  Languages,
  LoaderCircle,
  LogIn,
  MessageSquarePlus,
  Mic,
  Moon,
  PencilLine,
  RotateCcw,
  SendHorizontal,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { LANGUAGES } from '../../shared/languages.js';
import { Brand, MainNav } from '../components/AppFrame';
import { BrandLogo } from '../components/BrandLogo';
import { Markdown } from '../components/Markdown';
import { PossibleCauses } from '../components/PossibleCauses';
import { WarningPanel } from '../components/WarningPanel';
import { EXPERT_PHONE } from '../config';
import { useChat, type Message } from '../hooks/useChat';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useOnline } from '../hooks/useOnline';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { fill, languageCode, useCopy, type Copy } from '../i18n';
import { api } from '../lib/api';
import { formatDate, formatTime } from '../lib/dates';
import type { Settings } from '../lib/settings';
import { useSpeech } from '../lib/speech';
import type { HealthAlert, User } from '../types';
import '../styles/chat.css';

type ChatProps = {
  user: User | null;
  settings: Settings;
  conversationId: string;
  onSignIn: () => void;
  onSignUp: () => void;
};

const SCALES = [0.9, 1, 1.15, 1.3];
const popIn = {
  initial: { opacity: 0, y: 10, filter: 'blur(8px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: 8, filter: 'blur(8px)' },
  transition: { duration: 0.22, ease: 'easeOut' },
} as const;

/** The full chat. LiteChat.tsx is the simple version for slow phones. */
export default function Chat({ user, settings, conversationId, onSignIn, onSignUp }: ChatProps) {
  const { language, setLanguage, dark, setDark } = settings;
  const copy = useCopy(language);
  const online = useOnline();
  const chat = useChat({ user, language, onLanguage: setLanguage });
  const speech = useSpeech();
  const [draft, setDraft] = useState('');
  const [dismissed, setDismissed] = useState<unknown>(null);
  const [panel, setPanel] = useState<'history' | 'expanded' | 'updates' | 'display' | null>(null);
  const [languageOpen, setLanguageOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const languageRef = useRef<HTMLDivElement>(null);
  const close = () => setPanel(null);
  const voice = useVoiceRecorder({
    language,
    onText: (text) => {
      setDraft((current) => (current.trim() ? `${current.trim()} ${text}` : text));
      inputRef.current?.focus();
    },
  });

  // Opened from "My health" with a saved chat in the address.
  const openRef = useRef(chat.open);
  openRef.current = chat.open;
  useEffect(() => {
    if (conversationId && user) void openRef.current(conversationId);
  }, [conversationId, user?.id]);

  useEffect(() => {
    if (!panel && !languageOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setPanel(null);
      setLanguageOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, languageOpen]);

  const ask = (text: string) => {
    if (!text.trim() || chat.isBusy) return;
    speech.stop();
    setDismissed(null);
    chat.send(text);
    setDraft('');
  };
  const startNew = () => {
    speech.stop();
    chat.reset();
    setDraft('');
    close();
  };
  const fillDraft = (text: string) => {
    setDraft(text);
    close();
    inputRef.current?.focus();
  };
  const step = (by: number) => {
    const at = SCALES.findIndex((scale) => scale >= settings.scale);
    settings.setScale(SCALES[Math.min(SCALES.length - 1, Math.max(0, (at < 0 ? SCALES.length - 1 : at) + by))]);
  };

  const started = chat.messages.length > 0;
  const showWarning = chat.warning !== null && chat.warning !== dismissed;
  const prompts = !started
    ? copy.quickPrompts
    : showWarning && chat.warning?.level === 'emergency'
      ? []
      : chat.suggestions;
  const status = online ? copy.online : copy.offline;
  const languageName = LANGUAGES.find(({ name }) => name === language)?.native ?? language;
  const latest = chat.messages.at(-1);
  // Beside the chat when there is room, otherwise under the answer it belongs to.
  const hasSideColumn = useMediaQuery('(min-width: 1081px)');
  const causes = chat.causes.length > 0 && (
    <PossibleCauses
      causes={chat.causes}
      copy={copy}
      emergency={chat.warning?.level === 'emergency'}
      onAsk={ask}
      speech={speech}
      speechCode={languageCode(language)}
      updating={chat.isBusy}
    />
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className={`chatpage-shell${dark ? ' accessibility-dark' : ''}`}>
        <div className="chatpage-bg-glow glow-left" />
        <div className="chatpage-bg-glow glow-right" />

        {/* The same header as every other page, drawn in the style of the chat. */}
        <motion.header
          animate={{ opacity: 1 }}
          className="chatpage-topbar"
          initial={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        >
          <Brand />
          <MainNav className="chatpage-nav" copy={copy} page="chat" />

          <div className="chatpage-top-actions">
            <button
              className="chatpage-update-bell chatpage-updates-button"
              onClick={() => setPanel('updates')}
              type="button"
            >
              <BellDot aria-hidden size={18} />
              <span>{copy.updates}</span>
            </button>

            <div className="chatpage-accessibility-wrap">
              <button
                aria-expanded={panel === 'display'}
                className="chatpage-update-bell"
                onClick={() => setPanel(panel === 'display' ? null : 'display')}
                type="button"
              >
                <Settings2 aria-hidden size={18} />
                <span>{copy.settings}</span>
              </button>
              <AnimatePresence>
                {panel === 'display' && (
                  <motion.div
                    {...popIn}
                    aria-label={copy.settings}
                    className="chatpage-accessibility-popover"
                    role="dialog"
                  >
                    <div className="accessibility-popover-head">
                      <strong>{copy.settings}</strong>
                      <button aria-label={copy.close} autoFocus onClick={close} type="button">
                        <X size={15} />
                      </button>
                    </div>
                    <div className="accessibility-option-row">
                      <strong>{copy.darkMode}</strong>
                      <button
                        aria-label={copy.darkMode}
                        aria-pressed={dark}
                        className="accessibility-mini-button"
                        onClick={() => setDark(!dark)}
                        type="button"
                      >
                        {dark ? <Sun size={16} /> : <Moon size={16} />}
                      </button>
                    </div>
                    <div className="accessibility-option-row">
                      <div className="accessibility-option-copy">
                        <strong>{copy.textSize}</strong>
                        <span>{Math.round(settings.scale * 100)}%</span>
                      </div>
                      <div className="accessibility-stepper">
                        <button
                          aria-label={`${copy.textSize} -`}
                          className="accessibility-mini-button"
                          disabled={settings.scale <= SCALES[0]}
                          onClick={() => step(-1)}
                          type="button"
                        >
                          <Type size={15} />
                          <small>-</small>
                        </button>
                        <button
                          aria-label={`${copy.textSize} +`}
                          className="accessibility-mini-button"
                          disabled={settings.scale >= SCALES.at(-1)!}
                          onClick={() => step(1)}
                          type="button"
                        >
                          <Type size={15} />
                          <small>+</small>
                        </button>
                      </div>
                    </div>
                    <button
                      className="accessibility-translate-button"
                      onClick={() => {
                        close();
                        setLanguageOpen(true);
                        languageRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
                      }}
                      type="button"
                    >
                      <Languages aria-hidden size={16} /> {copy.language}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {user ? (
              <a
                aria-label={`${copy.dashboard}: ${user.username}`}
                className="chatpage-user-card"
                href="#dashboard/account"
              >
                <span className="chatpage-avatar secondary">
                  {user.username.trim().slice(0, 1).toUpperCase() || <HeartPulse size={18} />}
                </span>
                <strong>{user.username}</strong>
              </a>
            ) : (
              <>
                <button className="chatpage-notify" onClick={onSignUp} type="button">
                  {copy.signUp}
                </button>
                <button className="chatpage-logout" onClick={onSignIn} type="button">
                  <LogIn aria-hidden size={16} /> <span>{copy.signIn}</span>
                </button>
              </>
            )}
          </div>
        </motion.header>

        <AnimatePresence>
          {panel === 'updates' && (
            <motion.div
              animate={{ opacity: 1 }}
              className="chatpage-updates-shell"
              exit={{ opacity: 0 }}
              initial={{ opacity: 0 }}
              key="updates"
            >
              <div className="chatpage-updates-backdrop" onClick={close} />
              <motion.div
                animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                aria-label={copy.updates}
                aria-modal
                className="chatpage-updates-popover"
                exit={{ opacity: 0, y: 24, scale: 0.96, filter: 'blur(10px)' }}
                initial={{ opacity: 0, y: 24, scale: 0.96, filter: 'blur(10px)' }}
                role="dialog"
                transition={{ duration: 0.24, ease: 'easeOut' }}
              >
                <div className="updates-popover-head">
                  <div>
                    <p>{copy.updates}</p>
                    <strong>{copy.alerts}</strong>
                  </div>
                  <button aria-label={copy.close} autoFocus onClick={close} type="button">
                    <X size={16} />
                  </button>
                </div>
                <Updates copy={copy} />
              </motion.div>
            </motion.div>
          )}

          {(panel === 'history' || panel === 'expanded') && (
            <motion.div
              animate={{ opacity: 1 }}
              className="chatpage-sidebar-backdrop"
              exit={{ opacity: 0 }}
              initial={{ opacity: 0 }}
              key="backdrop"
              onClick={close}
            />
          )}
          {(panel === 'history' || panel === 'expanded') && (
            <motion.div
              animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
              aria-label={copy.savedChats}
              aria-modal
              className={`chatpage-overlay-sidebar${panel === 'expanded' ? ' expanded' : ''}`}
              exit={{ opacity: 0, x: 22, filter: 'blur(12px)' }}
              initial={{ opacity: 0, x: 34, filter: 'blur(12px)' }}
              key="sidebar"
              role="dialog"
              transition={{ duration: 0.24, ease: 'easeOut' }}
            >
              <div className="overlay-sidebar-head">
                <strong>{copy.savedChats}</strong>
                <button aria-label={copy.close} autoFocus onClick={close} type="button">
                  <X size={18} />
                </button>
              </div>
              <div className={`overlay-sidebar-body${panel === 'expanded' ? ' expanded' : ''}`}>
                <div className="overlay-sidebar-primary">
                  <button className="overlay-sidebar-action" onClick={startNew} type="button">
                    <MessageSquarePlus aria-hidden size={18} /> {copy.newChat}
                  </button>
                  <div
                    className={`overlay-sidebar-section recent-chats-section${panel === 'expanded' ? ' expanded' : ''}`}
                  >
                    {chat.historyError && (
                      <p className="updates-popover-state error" role="alert">
                        {chat.historyError}
                      </p>
                    )}
                    {chat.conversations.map(({ conversationId: id, preview }) => (
                      <div className="recent-chat-item" key={id}>
                        <button
                          className="recent-chat-open"
                          onClick={() => {
                            close();
                            setDismissed(null);
                            void chat.open(id);
                          }}
                          type="button"
                        >
                          {preview}
                        </button>
                        <button
                          aria-label={`${copy.delete}: ${preview}`}
                          className="recent-chat-delete"
                          onClick={() => window.confirm(`${copy.delete}: ${preview}?`) && void chat.remove(id)}
                          type="button"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                    {!user && (
                      <button onClick={onSignIn} type="button">
                        {copy.signInToSave}
                      </button>
                    )}
                    {user && !chat.conversations.length && !chat.historyError && (
                      <p className="updates-popover-state">{copy.noChats}</p>
                    )}
                  </div>
                </div>
                <div className="overlay-sidebar-secondary">
                  <div className="overlay-sidebar-section">
                    <span>{copy.quickTools}</span>
                    <button onClick={() => fillDraft(copy.dangerSignsPrompt)} type="button">
                      {copy.dangerSigns}
                    </button>
                    <button onClick={() => fillDraft(copy.careSummaryPrompt)} type="button">
                      {copy.careSummary}
                    </button>
                    <button onClick={() => setPanel('updates')} type="button">
                      {copy.updates}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="chatpage-sidebar-dock">
          <button
            aria-label={copy.newChat}
            className="chatpage-dock-button"
            onClick={startNew}
            title={copy.newChat}
            type="button"
          >
            <MessageSquarePlus size={18} />
          </button>
          <button
            aria-label={copy.savedChats}
            className="chatpage-dock-button dock-history"
            onClick={() => setPanel('history')}
            title={copy.savedChats}
            type="button"
          >
            <Clock3 size={18} />
          </button>
          <button
            aria-label={copy.quickTools}
            className="chatpage-dock-button primary"
            onClick={() => setPanel('expanded')}
            title={copy.quickTools}
            type="button"
          >
            <Expand size={18} />
          </button>
        </div>

        <main className="chatpage-layout">
          <h1 className="sr-only">Swasthya-Neeti Chat</h1>
          <motion.section
            animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            className="chatpage-main-panel"
            initial={{ opacity: 0, x: -24, filter: 'blur(10px)' }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
          >
            <div className="chatpage-panel-head">
              <div className="chatpage-panel-profile">
                <BrandLogo className="chatpage-avatar primary bubble-avatar" />
                <div>
                  <strong>Swasthya-Neeti</strong>
                  <span role="status">{status}</span>
                </div>
              </div>
              <div className="chatpage-panel-icons">
                <button
                  aria-label={copy.dangerSigns}
                  onClick={() => fillDraft(copy.dangerSignsPrompt)}
                  title={copy.dangerSigns}
                  type="button"
                >
                  <Sparkles size={16} />
                </button>
                <button aria-label={copy.newChat} onClick={startNew} title={copy.newChat} type="button">
                  <PencilLine size={16} />
                </button>
              </div>
            </div>

            <Conversation latest={latest}>
              <motion.div
                animate={{ opacity: 1, y: 0 }}
                className="chat-bubble bot intro"
                initial={{ opacity: 0, y: 16 }}
                transition={{ delay: 0.1, duration: 0.45 }}
              >
                <BrandLogo className="chatpage-avatar primary bubble-avatar" />
                <div className="chat-bubble-content">
                  <strong>
                    {user ? fill(copy.greeting, { name: user.username }).replace(',', '') : copy.greetingGuest}!
                  </strong>
                  <p>{copy.intro}</p>
                  <div className="chat-disclaimer-notice">
                    <ShieldCheck aria-hidden size={14} />
                    <span>{copy.disclaimer}</span>
                  </div>
                  {!started && <span>now</span>}
                </div>
              </motion.div>

              {!started && (
                <div className="chatpage-prompt-list">
                  {prompts.map((prompt, index) => (
                    <motion.button
                      animate={{ opacity: 1, x: 0 }}
                      className="chatpage-prompt-chip"
                      initial={{ opacity: 0, x: -18 }}
                      key={prompt}
                      onClick={() => ask(prompt)}
                      transition={{ delay: 0.18 + index * 0.08, duration: 0.35 }}
                      type="button"
                    >
                      <ChevronRight aria-hidden size={14} /> {prompt}
                    </motion.button>
                  ))}
                </div>
              )}

              {chat.messages.map((message) => (
                <Bubble
                  copy={copy}
                  key={message.id}
                  message={message}
                  onRetry={message === latest ? chat.retry : undefined}
                  speech={speech}
                  speechCode={languageCode(language)}
                />
              ))}
              {!hasSideColumn && !chat.isBusy && causes && <div className="causes-inline">{causes}</div>}
            </Conversation>

            <div className="chatpage-input-wrap">
              {!online && (
                <p className="chatpage-offline" role="status">
                  {copy.offline}
                </p>
              )}
              {chat.warning && showWarning && (
                <WarningPanel copy={copy} onDismiss={() => setDismissed(chat.warning)} warning={chat.warning} />
              )}
              {started && prompts.length > 0 && !chat.isBusy && !draft && (
                <div className="chatpage-prompt-list chatpage-prompt-list-inline">
                  {prompts.map((prompt) => (
                    <motion.button
                      animate={{ opacity: 1, y: 0 }}
                      className="chatpage-prompt-chip"
                      initial={{ opacity: 0, y: 10 }}
                      key={prompt}
                      onClick={() => ask(prompt)}
                      transition={{ duration: 0.24, ease: 'easeOut' }}
                      type="button"
                    >
                      <ChevronRight aria-hidden size={14} /> {prompt}
                    </motion.button>
                  ))}
                </div>
              )}
              <form
                className="chatpage-input-bar"
                onSubmit={(event) => {
                  event.preventDefault();
                  ask(draft);
                }}
              >
                <button
                  aria-label={voice.status === 'recording' ? copy.micStop : copy.micStart}
                  className={`chatpage-mic-button ${voice.status}`}
                  disabled={voice.status === 'transcribing'}
                  onClick={voice.toggle}
                  type="button"
                >
                  {voice.status === 'transcribing' ? <LoaderCircle className="spin" size={22} /> : <Mic size={22} />}
                </button>
                <input
                  aria-label={copy.placeholder}
                  autoComplete="off"
                  className="chatpage-real-input"
                  enterKeyHint="send"
                  maxLength={2000}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={copy.placeholder}
                  ref={inputRef}
                  type="text"
                  value={draft}
                />
                <motion.button
                  aria-label={copy.send}
                  className="chatpage-send-button"
                  type="submit"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                >
                  <SendHorizontal size={22} />
                </motion.button>
              </form>
              <AnimatePresence>
                {(voice.error || voice.note) && (
                  <motion.p
                    {...popIn}
                    className={`voice-comment-note${voice.error ? ' voice-error-note' : ''}`}
                    role="status"
                  >
                    {voice.error || (voice.note && copy[voice.note])}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </motion.section>

          <motion.aside
            animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            className="chatpage-side-column"
            initial={{ opacity: 0, x: 24, filter: 'blur(10px)' }}
            transition={{ duration: 0.7, delay: 0.08, ease: 'easeOut' }}
          >
            {hasSideColumn && causes ? (
              <motion.div {...popIn} className="chatpage-side-card causes-card" key="causes">
                {causes}
              </motion.div>
            ) : (
              <motion.div
                animate={{ y: [0, -6, 0] }}
                className="chatpage-side-card tip-card"
                key="tip"
                transition={{ repeat: Infinity, duration: 4.8, ease: 'easeInOut' }}
              >
                <HealthTip copy={copy} />
              </motion.div>
            )}

            <div className={`chatpage-side-card language-card${languageOpen ? ' open' : ''}`} ref={languageRef}>
              <div className="language-head">
                <strong>{copy.language}</strong>
                <PencilLine aria-hidden size={18} />
              </div>
              <div className="language-selector">
                <button
                  aria-expanded={languageOpen}
                  aria-label={`${copy.language}: ${languageName}`}
                  className="language-pill"
                  onClick={() => setLanguageOpen(!languageOpen)}
                  type="button"
                >
                  {languageName} <ChevronDown aria-hidden size={16} />
                </button>
                <AnimatePresence>
                  {languageOpen && (
                    <motion.div
                      {...popIn}
                      className="language-menu"
                      ref={(menu: HTMLDivElement | null) => menu?.scrollIntoView?.({ block: 'nearest' })}
                    >
                      {LANGUAGES.map(({ name, native, code }) => (
                        <button
                          aria-pressed={language === name}
                          className={language === name ? 'active' : ''}
                          key={name}
                          lang={code}
                          onClick={() => {
                            setLanguage(name);
                            setLanguageOpen(false);
                          }}
                          type="button"
                        >
                          {native}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="chatpage-side-card contact-card">
              {EXPERT_PHONE && (
                <a className="contact-expert-button" href={`tel:${EXPERT_PHONE}`}>
                  {copy.callExpert}
                </a>
              )}
              <div className="contact-marquee">
                <div className="contact-marquee-track">
                  {copy.contactTips.map((tip) => (
                    <span key={tip}>{tip}</span>
                  ))}
                  {copy.contactTips.map((tip) => (
                    <span aria-hidden key={`${tip}-again`}>
                      {tip}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </motion.aside>
        </main>

        <footer className="low-resource-note">
          <span>Visit this for </span>
          <a href="#low-resources">low-resource settings</a>
          <span>.</span>
        </footer>
      </div>
    </MotionConfig>
  );
}

/** Follows the reply as it grows, unless the reader has scrolled up. */
function Conversation({ latest, children }: { latest?: Message; children: ReactNode }) {
  const listRef = useRef<HTMLDivElement>(null);
  const followRef = useRef(true);
  useEffect(() => {
    followRef.current = true;
  }, [latest?.id]);
  useEffect(() => {
    const list = listRef.current;
    if (!list || !latest || !followRef.current) return;
    // Stop at the answer, with only the top of the possible causes showing below it.
    const below = list.querySelector<HTMLElement>('.causes-inline')?.offsetHeight ?? 0;
    list.scrollTop = list.scrollHeight - list.clientHeight - Math.max(0, below - 72);
  }, [latest?.id, latest?.content, latest?.status]);

  return (
    <div
      aria-live="polite"
      className="chatpage-conversation"
      onScroll={(event) => {
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
        followRef.current = scrollHeight - scrollTop - clientHeight < 80;
      }}
      ref={listRef}
      role="log"
    >
      {children}
    </div>
  );
}

type BubbleProps = {
  message: Message;
  copy: Copy;
  onRetry?: () => void;
  speech: ReturnType<typeof useSpeech>;
  speechCode: string;
};

function Bubble({ message, copy, onRetry, speech, speechCode }: BubbleProps) {
  if (message.role === 'user') {
    return (
      <motion.div
        animate={{ opacity: 1, y: 0, x: 0 }}
        className="chat-bubble user"
        initial={{ opacity: 0, y: 14, x: 12 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
      >
        <div className="chat-bubble-content">
          <strong>{message.content}</strong>
          <span>{formatTime(message.createdAt)}</span>
        </div>
      </motion.div>
    );
  }
  const waiting = message.status === 'streaming' && !message.content;
  const speaking = speech.speakingId === message.id;
  return (
    <motion.div
      animate={{ opacity: 1, y: 0, x: 0 }}
      aria-busy={message.status === 'streaming'}
      className="chat-bubble bot"
      initial={{ opacity: 0, y: 14, x: -8 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
    >
      <BrandLogo className="chatpage-avatar primary bubble-avatar" />
      {waiting ? (
        <div className="chat-bubble-content typing-bubble">
          <div aria-label={copy.thinking} className="typing-dots" role="img">
            <span />
            <span />
            <span />
          </div>
        </div>
      ) : (
        <div className="chat-bubble-content">
          <strong>Swasthya-Neeti</strong>
          <div className="markdown-renderer">
            <Markdown>{message.content}</Markdown>
          </div>
          {message.status === 'failed' && onRetry && (
            <button className="bubble-tool" onClick={onRetry} type="button">
              <RotateCcw aria-hidden size={14} /> {copy.retry}
            </button>
          )}
          {message.status === 'done' && (
            <span>
              {speech.supported && (
                <button
                  className="bubble-tool"
                  onClick={() => (speaking ? speech.stop() : speech.speak(message.id, message.content, speechCode))}
                  type="button"
                >
                  {speaking ? <Square aria-hidden size={13} /> : <Volume2 aria-hidden size={15} />}{' '}
                  {speaking ? copy.stop : copy.listen}
                </button>
              )}
              {formatTime(message.createdAt)}
            </span>
          )}
        </div>
      )}
    </motion.div>
  );
}

function HealthTip({ copy }: { copy: Copy }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((current) => (current + 1) % copy.healthTips.length), 5000);
    return () => clearInterval(timer);
  }, [copy.healthTips.length]);
  return (
    <>
      <div className="tip-head">
        <Sparkles aria-hidden size={20} />
        <strong>{copy.healthTip}</strong>
      </div>
      <AnimatePresence mode="wait">
        <motion.p
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
          exit={{ opacity: 0, filter: 'blur(10px)', y: -8 }}
          initial={{ opacity: 0, filter: 'blur(10px)', y: 10 }}
          key={index}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          {copy.healthTips[index]}
        </motion.p>
      </AnimatePresence>
    </>
  );
}

function Updates({ copy }: { copy: Copy }) {
  const [alerts, setAlerts] = useState<HealthAlert[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api.healthAlerts().then(setAlerts, () => setFailed(true));
  }, []);
  if (failed) return <div className="updates-popover-state error">{copy.alertsError}</div>;
  if (!alerts)
    return (
      <div className="updates-popover-state">
        <LoaderCircle aria-label={copy.thinking} className="spin" size={18} />
      </div>
    );
  return (
    <div className="updates-popover-body updates-section" lang="en">
      {alerts.map(({ title, url, source, date, india, summary }) => (
        <a href={url} key={url} rel="noreferrer" target="_blank">
          <strong>{title}</strong>
          <small>
            {source} - {formatDate(date)}
            {india && ' - India'}
          </small>
          {summary && <p>{summary}</p>}
        </a>
      ))}
    </div>
  );
}
