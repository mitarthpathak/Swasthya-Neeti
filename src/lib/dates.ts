/** YYYY-MM-DD in the phone's own time zone. toISOString() would give the wrong day before 5:30 am in India. */
export function dayKey(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Read YYYY-MM-DD as local midnight. new Date(text) would read it as UTC. */
export function fromDayKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function format(value: string | Date, options: Intl.DateTimeFormatOptions) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-IN', options);
}

export const formatDate = (value: string | Date) => format(value, { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDateTime = (value: string | Date) =>
  format(value, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const formatTime = (value: string | Date) => format(value, { hour: 'numeric', minute: '2-digit' });
