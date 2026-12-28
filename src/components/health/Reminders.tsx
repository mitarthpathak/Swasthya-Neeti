import { useState, type FormEvent } from 'react';
import { CalendarPlus, Check, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { dayKey } from '../../lib/dates';
import { downloadFile } from '../../lib/files';
import { describeSchedule, isDoneOn, isDueOn, toCalendarFile } from '../../lib/reminders';
import type { Reminder } from '../../types';
import type { List } from './useList';

export function DueToday({ list }: { list: List<Reminder> }) {
  const today = dayKey();
  const due = (list.items ?? [])
    .filter((reminder) => isDueOn(reminder, today))
    .sort((a, b) => a.time!.localeCompare(b.time!));
  const toggle = (reminder: Reminder) =>
    list.attempt(async () => {
      const saved = await api.tickReminder(reminder._id, today, !isDoneOn(reminder, today));
      list.update((items) => items.map((item) => (item._id === saved._id ? saved : item)));
    });

  if (!list.items && !list.error) return <p className="muted">Loading…</p>;
  if (!due.length)
    return (
      <p className="muted">
        Nothing is due today. <a href="#dashboard/reminders">Add a reminder</a>
      </p>
    );
  return (
    <ul className="rows">
      {due.map((reminder) => {
        const done = isDoneOn(reminder, today);
        return (
          <li key={reminder._id}>
            <button
              aria-label={`${reminder.label}, ${done ? 'done' : 'not done'}`}
              aria-pressed={done}
              className="tick"
              onClick={() => void toggle(reminder)}
              type="button"
            >
              <Check size={18} />
            </button>
            <div className={done ? 'row-main row-done' : 'row-main'}>
              <strong>{reminder.label}</strong>
              <small>{describeSchedule(reminder)}</small>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Reminders({ list }: { list: List<Reminder> }) {
  const [isBusy, setIsBusy] = useState(false);

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const field = (name: string) => String(data.get(name) ?? '').trim();
    setIsBusy(true);
    const added = await list.attempt(async () => {
      const reminder = await api.addReminder({
        label: field('label'),
        description: field('description'),
        time: field('time'),
        repeat: field('repeat'),
        startDate: field('startDate'),
      });
      list.update((items) => [reminder, ...items]);
    });
    if (added) form.reset();
    setIsBusy(false);
  };

  return (
    <div className="columns">
      <section className="card">
        <h2>Add a reminder</h2>
        <form className="form" onSubmit={add}>
          <label className="field">
            <span>What for?</span>
            <input maxLength={120} name="label" placeholder="BP tablet after breakfast" required />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Time</span>
              <input defaultValue="08:00" name="time" required type="time" />
            </label>
            <label className="field">
              <span>Repeat</span>
              <select defaultValue="daily" name="repeat">
                <option value="daily">Every day</option>
                <option value="weekly">Every week</option>
                <option value="once">Once</option>
              </select>
            </label>
          </div>
          <label className="field">
            <span>Starting on</span>
            <input defaultValue={dayKey()} name="startDate" required type="date" />
          </label>
          <label className="field">
            <span>Note (optional)</span>
            <input maxLength={500} name="description" />
          </label>
          <button className="button" disabled={isBusy} type="submit">
            Save reminder
          </button>
        </form>
      </section>
      <section className="card">
        <h2>Your reminders</h2>
        <p className="muted">
          This site cannot ring your phone when it is closed. Add a reminder to your phone's calendar to get an alarm.
        </p>
        {list.error && (
          <p className="form-error" role="alert">
            {list.error}
          </p>
        )}
        {list.items?.length === 0 && <p className="muted">No reminders yet.</p>}
        <ul className="rows">
          {list.items?.map((reminder) => (
            <li key={reminder._id}>
              <div className="row-main">
                <strong>{reminder.label}</strong>
                <small>{describeSchedule(reminder)}</small>
                {reminder.description && <p>{reminder.description}</p>}
              </div>
              {reminder.time && (
                <button
                  className="chip"
                  onClick={() => downloadFile(toCalendarFile(reminder), 'reminder.ics', 'text/calendar')}
                  type="button"
                >
                  <CalendarPlus aria-hidden size={16} /> Add alarm
                </button>
              )}
              <button
                aria-label={`Delete reminder: ${reminder.label}`}
                className="icon-button"
                onClick={() =>
                  window.confirm(`Delete "${reminder.label}"?`) &&
                  void list.attempt(async () => {
                    await api.deleteReminder(reminder._id);
                    list.update((items) => items.filter((item) => item._id !== reminder._id));
                  })
                }
                type="button"
              >
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
