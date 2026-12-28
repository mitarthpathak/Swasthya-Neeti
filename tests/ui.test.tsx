// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { Markdown } from '../src/components/Markdown';

type Reply = { status?: number; body: unknown } | string;
let routes: Record<string, Reply | (() => Reply | Promise<Reply>)>;
const calls: { url: string; init?: RequestInit }[] = [];
const asha = { id: 'u1', username: 'Asha', email: 'asha@example.com', age: '34', gender: 'Female', phone: '' };
const answer = (text: string, urgency = 'routine', causes: unknown[] = []) =>
  `${JSON.stringify({ text })}\n${JSON.stringify({ done: { conversationId: 'c1', urgency, suggestions: ['Since yesterday'], causes, saved: false } })}\n`;

beforeEach(() => {
  localStorage.clear();
  calls.length = 0;
  routes = { 'GET /api/auth/me': { body: { user: null } } };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const route = routes[`${init?.method ?? 'GET'} ${url}`];
    if (!route) throw new TypeError('Failed to fetch');
    const reply = typeof route === 'function' ? await route() : route;
    return typeof reply === 'string' ? new Response(reply) : Response.json(reply.body, { status: reply.status ?? 200 });
  });
  vi.stubGlobal('scrollTo', () => {});
  // jsdom has no modal dialogs yet.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(async () => {
  // The open chat outlives the page on purpose; start each test without one.
  const [newChat] = screen.queryAllByRole('button', { name: /^(New chat|नई बातचीत)$/ });
  if (newChat) await userEvent.click(newChat);
  cleanup();
  vi.unstubAllGlobals();
});

const open = (hash: string) => {
  window.location.hash = hash;
  return render(<App />);
};
const box = () => screen.findByPlaceholderText('Type your health question here...');

describe('chat', () => {
  it('answers a guest without asking them to sign in', async () => {
    routes['POST /api/chat'] = answer('Rest and **drink water**.');
    open('#chat');
    await userEvent.type(await box(), 'I have a mild cold{Enter}');
    expect(await screen.findByText('drink water')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Since yesterday' })).toBeTruthy();
    expect(screen.queryByText('This may be an emergency')).toBeNull();
  });

  it('shows the emergency numbers with no internet at all', async () => {
    open('#chat');
    await userEvent.type(await box(), 'my father has severe chest pain{Enter}');
    expect(await screen.findByText('This may be an emergency')).toBeTruthy();
    expect(document.querySelector('.warning a[href="tel:112"]')).toBeTruthy();
    expect(document.querySelector('.warning a[href="tel:108"]')).toBeTruthy();
    expect(document.querySelector('.warning a[href="#first-aid/heart-attack"]')).toBeTruthy();
    expect(await screen.findByText(/No internet connection/)).toBeTruthy();
  });

  it('points to the mental health line, gently', async () => {
    open('#chat');
    await userEvent.type(await box(), 'I want to kill myself{Enter}');
    expect(await screen.findByText('You are not alone')).toBeTruthy();
    expect(document.querySelector('.warning a[href="tel:14416"]')).toBeTruthy();
  });

  it('warns when only the server noticed the danger', async () => {
    routes['POST /api/chat'] = answer('Go to a clinic today.', 'urgent');
    open('#chat');
    await userEvent.type(await box(), 'something odd is happening{Enter}');
    expect(await screen.findByText('See a doctor today')).toBeTruthy();
  });

  it('asks again after a failure without repeating the question', async () => {
    let attempts = 0;
    routes['POST /api/chat'] = () =>
      (attempts += 1) === 1 ? { status: 503, body: { error: 'The assistant is busy.' } } : answer('Here you go.');
    open('#chat');
    await userEvent.type(await box(), 'mild cold{Enter}');
    expect(await screen.findByText('The assistant is busy.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Here you go.')).toBeTruthy();
    expect(document.querySelectorAll('.chat-bubble.user')).toHaveLength(1);
  });

  it('explains possible causes one at a time, and shows how an estimate moved', async () => {
    const cold = {
      name: 'Common cold',
      chance: 55,
      why: 'You have a runny nose.',
      check: 'If breathing is hard.',
      serious: false,
    };
    const dengue = { name: 'Dengue', chance: 10, why: 'You have fever.', check: 'If you see a rash.', serious: true };
    routes['POST /api/chat'] = answer('Rest well.', 'routine', [cold, dengue]);
    open('#chat');
    await box();
    expect(screen.getByText('Health Tip')).toBeTruthy();
    expect(screen.queryByText('Possible Causes')).toBeNull();
    await userEvent.type(await box(), 'cold and cough{Enter}');
    expect(await screen.findByText('Possible Causes')).toBeTruthy();
    expect(screen.getByText(/Not a diagnosis/)).toBeTruthy();
    expect(screen.getByText('about 6 in 10')).toBeTruthy();
    expect(screen.getByText('You have a runny nose.')).toBeTruthy();
    expect(screen.getByText('Get this checked')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: /Dengue/ }));
    expect(screen.getByText('If you see a rash.')).toBeTruthy();
    routes['POST /api/chat'] = answer('Get a blood test.', 'routine', [{ ...dengue, chance: 40 }]);
    await userEvent.click(screen.getAllByRole('button', { name: 'Ask about this' }).at(-1)!);
    expect(await screen.findByText('10% before')).toBeTruthy();
    expect(screen.getByText(/Tell me more about Dengue/)).toBeTruthy();
  });

  it('puts getting help before causes in an emergency', async () => {
    routes['POST /api/chat'] = answer('Call 112 now.', 'emergency', [{ name: 'Heart problem', chance: 60 }]);
    open('#chat');
    await userEvent.type(await box(), 'chest pain{Enter}');
    expect(await screen.findByText(/Get help first/)).toBeTruthy();
    expect(screen.queryByText('60%')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Show possible causes' }));
    expect(screen.getByText('60%')).toBeTruthy();
  });

  it('switches the whole screen to Hindi and remembers it', async () => {
    open('#chat');
    await userEvent.click(await screen.findByRole('button', { name: 'Chat Language: English' }));
    await userEvent.click(await screen.findByRole('button', { name: 'हिन्दी' }));
    expect(await screen.findByPlaceholderText('अपना सवाल लिखें…')).toBeTruthy();
    expect(document.documentElement.lang).toBe('hi');
    cleanup();
    open('#chat');
    expect(await screen.findByPlaceholderText('अपना सवाल लिखें…')).toBeTruthy();
  });

  it('clears the chat when a different person uses the phone', async () => {
    routes['GET /api/auth/me'] = { body: { user: asha } };
    routes['GET /api/chat/conversations'] = { body: { conversations: [] } };
    routes['POST /api/chat'] = answer('Private answer.');
    open('#chat');
    await screen.findAllByText('Namaste Asha!');
    await userEvent.type(await box(), 'private question{Enter}');
    await screen.findByText('Private answer.');
    window.dispatchEvent(new Event('sn:signed-out'));
    await waitFor(() => expect(screen.queryByText('Private answer.')).toBeNull());
  });
});

