import { useCallback, useEffect, useRef, useState } from 'react';
import { assessMessage, maxUrgency } from '../../shared/triage.js';
import { api, askQuestion } from '../lib/api';
import type { Cause, Conversation, Urgency, User } from '../types';

export type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  status: 'done' | 'streaming' | 'failed';
};

export type Warning = { level: 'urgent' | 'emergency'; guide: string | null };

const makeMessage = (role: Message['role'], content: string, status: Message['status'] = 'done'): Message => ({
  id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, // randomUUID is missing on plain http pages.
  role,
  content,
  createdAt: new Date().toISOString(),
  status,
});

/** The most serious warning for one question, from the on-device rules and the server together. */
export function warningFor(question: string, serverUrgency: Urgency = 'none'): Warning | null {
  const { level, matches } = assessMessage(question);
  const highest = maxUrgency(level, serverUrgency);
  if (highest !== 'urgent' && highest !== 'emergency') return null;
  return { level: highest, guide: matches[0]?.guide ?? null };
}

type Kept = {
  userId?: string;
  messages: Message[];
  conversationId: string | null;
  suggestions: string[];
  causes: Cause[];
  warning: Warning | null;
};

/** The open chat, in memory only, so looking at first aid and coming back does not lose it. */
let kept: Kept | null = null;

function takeKept(userId?: string): Kept {
  if (!kept || (kept.userId && kept.userId !== userId))
    return { messages: [], conversationId: null, suggestions: [], causes: [], warning: null };
  const messages = kept.messages.map((message) =>
    message.status === 'streaming'
      ? { ...message, status: 'failed' as const, content: 'The answer was cut off.' }
      : message,
  );
  return { ...kept, messages };
}

export function useChat({
  user,
  language,
  onLanguage,
}: {
  user: User | null;
  language: string;
  onLanguage: (language: string) => void;
}) {
  const userId = user?.id;
  const [initial] = useState(() => takeKept(userId));
  const [messages, setMessages] = useState(initial.messages);
  const [conversationId, setConversationId] = useState(initial.conversationId);
  const [suggestions, setSuggestions] = useState(initial.suggestions);
  const [causes, setCauses] = useState(initial.causes);
  const [warning, setWarning] = useState(initial.warning);
  const [isBusy, setIsBusy] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [historyError, setHistoryError] = useState('');
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    kept = { userId, messages, conversationId, suggestions, causes, warning };
  }, [userId, messages, conversationId, suggestions, causes, warning]);

  const refreshConversations = useCallback(async () => {
    if (!userId) return setConversations([]);
    try {
      setConversations(await api.conversations());
      setHistoryError('');
    } catch (error) {
      setHistoryError((error as Error).message);
    }
  }, [userId]);

  const reset = useCallback(() => {
    requestRef.current?.abort();
    requestRef.current = null;
    setMessages([]);
    setConversationId(null);
    setSuggestions([]);
    setCauses([]);
    setWarning(null);
    setIsBusy(false);
  }, []);

  // Someone else may use this phone next: never carry a chat from one account to another.
  // A guest who signs in keeps the chat they are in.
  const previousUser = useRef(userId);
  useEffect(() => {
    if (previousUser.current && previousUser.current !== userId) reset();
    previousUser.current = userId;
    void refreshConversations();
  }, [userId, reset, refreshConversations]);

  useEffect(() => () => requestRef.current?.abort(), []);

  const ask = async (question: string, earlier: Message[]) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const reply = makeMessage('assistant', '', 'streaming');
    const updateReply = (change: (message: Message) => Partial<Message>) =>
      setMessages((current) =>
        current.map((message) => (message.id === reply.id ? { ...message, ...change(message) } : message)),
      );

    setMessages([...earlier, makeMessage('user', question), reply]);
    setSuggestions([]);
    // Shown at once, before the server answers and even with no internet.
    setWarning((current) => warningFor(question) ?? (current?.level === 'emergency' ? current : null));
    setIsBusy(true);

    try {
      const result = await askQuestion(
        {
          message: question,
          language,
          conversationId,
          causes: causes.map(({ name, chance }) => ({ name, chance })),
          history: earlier
            .filter((message) => message.status === 'done')
            .map(({ role, content }) => ({ role, content })),
        },
        (piece) => updateReply((message) => ({ content: message.content + piece })),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      updateReply(() => ({ status: 'done' }));
      setConversationId(result.conversationId);
      setSuggestions(result.suggestions);
      setCauses(
        (result.causes ?? []).map((cause) => ({
          ...cause,
          was: causes.find(({ name }) => name === cause.name)?.chance,
        })),
      );
      setWarning((current) => warningFor(question, result.urgency) ?? current);
      if (result.saved) void refreshConversations();
    } catch (error) {
      if (controller.signal.aborted) return;
      updateReply(() => ({ status: 'failed', content: (error as Error).message }));
    }
    setIsBusy(false);
  };

  const send = (text: string) => {
    const question = text.trim();
    if (question && !isBusy)
      void ask(
        question,
        messages.filter((message) => message.status === 'done'),
      );
  };

  /** Ask the last question again after a failure. */
  const retry = () => {
    const index = messages.findLastIndex((message) => message.role === 'user');
    if (index >= 0 && !isBusy)
      void ask(
        messages[index].content,
        messages.slice(0, index).filter((message) => message.status === 'done'),
      );
  };

  const open = async (id: string) => {
    reset();
    const controller = new AbortController();
    requestRef.current = controller;
    setIsBusy(true);
    try {
      const saved = await api.conversation(id);
      if (controller.signal.aborted) return;
      setMessages(
        saved.map(({ id: messageId, role, content, createdAt }) => ({
          id: messageId,
          role,
          content,
          createdAt,
          status: 'done',
        })),
      );
      setConversationId(id);
      setCauses(saved.at(-1)?.causes ?? []);
      if (saved.length) onLanguage(saved.at(-1)!.language);
    } catch (error) {
      if (controller.signal.aborted) return;
      setMessages([makeMessage('assistant', (error as Error).message, 'failed')]);
    }
    setIsBusy(false);
  };

  const remove = async (id: string) => {
    try {
      await api.deleteConversation(id);
      setConversations((current) => current.filter((conversation) => conversation.conversationId !== id));
      if (id === conversationId) reset();
    } catch (error) {
      setHistoryError((error as Error).message);
    }
  };

  return {
    messages,
    suggestions,
    causes,
    warning,
    isBusy,
    conversations,
    historyError,
    send,
    retry,
    reset,
    open,
    remove,
  };
}
