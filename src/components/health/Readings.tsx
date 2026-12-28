import { useState, type FormEvent } from 'react';
import { CircleAlert, CircleCheck, Info, Siren, Trash2, TriangleAlert } from 'lucide-react';
import { assessVital, VITALS, VITAL_TYPES, type VitalLevel, type VitalType } from '../../../shared/vitals.js';
import { HELPLINES } from '../../config';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/dates';
import type { Vital } from '../../types';
import { TrendChart } from './charts';
import type { List } from './useList';

const levels: Record<VitalLevel, { label: string; Icon: typeof Info }> = {
  ok: { label: 'Fine', Icon: CircleCheck },
  watch: { label: 'Watch', Icon: CircleAlert },
  urgent: { label: 'See a doctor', Icon: TriangleAlert },
  emergency: { label: 'Get help now', Icon: Siren },
  info: { label: '', Icon: Info },
};

export function Status({ level }: { level: VitalLevel }) {
  const { label, Icon } = levels[level];
  return level === 'info' ? null : (
    <span className={`status status-${level}`}>
      <Icon aria-hidden size={16} /> {label}
    </span>
  );
}

export const readingText = ({ type, value, value2 }: Vital) =>
  `${type === 'bloodPressure' ? `${value}/${value2}` : value} ${VITALS[type].unit}`;

/** The newest reading of each kind. */
export function LatestReadings({ list }: { list: List<Vital> }) {
  const latest = VITAL_TYPES.map((type) => list.items?.find((vital) => vital.type === type)).filter(
    (vital) => vital !== undefined,
  );
  if (!list.items && !list.error) return <p className="muted">Loading…</p>;
  if (!latest.length)
    return (
      <p className="muted">
        No readings yet. <a href="#dashboard/readings">Add your first one</a>
      </p>
    );
  return (
    <ul className="tiles">
      {latest.map((vital) => (
        <li key={vital._id}>
          <small>{VITALS[vital.type].label}</small>
          <strong>{readingText(vital)}</strong>
          <Status level={assessVital(vital.type, vital.value, vital.value2).level} />
        </li>
      ))}
    </ul>
  );
}

export function Readings({ list }: { list: List<Vital> }) {
  const [type, setType] = useState<VitalType>('bloodPressure');
  const [saved, setSaved] = useState<Vital | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const spec = VITALS[type];
  const secondary = 'secondary' in spec ? spec.secondary : null;
  const readings = (list.items ?? []).filter((vital) => vital.type === type);
  const verdict = saved && assessVital(saved.type, saved.value, saved.value2);

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setIsBusy(true);
    setSaved(null);
    const added = await list.attempt(async () => {
      const vital = await api.addVital({
        type,
        value: Number(data.get('value')),
        ...(secondary ? { value2: Number(data.get('value2')) } : {}),
      });
      list.update((items) => [vital, ...items]);
      setSaved(vital);
    });
    if (added) form.reset();
    setIsBusy(false);
  };

  return (
    <>
      <div aria-label="What to show" className="pills" role="group">
        {VITAL_TYPES.map((option) => (
          <button
            aria-pressed={option === type}
            key={option}
            onClick={() => {
              setType(option);
              setSaved(null);
            }}
            type="button"
          >
            {VITALS[option].label}
          </button>
        ))}
      </div>
      <div className="columns">
        <section className="card">
          <h2>Add {spec.label.toLowerCase().replace('spo₂', 'SpO₂')}</h2>
          <form className="form" key={type} onSubmit={add}>
            <div className="field-row">
              <label className="field">
                <span>
                  {secondary ? 'Upper number' : 'Reading'} ({spec.unit})
                </span>
                <input
                  inputMode="decimal"
                  max={spec.max}
                  min={spec.min}
                  name="value"
                  required
                  step={spec.step}
                  type="number"
                />
              </label>
              {secondary && (
                <label className="field">
                  <span>Lower number ({spec.unit})</span>
                  <input
                    inputMode="numeric"
                    max={secondary.max}
                    min={secondary.min}
                    name="value2"
                    required
                    step={1}
                    type="number"
                  />
                </label>
              )}
            </div>
            <button className="button" disabled={isBusy} type="submit">
              Save reading
            </button>
          </form>
          {verdict && (
            <div className={`verdict verdict-${verdict.level}`} role="status">
              <Status level={verdict.level} />
              <p>{verdict.message || 'Saved.'}</p>
              {verdict.level === 'emergency' && (
                <a className="button button-danger" href={`tel:${HELPLINES.emergency}`}>
                  Call {HELPLINES.emergency}
                </a>
              )}
            </div>
          )}
          {list.error && (
            <p className="form-error" role="alert">
              {list.error}
            </p>
          )}
          <p className="muted small">
            Ranges are for adults at rest. Children and pregnant women need a health worker to read these.
          </p>
        </section>
        <section className="card">
          <h2>{spec.label} over time</h2>
          {readings.length > 1 && (
            <TrendChart
              label={spec.label}
              names={secondary ? ['Upper', 'Lower'] : undefined}
              readings={[...readings]
                .reverse()
                .map(({ recordedAt, value, value2 }) => ({ at: recordedAt, value, value2 }))}
              unit={spec.unit}
            />
          )}
          {readings.length < 2 && (
            <p className="muted">{readings.length ? 'Add one more reading to see a line.' : 'No readings yet.'}</p>
          )}
          <ul className="rows rows-scroll">
            {readings.map((vital) => (
              <li key={vital._id}>
                <div className="row-main">
                  <strong>{readingText(vital)}</strong>
                  <small>{formatDateTime(vital.recordedAt)}</small>
                </div>
                <Status level={assessVital(vital.type, vital.value, vital.value2).level} />
                <button
                  aria-label={`Delete reading ${readingText(vital)}`}
                  className="icon-button"
                  onClick={() =>
                    window.confirm(`Delete ${readingText(vital)}?`) &&
                    void list.attempt(async () => {
                      await api.deleteVital(vital._id);
                      list.update((items) => items.filter((item) => item._id !== vital._id));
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
    </>
  );
}
