/**
 * Outbreak alerts from the World Health Organization's Disease Outbreak News.
 *
 * If WHO cannot be reached we say so. We never fill the gap with made-up
 * alerts: people act on these.
 */
const FEED_URL =
  'https://www.who.int/api/news/diseaseoutbreaknews' +
  '?$orderby=PublicationDateAndTime%20desc&$top=20&$select=Title,OverrideTitle,UseOverrideTitle,ItemDefaultUrl,PublicationDateAndTime,Summary';
const PAGE_URL = 'https://www.who.int/emergencies/disease-outbreak-news/item';
const FRESH_FOR_MS = 60 * 60 * 1000;

let cache = null;

const plainText = (html = '') =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

function shorten(text, max = 220) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

export function parseOutbreaks(payload) {
  const items = (Array.isArray(payload?.value) ? payload.value : [])
    .map((item) => {
      const summary = plainText(item.Summary);
      const title = plainText((item.UseOverrideTitle && item.OverrideTitle) || item.Title);
      return {
        title,
        url: `${PAGE_URL}/${String(item.ItemDefaultUrl ?? '').replace(/^\/+/, '')}`,
        date: item.PublicationDateAndTime,
        summary: shorten(summary),
        source: 'WHO',
        india: /\bindia\b/i.test(title) || /\bindia\b/i.test(summary.slice(0, 400)),
      };
    })
    .filter((item) => item.title && item.date);
  // India first, then newest. The feed is already newest first and sort is stable.
  return items.sort((a, b) => Number(b.india) - Number(a.india)).slice(0, 8);
}

export async function fetchHealthUpdates() {
  if (cache && Date.now() - cache.fetchedAt < FRESH_FOR_MS) return cache;
  try {
    const response = await fetch(FEED_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`WHO answered ${response.status}`);
    cache = { items: parseOutbreaks(await response.json()), fetchedAt: Date.now() };
  } catch (error) {
    console.error('[updates]', error.message);
    if (!cache) throw error;
    // An hour-old list with real dates on it is still useful.
  }
  return cache;
}
