import { AppFrame } from '../components/AppFrame';
import { HELPLINES } from '../config';
import { useCopy } from '../i18n';
import type { Settings } from '../lib/settings';
import type { User } from '../types';

export default function Privacy({
  user,
  settings,
  onSignIn,
}: {
  user: User | null;
  settings: Settings;
  onSignIn: () => void;
}) {
  const copy = useCopy(settings.language);
  return (
    <AppFrame copy={copy} lite={settings.lite} onSignIn={onSignIn} page="privacy" user={user}>
      <main className="page legal" lang="en">
        <h1 className="page-title">Privacy and terms</h1>

        <h2>This is not a doctor</h2>
        <p>
          Swasthya-Neeti gives general health information. It does not diagnose, it can be wrong, and it does not
          replace a doctor, nurse or health worker. Do not start, stop or change a medicine because of what it says.
        </p>
        <p>
          In an emergency, call {HELPLINES.emergency} or {HELPLINES.ambulance}. Do not wait for an answer here.
        </p>

        <h2>What we keep</h2>
        <ul>
          <li>
            <b>Without an account:</b> we do not save your chat. It is gone when you close the page.
          </li>
          <li>
            <b>With an account:</b> we save your username, email, age, gender and phone number if you add it, your
            chats, reminders, health readings, and the explanations of reports you upload.
          </li>
          <li>We do not keep the report file or photo itself, or your voice recording.</li>
          <li>Your password is stored scrambled. Nobody can read it, including us.</li>
          <li>To stop misuse, we count requests for a short time using a scrambled form of your internet address.</li>
        </ul>

        <h2>Who else sees it</h2>
        <p>
          To answer you, your question, recent messages in that chat, voice recording or report is sent to an AI service
          (Google Gemini or Groq), which processes it under its own terms. If you are signed in, your age and gender go
          with it so the answer fits you. Your name, email and phone number do not. Do not type details you want to keep
          private, such as an Aadhaar number.
        </p>
        <p>We do not sell your data and there are no adverts or trackers on this site.</p>

        <h2>Your choices</h2>
        <p>
          In <a href="#dashboard/account">My health, Account</a> you can download everything we hold about you, or
          delete your account. Deleting removes all of it from our database at once and cannot be undone.
        </p>

        <h2>Children</h2>
        <p>A parent or guardian should use this site for anyone under 18.</p>

        <h2>Changes</h2>
        <p>If this page changes in a way that matters, we will say so here first.</p>
      </main>
    </AppFrame>
  );
}
