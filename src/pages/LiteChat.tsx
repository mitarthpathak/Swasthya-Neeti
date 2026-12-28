import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Cross,
  History,
  Languages,
  LoaderCircle,
  Megaphone,
  Mic,
  Phone,
  Plus,
  RotateCcw,
  SendHorizontal,
  Settings2,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { LANGUAGES } from '../../shared/languages.js';
import { AppFrame } from '../components/AppFrame';
import { Markdown } from '../components/Markdown';
import { Modal } from '../components/Modal';
import { WarningPanel } from '../components/WarningPanel';
import { EXPERT_PHONE, HELPLINES } from '../config';
import { useChat, type Message } from '../hooks/useChat';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { fill, languageCode, useCopy, type Copy } from '../i18n';
import { api } from '../lib/api';
import { inTen } from '../lib/causes';
import { formatDate, formatTime } from '../lib/dates';
import { useSpeech } from '../lib/speech';
import type { Settings } from '../lib/settings';
import type { HealthAlert, User } from '../types';

type ChatProps = { user: User | null; settings: Settings; conversationId: string; onSignIn: () => void };

/** The simple version for slow phones. The full chat is in Chat.tsx. */
export default function LiteChat({ user, settings, conversationId, onSignIn }: ChatProps) {
  const { language, setLanguage } = settings;
  const copy = useCopy(language);
  const chat = useChat({ user, language, onLanguage: setLanguage });
  const speech = useSpeech();
  const [draft, setDraft] = useState('');
  const [dismissed, setDismissed] = useState<unknown>(null);
  const [panel, setPanel] = useState<'history' | 'alerts' | 'settings' | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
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

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!draft.trim() || chat.isBusy) return;
    speech.stop();
    setDismissed(null);
    chat.send(draft);
    setDraft('');
  };

  const startNew = () => {
    speech.stop();
    chat.reset();
    setPanel(null);
    inputRef.current?.focus();
  };

  const history = (
    <SavedChats
      chat={chat}
      copy={copy}
      onOpen={(id) => {
        setPanel(null);
        setDismissed(null);
        void chat.open(id);
      }}
      onSignIn={onSignIn}
      signedIn={Boolean(user)}
    />
  );
  const showWarning = chat.warning !== null && chat.warning !== dismissed;
  const prompts = !chat.messages.length
    ? copy.quickPrompts
    : showWarning && chat.warning?.level === 'emergency'
      ? []
      : chat.suggestions;
  const voiceMessage = voice.error || (voice.note && copy[voice.note]);

  return (
    <AppFrame
      copy={copy}
      onSignIn={onSignIn}
      lite
      page="lite"
      tools={
        <label className="language-select">
          <Languages aria-hidden size={18} />
          <select aria-label={copy.language} onChange={(event) => setLanguage(event.target.value)} value={language}>
            {LANGUAGES.map(({ name, native }) => (
              <option key={name} value={name}>
                {native}
              </option>
            ))}
          </select>
        </label>
      }
      user={user}
    >
      <div className="chat">
        <aside className="chat-side">
          <button className="button button-plain" onClick={startNew} type="button">
            <Plus aria-hidden size={18} /> {copy.newChat}
          </button>
          <div className="chat-side-history">
            <h2>{copy.savedChats}</h2>
            {history}
          </div>
          <Helplines copy={copy} />
        </aside>

        <main className="chat-main">
          <div className="chat-bar">
            <button className="chip only-small" onClick={startNew} type="button">
              <Plus aria-hidden size={16} /> {copy.newChat}
            </button>
            <button
              aria-label={copy.savedChats}
              className="icon-button only-small"
              onClick={() => setPanel('history')}
              title={copy.savedChats}
              type="button"
            >
              <History size={20} />
            </button>
            <span className="chat-bar-gap" />
            <button
              aria-label={copy.alerts}
              className="icon-button"
              onClick={() => setPanel('alerts')}
              title={copy.alerts}
              type="button"
            >
              <Megaphone size={20} />
            </button>
            <button
              aria-label={copy.settings}
              className="icon-button"
              onClick={() => setPanel('settings')}
              title={copy.settings}
              type="button"
            >
              <Settings2 size={20} />
            </button>
          </div>

          {chat.messages.length > 0 && <h1 className="sr-only">Chat</h1>}
          <Messages chat={chat} copy={copy} language={language} name={user?.username} speech={speech} />

          <div className="chat-foot">
            {chat.warning && showWarning && (
              <WarningPanel copy={copy} onDismiss={() => setDismissed(chat.warning)} warning={chat.warning} />
            )}
            {prompts.length > 0 && !chat.isBusy && !draft && (
              <div className="prompts">
                {prompts.map((prompt) => (
                  <button
                    className="chip"
                    key={prompt}
                    onClick={() => {
                      setDismissed(null);
                      chat.send(prompt);
                    }}
                    type="button"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
            {voiceMessage && (
              <p className="voice-note" role="status">
                {voiceMessage}
              </p>
            )}
            <form className="composer" onSubmit={submit}>
              <button
                aria-label={voice.status === 'recording' ? copy.micStop : copy.micStart}
                className={`round-button mic mic-${voice.status}`}
                disabled={voice.status === 'transcribing'}
                onClick={voice.toggle}
                type="button"
              >
                {voice.status === 'recording' ? (
                  <Square size={18} />
                ) : voice.status === 'transcribing' ? (
                  <LoaderCircle className="spin" size={22} />
                ) : (
                  <Mic size={22} />
                )}
              </button>
              <textarea
                aria-label={copy.placeholder}
                enterKeyHint="send"
                maxLength={2000}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  // While composing Indian-script text, Enter picks a word; it must not send.
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event);
                }}
                placeholder={copy.placeholder}
                ref={inputRef}
                rows={1}
                value={draft}
              />
              <button
                aria-label={copy.send}
                className="round-button send"
                disabled={!draft.trim() || chat.isBusy}
                type="submit"
              >
                <SendHorizontal size={22} />
              </button>
            </form>
            <p className="chat-note">{copy.disclaimer}</p>
          </div>
        </main>
      </div>

      {panel === 'history' && (
        <Modal closeLabel={copy.close} onClose={() => setPanel(null)} side title={copy.savedChats}>
          {history}
          <Helplines copy={copy} />
        </Modal>
      )}
      {panel === 'alerts' && (
        <Modal closeLabel={copy.close} onClose={() => setPanel(null)} title={copy.alerts}>
          <Alerts copy={copy} />
        </Modal>
      )}
      {panel === 'settings' && (
        <Modal closeLabel={copy.close} onClose={() => setPanel(null)} title={copy.settings}>
          <div className="form">
            <div className="setting">
              <span>{copy.textSize}</span>
              <div className="segmented" role="group" aria-label={copy.textSize}>
                {[1, 1.15, 1.3].map((scale) => (
                  <button
                    aria-label={`${Math.round(scale * 100)}%`}
                    aria-pressed={settings.scale === scale}
                    key={scale}
                    onClick={() => settings.setScale(scale)}
                    style={{ fontSize: `${scale}em` }}
                    type="button"
                  >
                    A
                  </button>
                ))}
              </div>
            </div>
            <label className="setting">
              <span>{copy.darkMode}</span>
              <input
                checked={settings.dark}
                className="switch"
                onChange={(event) => settings.setDark(event.target.checked)}
                role="switch"
                type="checkbox"
              />
            </label>
            <label className="setting">
              <span>{copy.simpleMode}</span>
              <input
                checked
                className="switch"
                onChange={() => (window.location.hash = '#chat')}
                role="switch"
                type="checkbox"
              />
            </label>
          </div>
        </Modal>
      )}
    </AppFrame>
  );
}

type ChatState = ReturnType<typeof useChat>;

function Messages({
  chat,
  copy,
  language,
  name,
  speech,
}: {
  chat: ChatState;
  copy: Copy;
  language: string;
  name?: string;
  speech: ReturnType<typeof useSpeech>;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const followRef = useRef(true);
  const last = chat.messages.at(-1);

  // Follow the reply as it grows, unless the reader has scrolled up.
  useEffect(() => {
    followRef.current = true;
  }, [chat.messages.length]);
  useEffect(() => {
    const list = listRef.current;
    if (list && followRef.current) list.scrollTop = list.scrollHeight;
  }, [chat.messages.length, last?.content]);

  return (
    <div
      className="messages"
      onScroll={(event) => {
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
        followRef.current = scrollHeight - scrollTop - clientHeight < 80;
      }}
      ref={listRef}
    >
      <div aria-live="polite" className="messages-inner" role="log">
        {chat.messages.length === 0 && (
          <div className="welcome">
            <h1>{name ? fill(copy.greeting, { name }) : copy.greetingGuest}</h1>
            <p>{copy.intro}</p>
            <a className="welcome-aid" href="#first-aid">
              <Cross aria-hidden size={20} /> {copy.firstAid}
            </a>
          </div>
        )}
        {chat.messages.map((message) => (
          <Bubble
            copy={copy}
            key={message.id}
            message={message}
            onRetry={message === last ? chat.retry : undefined}
            speech={speech}
            speechCode={languageCode(language)}
          />
        ))}
        {chat.causes.length > 0 && !chat.isBusy && chat.warning?.level !== 'emergency' && (
          <section className="lite-causes">
            <h2>{copy.causesTitle}</h2>
            <p className="muted">{copy.causesNote}</p>
            <ul>
              {chat.causes.map(({ name, chance, why }) => (
                <li key={name}>
                  <strong>{name}</strong> <span>{fill(copy.causesInTen, { n: String(inTen(chance)) })}</span>
                  {why && <p>{why}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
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
  if (message.role === 'user')
    return (
      <article className="bubble bubble-user">
        <p>{message.content}</p>
      </article>
    );
  if (message.status === 'failed') {
    return (
      <article className="bubble bubble-failed">
        <Markdown>{message.content}</Markdown>
        {onRetry && (
          <button className="chip" onClick={onRetry} type="button">
            <RotateCcw aria-hidden size={16} /> {copy.retry}
          </button>
        )}
      </article>
    );
  }
  const speaking = speech.speakingId === message.id;
  return (
    <article aria-busy={message.status === 'streaming'} className="bubble">
      {message.content ? (
        <Markdown>{message.content}</Markdown>
      ) : (
        <p className="thinking">
          <i />
          <i />
          <i />
          <span>{copy.thinking}</span>
        </p>
      )}
      {message.status === 'done' && (
        <footer>
          {speech.supported && (
            <button
              className="chip"
              onClick={() => (speaking ? speech.stop() : speech.speak(message.id, message.content, speechCode))}
              type="button"
            >
              {speaking ? <Square aria-hidden size={14} /> : <Volume2 aria-hidden size={16} />}{' '}
              {speaking ? copy.stop : copy.listen}
            </button>
          )}
          <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
        </footer>
      )}
    </article>
  );
}

function SavedChats({
  chat,
  copy,
  signedIn,
  onOpen,
  onSignIn,
}: {
  chat: ChatState;
  copy: Copy;
  signedIn: boolean;
  onOpen: (id: string) => void;
  onSignIn: () => void;
}) {
  if (!signedIn)
    return (
      <button className="text-button" onClick={onSignIn} type="button">
        {copy.signInToSave}
      </button>
    );
  return (
    <>
      {chat.historyError && (
        <p className="form-error" role="alert">
          {chat.historyError}
        </p>
      )}
      {!chat.conversations.length && !chat.historyError && <p className="muted">{copy.noChats}</p>}
      <ul className="saved-chats">
        {chat.conversations.map(({ conversationId, preview, updatedAt }) => (
          <li key={conversationId}>
            <button onClick={() => onOpen(conversationId)} type="button">
              <span>{preview}</span>
              <small>{formatDate(updatedAt)}</small>
            </button>
            <button
              aria-label={`${copy.delete}: ${preview}`}
              className="icon-button"
              onClick={() => window.confirm(`${copy.delete}: ${preview}?`) && void chat.remove(conversationId)}
              type="button"
            >
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Helplines({ copy }: { copy: Copy }) {
  const lines = [
    [HELPLINES.emergency, copy.call112],
    [HELPLINES.ambulance, copy.call108],
    [HELPLINES.healthAdvice, copy.callAdvice],
    [HELPLINES.mentalHealth, copy.callMind],
    ...(EXPERT_PHONE ? [[EXPERT_PHONE, copy.callExpert]] : []),
  ];
  return (
    <section className="helplines">
      <h2>{copy.helplines}</h2>
      {lines.map(([number, label]) => (
        <a href={`tel:${number}`} key={number}>
          <Phone aria-hidden size={16} /> {label}
        </a>
      ))}
    </section>
  );
}

function Alerts({ copy }: { copy: Copy }) {
  const [alerts, setAlerts] = useState<HealthAlert[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api.healthAlerts().then(setAlerts, () => setFailed(true));
  }, []);
  if (failed) return <p className="muted">{copy.alertsError}</p>;
  if (!alerts)
    return (
      <p className="muted">
        <LoaderCircle aria-hidden className="spin" size={18} /> {copy.thinking}
      </p>
    );
  return (
    <ul className="alerts" lang="en">
      {alerts.map((alert) => (
        <li key={alert.url}>
          <small>
            {alert.source} · {formatDate(alert.date)}
            {alert.india && <b> · India</b>}
          </small>
          <a href={alert.url} rel="noreferrer" target="_blank">
            {alert.title}
          </a>
          {alert.summary && <p>{alert.summary}</p>}
        </li>
      ))}
    </ul>
  );
}
