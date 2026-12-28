import { useState, type FormEvent } from 'react';
import { Download, LogOut } from 'lucide-react';
import { api } from '../../lib/api';
import { downloadFile } from '../../lib/files';
import type { User } from '../../types';
import { GENDERS } from '../AuthDialog';
import { Modal } from '../Modal';

type Note = { form: string; text: string; bad?: boolean } | null;

export function Account({
  user,
  onUser,
  onSignOut,
}: {
  user: User;
  onUser: (user: User | null) => void;
  onSignOut: () => void;
}) {
  const [note, setNote] = useState<Note>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const run =
    (form: string, action: (field: (name: string) => string, element: HTMLFormElement) => Promise<string>) =>
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const element = event.currentTarget;
      const data = new FormData(element);
      setNote(null);
      try {
        const text = await action((name) => String(data.get(name) ?? ''), element);
        setNote({ form, text });
      } catch (error) {
        setNote({ form, text: (error as Error).message, bad: true });
      }
    };
  const showNote = (form: string) =>
    note?.form === form && (
      <p className={note.bad ? 'form-error' : 'form-ok'} role={note.bad ? 'alert' : 'status'}>
        {note.text}
      </p>
    );
  const genders = GENDERS.includes(user.gender) ? GENDERS : [user.gender, ...GENDERS];

  return (
    <div className="columns">
      <section className="card">
        <h2>{user.username}</h2>
        <p className="muted">{user.email}</p>
        <form
          className="form"
          onSubmit={run('profile', async (field) => {
            onUser(await api.updateProfile({ age: field('age'), gender: field('gender'), phone: field('phone') }));
            return 'Saved.';
          })}
        >
          <div className="field-row">
            <label className="field">
              <span>Age</span>
              <input defaultValue={user.age} max={120} min={1} name="age" required type="number" />
            </label>
            <label className="field">
              <span>Gender</span>
              <select defaultValue={user.gender} name="gender">
                {genders.map((gender) => (
                  <option key={gender}>{gender}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            <span>Phone (optional)</span>
            <input autoComplete="tel" defaultValue={user.phone} name="phone" type="tel" />
          </label>
          {showNote('profile')}
          <button className="button" type="submit">
            Save
          </button>
        </form>
        <button className="button button-plain" onClick={onSignOut} type="button">
          <LogOut aria-hidden size={18} /> Sign out
        </button>
      </section>

      <div className="stack">
        <section className="card">
          <h2>Change password</h2>
          <form
            className="form"
            onSubmit={run('password', async (field, element) => {
              await api.changePassword(field('current'), field('next'));
              element.reset();
              return 'Password changed. Other phones and computers have been signed out.';
            })}
          >
            <input autoComplete="username" hidden readOnly type="text" value={user.username} />
            <label className="field">
              <span>Current password</span>
              <input autoComplete="current-password" name="current" required type="password" />
            </label>
            <label className="field">
              <span>New password</span>
              <input autoComplete="new-password" minLength={8} name="next" required type="password" />
              <small>At least 8 characters.</small>
            </label>
            {showNote('password')}
            <button className="button" type="submit">
              Change password
            </button>
          </form>
        </section>

        <section className="card">
          <h2>Your data</h2>
          <p className="muted">
            Everything saved here belongs to you. <a href="#privacy">Privacy and terms</a>
          </p>
          {showNote('data')}
          <div className="call-row">
            <button
              className="button button-plain"
              onClick={() =>
                api.exportData().then(
                  (file) => downloadFile(file, 'swasthya-neeti-my-data.json'),
                  (error: Error) => setNote({ form: 'data', text: error.message, bad: true }),
                )
              }
              type="button"
            >
              <Download aria-hidden size={18} /> Download my data
            </button>
            <button className="text-button text-danger" onClick={() => setIsDeleting(true)} type="button">
              Delete my account
            </button>
          </div>
        </section>
      </div>

      {isDeleting && (
        <Modal onClose={() => setIsDeleting(false)} title="Delete your account?">
          <p>
            This removes your profile, chats, reminders, readings and reports for ever. Download your data first if you
            want a copy.
          </p>
          <form
            className="form"
            onSubmit={run('delete', async (field) => {
              await api.deleteAccount(field('password'));
              onUser(null);
              return '';
            })}
          >
            <label className="field">
              <span>Your password</span>
              <input autoComplete="current-password" name="password" required type="password" />
            </label>
            {showNote('delete')}
            <button className="button button-danger" type="submit">
              Delete everything
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
