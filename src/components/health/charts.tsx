import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { formatDate, formatDateTime, fromDayKey } from '../../lib/dates';

const HEIGHT = 200;
const PAD = { top: 14, right: 14, bottom: 26, left: 40 };

/** Real pixel width, so text and dots keep their size on every screen. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Round steps (1, 2 or 5 times a power of ten) covering the data. */
export function niceTicks(low: number, high: number, count = 4) {
  const span = high - low || 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((factor) => factor * power).find((size) => size >= raw)!;
  const ticks: number[] = [];
  for (let tick = Math.floor(low / step) * step; ; tick += step) {
    ticks.push(Number(tick.toFixed(6)));
    if (tick >= high) break;
  }
  return ticks;
}

type PlotProps = {
  label: string;
  width: number;
  count: number;
  x: (index: number) => number;
  y: (value: number) => number;
  ticks: number[];
  tooltip: (index: number) => ReactNode;
  children: (active: number | null) => ReactNode;
};

/** Shared frame: grid, axis, and a readout that follows the finger, mouse or arrow keys. */
function Plot({ label, width, count, x, y, ticks, tooltip, children }: PlotProps) {
  const [active, setActive] = useState<number | null>(null);
  const shown = active !== null && active < count ? active : null;

  const point = (event: PointerEvent<SVGSVGElement>) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    for (let index = 1; index < count; index += 1)
      if (Math.abs(x(index) - at) < Math.abs(x(nearest) - at)) nearest = index;
    setActive(nearest);
  };
  const step = (event: KeyboardEvent) => {
    const move = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!move) return;
    event.preventDefault();
    setActive((current) => (current === null ? count - 1 : Math.min(count - 1, Math.max(0, current + move))));
  };

  return (
    <div className="plot">
      <svg
        aria-label={label}
        height={HEIGHT}
        onBlur={() => setActive(null)}
        onKeyDown={step}
        onPointerDown={point}
        onPointerLeave={() => setActive(null)}
        onPointerMove={point}
        role="img"
        tabIndex={0}
        width={width}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="plot-grid" x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
            <text className="plot-text" dy="0.32em" textAnchor="end" x={PAD.left - 8} y={y(tick)}>
              {tick}
            </text>
          </g>
        ))}
        {children(shown)}
      </svg>
      {shown !== null && (
        <div className="plot-tip" role="status" style={{ left: Math.min(Math.max(x(shown), 70), width - 70) }}>
          {tooltip(shown)}
        </div>
      )}
    </div>
  );
}

const scaleY = (ticks: number[]) => {
  const low = ticks[0];
  const high = ticks.at(-1)!;
  return (value: number) => PAD.top + (1 - (value - low) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);
};

export type Reading = { at: string; value: number; value2?: number | null };

/** One kind of reading over time. Blood pressure has two lines on the same scale. */
export function TrendChart({
  readings,
  label,
  unit,
  names,
}: {
  readings: Reading[];
  label: string;
  unit: string;
  names?: [string, string];
}) {
  const [ref, width] = useWidth();
  const values = readings.flatMap(({ value, value2 }) => (names && value2 != null ? [value, value2] : [value]));
  const low = Math.min(...values);
  const high = Math.max(...values);
  const margin = Math.max((high - low) * 0.15, Math.abs(high) * 0.01, 0.5);
  const ticks = niceTicks(low - margin, high + margin);
  const y = scaleY(ticks);
  const times = readings.map(({ at }) => new Date(at).getTime());
  const span = times.at(-1)! - times[0] || 1;
  const x = (index: number) => PAD.left + 8 + ((times[index] - times[0]) / span) * (width - PAD.left - PAD.right - 16);
  const path = (pick: (reading: Reading) => number) =>
    readings
      .map((reading, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(pick(reading)).toFixed(1)}`)
      .join('');
  const series = [
    { name: names?.[0], pick: (reading: Reading) => reading.value },
    ...(names ? [{ name: names[1], pick: (reading: Reading) => reading.value2 ?? 0 }] : []),
  ];
  const text = (reading: Reading) => `${names ? `${reading.value}/${reading.value2}` : reading.value} ${unit}`;

  return (
    <div ref={ref}>
      {names && (
        <p className="legend">
          {series.map(({ name }, index) => (
            <span key={name}>
              <i className={`swatch swatch-${index + 1}`} /> {name}
            </span>
          ))}
        </p>
      )}
      <Plot
        count={readings.length}
        label={`${label}, ${readings.length} readings. Latest ${text(readings.at(-1)!)}. Use the arrow keys to read each one.`}
        ticks={ticks}
        tooltip={(index) => (
          <>
            <strong>{text(readings[index])}</strong>
            <span>{formatDateTime(readings[index].at)}</span>
          </>
        )}
        width={width}
        x={x}
        y={y}
      >
        {(active) => (
          <>
            {active !== null && (
              <line className="plot-cross" x1={x(active)} x2={x(active)} y1={PAD.top} y2={HEIGHT - PAD.bottom} />
            )}
            {series.map(({ pick }, line) => (
              <g className={`line-${line + 1}`} key={line}>
                <path d={path(pick)} />
                {(readings.length <= 30 ? readings.map((_, index) => index) : [readings.length - 1]).map((index) => (
                  <circle cx={x(index)} cy={y(pick(readings[index]))} key={index} r={index === active ? 6 : 4} />
                ))}
              </g>
            ))}
            <text className="plot-text" x={PAD.left} y={HEIGHT - 6}>
              {formatDate(readings[0].at)}
            </text>
            {width > 300 && (
              <text className="plot-text" textAnchor="end" x={width - PAD.right} y={HEIGHT - 6}>
                {formatDate(readings.at(-1)!.at)}
              </text>
            )}
          </>
        )}
      </Plot>
    </div>
  );
}

/** Questions asked per day over the last 30 days. */
export function DayBars({ days, label }: { days: { date: string; count: number }[]; label: string }) {
  const [ref, width] = useWidth();
  const ticks = niceTicks(0, Math.max(4, ...days.map(({ count }) => count)));
  const y = scaleY(ticks);
  const slot = (width - PAD.left - PAD.right) / days.length;
  const bar = Math.min(18, slot - 2);
  const x = (index: number) => PAD.left + slot * (index + 0.5);
  const day = (key: string) => formatDate(fromDayKey(key));

  return (
    <div ref={ref}>
      <Plot
        count={days.length}
        label={`${label}. ${days.reduce((sum, { count }) => sum + count, 0)} in total.`}
        ticks={ticks}
        tooltip={(index) => (
          <>
            <strong>{days[index].count}</strong>
            <span>{day(days[index].date)}</span>
          </>
        )}
        width={width}
        x={x}
        y={y}
      >
        {(active) => (
          <>
            {days.map(({ date, count }, index) => {
              if (!count) return null;
              const left = x(index) - bar / 2;
              const top = y(count);
              const round = Math.min(4, bar / 2, y(0) - top);
              return (
                <path
                  className={active === null || active === index ? 'bar' : 'bar bar-dim'}
                  d={`M${left},${y(0)}V${top + round}q0,${-round} ${round},${-round}h${bar - 2 * round}q${round},0 ${round},${round}V${y(0)}Z`}
                  key={date}
                />
              );
            })}
            <text className="plot-text" x={PAD.left} y={HEIGHT - 6}>
              {day(days[0].date)}
            </text>
            <text className="plot-text" textAnchor="end" x={width - PAD.right} y={HEIGHT - 6}>
              Today
            </text>
          </>
        )}
      </Plot>
    </div>
  );
}