describe('first aid', () => {
  it('keeps the chat while someone reads the first aid steps', async () => {
    routes['POST /api/chat'] = answer('Stay still.');
    open('#chat');
    await userEvent.type(await box(), 'mild cold{Enter}');
    await screen.findByText('Stay still.');
    window.location.hash = '#first-aid/burns';
    await screen.findByRole('heading', { name: 'Burns' });
    window.location.hash = '#chat';
    expect(await screen.findByText('Stay still.')).toBeTruthy();
  });
  it('opens a topic and switches to Hindi', async () => {
    open('#first-aid/snakebite');
    expect(await screen.findByRole('heading', { name: 'Snake or scorpion bite' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'हिन्दी में पढ़ें' }));
    expect(screen.getByRole('heading', { name: 'साँप या बिच्छू का काटना' })).toBeTruthy();
  });
  it('stays in Hindi and in the simple version after leaving the simple chat', async () => {
    open('#low-resources');
    await screen.findByPlaceholderText('अपना सवाल लिखें…');
    window.location.hash = '#first-aid/burns';
    expect(await screen.findByRole('heading', { name: 'जलना' })).toBeTruthy();
    expect(document.documentElement.dataset.lite).toBe('true');
    expect(document.querySelector('.frame-nav a[href="#low-resources"]')).toBeTruthy();
  });
  it('shows the list for an unknown topic', async () => {
    open('#first-aid/constructor');
    expect(await screen.findByRole('heading', { name: 'First aid' })).toBeTruthy();
  });
});

describe('my health', () => {
  it('invites a guest, signs them in, and shows their records', async () => {
    routes['POST /api/auth/signin'] = { body: { user: asha } };
    routes['GET /api/reminders'] = {
      body: {
        reminders: [
          {
            _id: 'r',
            label: 'BP tablet',
            time: '08:00',
            repeat: 'daily',
            startDate: '2026-01-01',
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      },
    };
    routes['GET /api/vitals'] = {
      body: {
        vitals: [{ _id: 'v', type: 'bloodPressure', value: 150, value2: 95, recordedAt: '2026-01-02T00:00:00Z' }],
      },
    };
    routes['GET /api/account/stats'] = { body: { stats: { conversations: 0, reports: 0, vitals: 1, days: [] } } };
    routes['GET /api/chat/conversations'] = { body: { conversations: [] } };
    open('#dashboard');
    await screen.findByRole('heading', { name: 'My health' });
    await userEvent.click(screen.getAllByRole('button', { name: 'Sign in' })[0]);
    await userEvent.type(screen.getByLabelText('Username or email'), 'asha');
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse');
    await userEvent.click(document.querySelector('dialog button[type=submit]')!);
    expect(await screen.findByText('BP tablet')).toBeTruthy();
    expect(await screen.findByText('150/95 mmHg')).toBeTruthy();
    expect(screen.getByText('Watch')).toBeTruthy();
  });
});

describe('assistant text', () => {
  it('formats lists and bold but never makes links or HTML', () => {
    const { container } = render(
      <Markdown>
        {'Do this:\n1. **Rest**\n2. Drink\n\n<img src=x onerror=alert(1)> [click](https://evil.example)'}
      </Markdown>,
    );
    expect(container.querySelectorAll('ol li')).toHaveLength(2);
    expect(container.querySelector('strong')?.textContent).toBe('Rest');
    expect(container.querySelector('img, a')).toBeNull();
    expect(container.textContent).toContain('[click](https://evil.example)');
  });
});
