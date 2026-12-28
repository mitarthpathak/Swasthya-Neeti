import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { AuthMode, User } from '../types';
import { Modal } from './Modal';

export const GENDERS = ['Female', 'Male', 'Other', 'Prefer not to say'];

export function AuthDialog({
  initialMode,
  onAuth,
  onClose,
}: {
  initialMode: AuthMode;
  onAuth: (user: User) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const isSignUp = mode === 'signup';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? '');
    const username = field('username').trim();
    const password = field('password');
    if (isSignUp && password !== field('confirmPassword')) return setError('The two passwords are not the same.');

    setError('');
    setIsBusy(true);
    try {
      const user = isSignUp
        ? await api.signUp({
            username,
            email: field('email').trim(),
            password,
            confirmPassword: password,
            age: field('age'),
            gender: field('gender'),
          })
        : await api.signIn(username, password);
      onAuth(user);
    } catch (problem) {
      setError((problem as Error).message);
      setIsBusy(false);
    }
  };

  const change = (next: AuthMode) => {
    setMode(next);
    setError('');
  };

  return (
    <Modal onClose={onClose} title={isSignUp ? 'Create your account' : 'Welcome back'}>
      <p className="muted">
        {isSignUp
          ? 'Save your chats, reminders and readings. Only you can see them.'
          : 'Sign in to see your saved chats and health records.'}
      </p>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span>{isSignUp ? 'Username' : 'Username or email'}</span>
          <input
            autoCapitalize="none"
            autoComplete="username"
            maxLength={isSignUp ? 40 : 120}
            name="username"
            required
          />
        </label>
        {isSignUp && (
          <label className="field">
            <span>Email</span>
            <input autoComplete="email" name="email" required type="email" />
          </label>
        )}
        <label className="field">
          <span>Password</span>
          <input
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            minLength={isSignUp ? 8 : undefined}
            name="password"
            required
            type="password"
          />
          {isSignUp && <small>At least 8 characters.</small>}
        </label>
        {isSignUp && (
          <>
            <label className="field">
              <span>Password again</span>
              <input autoComplete="new-password" name="confirmPassword" required type="password" />
            </label>
            <div className="field-row">
              <label className="field">
                <span>Age</span>
                <input inputMode="numeric" max={120} min={1} name="age" required type="number" />
              </label>
              <label className="field">
                <span>Gender</span>
                <select defaultValue="" name="gender" required>
                  <option disabled value="">
                    Choose
                  </option>
                  {GENDERS.map((gender) => (
                    <option key={gender}>{gender}</option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button" disabled={isBusy} type="submit">
          {isBusy ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <p className="muted modal-foot">
        {isSignUp ? 'Already have an account?' : 'New here?'}{' '}
        <button className="text-button" onClick={() => change(isSignUp ? 'signin' : 'signup')} type="button">
          {isSignUp ? 'Sign in' : 'Create an account'}
        </button>
        {isSignUp && (
          <>
            {' '}
            ·{' '}
            <a href="#privacy" onClick={onClose}>
              How we use your data
            </a>
          </>
        )}
      </p>
    </Modal>
  );
}
