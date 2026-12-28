import type { ReactNode } from 'react';
import { Cross, Home, LogIn, MessageCircle, HeartPulse, WifiOff } from 'lucide-react';
import { useOnline } from '../hooks/useOnline';
import type { Copy } from '../i18n';
import type { Page } from '../lib/route';
import type { User } from '../types';

export function Brand() {
  return (
    <a aria-label="Swasthya-Neeti" className="brand" href="#top">
      <img alt="" height={36} src="/icon-192.png" width={36} />
      <span>Swasthya-Neeti</span>
    </a>
  );
}

type MainNavProps = { page: Page; lite?: boolean; copy: Copy; className?: string };

/** The links between the main pages. On phones they sit at the bottom, near the thumb. */
export function MainNav({ page, lite = false, copy, className = '' }: MainNavProps) {
  const links = [
    { id: 'home', href: '#top', label: copy.home, Icon: Home, active: false },
    {
      id: 'chat',
      href: lite ? '#low-resources' : '#chat',
      label: 'Chat',
      Icon: MessageCircle,
      active: page === 'chat' || page === 'lite',
    },
    { id: 'first-aid', href: '#first-aid', label: copy.firstAid, Icon: Cross, active: page === 'first-aid' },
    { id: 'health', href: '#dashboard', label: copy.dashboard, Icon: HeartPulse, active: page === 'health' },
  ];

  return (
    <nav aria-label="Main" className={`frame-nav ${className}`.trim()}>
      {links.map(({ id, href, label, Icon, active }) => (
        <a aria-current={active ? 'page' : undefined} href={href} key={id}>
          <Icon aria-hidden size={20} />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

type AppFrameProps = {
  page: Page;
  lite: boolean;
  copy: Copy;
  user: User | null;
  onSignIn: () => void;
  tools?: ReactNode;
  children: ReactNode;
};

/** Header and navigation around every page except the landing page and the full chat. */
export function AppFrame({ page, lite, copy, user, onSignIn, tools, children }: AppFrameProps) {
  const online = useOnline();

  return (
    <div className={`frame frame-${page}`}>
      <header className="frame-head">
        <Brand />
        <MainNav copy={copy} lite={lite} page={page} />
        <div className="frame-tools">
          {tools}
          {user ? (
            <a aria-label={`${copy.dashboard}: ${user.username}`} className="avatar" href="#dashboard/account">
              {user.username.slice(0, 1).toUpperCase()}
            </a>
          ) : (
            <button className="button button-small" onClick={onSignIn} type="button">
              <LogIn aria-hidden size={16} />
              <span>{copy.signIn}</span>
            </button>
          )}
        </div>
      </header>
      {!online && (
        <p className="offline-bar" role="status">
          <WifiOff aria-hidden size={16} /> {copy.offline}
        </p>
      )}
      {children}
    </div>
  );
}
