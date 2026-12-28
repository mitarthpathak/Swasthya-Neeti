import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { AppFrame } from '../components/AppFrame';
import { Account } from '../components/health/Account';
import { DayBars } from '../components/health/charts';
import { LatestReadings, Readings } from '../components/health/Readings';
import { DueToday, Reminders } from '../components/health/Reminders';
import { Reports } from '../components/health/Reports';
import { useList } from '../components/health/useList';
import { useCopy } from '../i18n';
import { api } from '../lib/api';
import { formatDate } from '../lib/dates';
import type { Settings } from '../lib/settings';
import type { Stats, User } from '../types';

const TABS = [
  ['', 'Today'],
  ['reminders', 'Reminders'],
  ['readings', 'Readings'],
  ['reports', 'Reports'],
  ['account', 'Account'],
] as const;

type HealthProps = {
  tab: string;
  user: User | null;
  settings: Settings;
  onSignIn: () => void;
  onSignUp: () => void;
  onUser: (user: User | null) => void;
  onSignOut: () => void;
};

export default function Health(props: HealthProps) {
  const { user, settings, onSignIn, onSignUp } = props;
  const copy = useCopy(settings.language);
  return (
    <AppFrame copy={copy} lite={settings.lite} onSignIn={onSignIn} page="health" user={user}>
      <main className="page page-wide" lang="en">
        {user ? (
          <Records {...props} key={user.id} user={user} />
        ) : (
          <section className="card signed-out">
            <h1 className="page-title">My health</h1>
            <p>
              Sign in to keep medicine reminders, track blood pressure, sugar and other readings, and get your lab
              reports explained in simple words.
            </p>
            <p className="call-row">
              <button className="button" onClick={onSignUp} type="button">
                Create an account
              </button>
              <button className="button button-plain" onClick={onSignIn} type="button">
                Sign in
              </button>
            </p>
            <p className="muted">
              You can <a href="#chat">chat</a> and read <a href="#first-aid">first aid</a> without an account.
            </p>
          </section>
        )}
      </main>
    </AppFrame>
  );
}

function Records({ tab, user, settings, onUser, onSignOut }: HealthProps & { user: User }) {
  const reminders = useList(api.reminders);
  const vitals = useList(api.vitals);
  const current = TABS.some(([id]) => id === tab) ? tab : '';

  return (
    <>
      <h1 className="page-title">Namaste, {user.username}</h1>
      <nav aria-label="My health" className="tabs">
        {TABS.map(([id, label]) => (
          <a aria-current={id === current ? 'page' : undefined} href={`#dashboard${id && `/${id}`}`} key={id}>
            {label}
          </a>
        ))}
      </nav>
      {current === '' && (
        <div className="columns">
          <section className="card">
            <h2>To do today</h2>
            {reminders.error && (
              <p className="form-error" role="alert">
                {reminders.error}
              </p>
            )}
            <DueToday list={reminders} />
          </section>
          <section className="card">
            <h2>Latest readings</h2>
            {vitals.error && (
              <p className="form-error" role="alert">
                {vitals.error}
              </p>
            )}
            <LatestReadings list={vitals} />
          </section>
          <Activity />
          <RecentChats />
        </div>
      )}
      {current === 'reminders' && <Reminders list={reminders} />}
      {current === 'readings' && <Readings list={vitals} />}
      {current === 'reports' && <Reports language={settings.language} />}
      {current === 'account' && <Account onSignOut={onSignOut} onUser={onUser} user={user} />}
    </>
  );
}

function Activity() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api.stats().then(setStats, (problem: Error) => setError(problem.message));
  }, []);
  const asked = stats?.days.some(({ count }) => count > 0);
  return (
    <section className="card">
      <h2>Questions asked, last 30 days</h2>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {stats &&
        (asked ? (
          <DayBars days={stats.days} label="Questions asked each day" />
        ) : (
          <p className="muted">No questions in the last 30 days.</p>
        ))}
      {stats && asked && (
        <details className="table-view">
          <summary>Show as a table</summary>
          <table>
            <thead>
              <tr>
                <th>Day</th>
                <th>Questions</th>
              </tr>
            </thead>
            <tbody>
              {stats.days
                .filter(({ count }) => count > 0)
                .map(({ date, count }) => (
                  <tr key={date}>
                    <td>{formatDate(`${date}T00:00:00`)}</td>
                    <td>{count}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}

function RecentChats() {
  const chats = useList(api.conversations);
  return (
    <section className="card">
      <h2>Recent chats</h2>
      {chats.error && (
        <p className="form-error" role="alert">
          {chats.error}
        </p>
      )}
      {chats.items?.length === 0 && (
        <p className="muted">
          No saved chats yet. <a href="#chat">Ask a question</a>
        </p>
      )}
      <ul className="rows">
        {chats.items?.slice(0, 5).map(({ conversationId, preview, updatedAt }) => (
          <li key={conversationId}>
            <MessageCircle aria-hidden size={20} />
            <a className="row-main" href={`#chat/${conversationId}`}>
              <strong>{preview}</strong>
              <small>{formatDate(updatedAt)}</small>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
