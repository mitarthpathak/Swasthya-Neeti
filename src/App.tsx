import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { AuthDialog } from './components/AuthDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { languageCode } from './i18n';
import { api, SIGNED_OUT_EVENT } from './lib/api';
import { parseHash, useHash } from './lib/route';
import { useSettings } from './lib/settings';
import type { AuthMode, User } from './types';

const Home = lazy(() => import('./pages/Home'));
const AboutChat = lazy(() => import('./pages/AboutChat'));
const Chat = lazy(() => import('./pages/Chat'));
const LiteChat = lazy(() => import('./pages/LiteChat'));
const FirstAid = lazy(() => import('./pages/FirstAid'));
const Health = lazy(() => import('./pages/Health'));
const Privacy = lazy(() => import('./pages/Privacy'));

const TITLES = {
  home: 'Swasthya-Neeti',
  'about-chat': 'About the chat',
  chat: 'Chat',
  lite: 'Chat',
  'first-aid': 'First aid',
  health: 'My health',
  privacy: 'Privacy and terms',
};

export default function App() {
  const { page, detail } = parseHash(useHash());
  const settings = useSettings(page);
  const [user, setUser] = useState<User | null>(null);
  const [isChecking, setIsChecking] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);

  // Ask the server who is signed in, again whenever the internet comes back.
  useEffect(() => {
    const check = () => {
      api
        .me()
        .then(setUser, () => {})
        .finally(() => setIsChecking(false));
    };
    const signedOut = () => setUser(null);
    check();
    window.addEventListener('online', check);
    window.addEventListener(SIGNED_OUT_EVENT, signedOut);
    return () => {
      window.removeEventListener('online', check);
      window.removeEventListener(SIGNED_OUT_EVENT, signedOut);
    };
  }, []);

  // Before the first paint, so the simple version never fetches the web fonts.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.dark && page !== 'home' && page !== 'about-chat' ? 'dark' : 'light'; // These two are drawn for light only.
    root.dataset.lite = String(settings.lite);
    root.style.fontSize = `${settings.scale * 100}%`;
    root.lang = page === 'chat' || page === 'lite' ? languageCode(settings.language) : 'en';
  }, [settings.dark, settings.scale, settings.language, settings.lite, page]);

  useEffect(() => {
    document.title = page === 'home' ? TITLES.home : `${TITLES[page]} · Swasthya-Neeti`;
    window.scrollTo(0, 0);
  }, [page, detail]);

  const signIn = useCallback(() => setAuthMode('signin'), []);
  const signUp = useCallback(() => setAuthMode('signup'), []);
  const signOut = () => {
    api.signOut().then(
      () => {
        setUser(null);
        window.location.hash = '';
      },
      (error: Error) => window.alert(error.message), // Still signed in: on a shared phone, say so.
    );
  };

  const shared = { user, settings, onSignIn: signIn };
  return (
    <ErrorBoundary key={page === 'lite' ? 'chat' : page}>
      <Suspense
        fallback={
          <p className="page-loading" role="status">
            Loading…
          </p>
        }
      >
        {page === 'home' && <Home onAuth={setAuthMode} onLanguage={settings.setLanguage} user={user} />}
        {page === 'about-chat' && <AboutChat />}
        {page === 'chat' && <Chat {...shared} conversationId={detail} onSignUp={signUp} />}
        {page === 'lite' && <LiteChat {...shared} conversationId={detail} />}
        {page === 'first-aid' && <FirstAid {...shared} topic={detail} />}
        {page === 'privacy' && <Privacy {...shared} />}
        {page === 'health' &&
          (isChecking ? (
            <p className="page-loading" role="status">
              Loading…
            </p>
          ) : (
            <Health {...shared} onSignOut={signOut} onSignUp={signUp} onUser={setUser} tab={detail} />
          ))}
      </Suspense>
      {authMode && (
        <AuthDialog
          initialMode={authMode}
          onAuth={(next) => {
            setUser(next);
            setAuthMode(null);
          }}
          onClose={() => setAuthMode(null)}
        />
      )}
    </ErrorBoundary>
  );
}
