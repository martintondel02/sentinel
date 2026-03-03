import Parser from 'rss-parser';
import NodeCache from 'node-cache';
import { getConfig } from '../config.js';

const cache = new NodeCache({ stdTTL: 300 }); // 5 min
const parser = new Parser();

const CONFLICT_KEYWORDS = [
  'war', 'conflict', 'military', 'strike', 'airstrike', 'missile',
  'troops', 'battle', 'forces', 'nato', 'army', 'navy', 'attack',
  'ceasefire', 'offensive', 'invasion', 'drone', 'explosion',
  'artillery', 'frontline', 'casualties', 'killed', 'wounded'
];

const RSS_FEEDS = [
  { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', source: 'bbc' },
  { url: 'https://feeds.reuters.com/reuters/topNews', source: 'reuters' },
  { url: 'https://www.aljazeera.com/xml/rss/all.xml', source: 'aljazeera' },
  { url: 'https://feeds.skynews.com/feeds/rss/world.xml', source: 'skynews' },
  { url: 'https://www.nato.int/cps/en/natolive/news.rss', source: 'nato' },
];

export function normalizeRssItem(item, source) {
  return {
    id: `${source}_${item.link}`,
    title: item.title,
    url: item.link,
    description: item.contentSnippet || item.summary || '',
    publishedAt: item.pubDate || item.isoDate || new Date().toISOString(),
    source,
    type: 'news'
  };
}

export function filterConflictNews(items) {
  return items.filter(item => {
    const text = `${item.title || ''} ${item.description || ''}`.toLowerCase();
    return CONFLICT_KEYWORDS.some(kw => text.includes(kw));
  });
}

async function fetchRssFeeds() {
  const results = await Promise.allSettled(
    RSS_FEEDS.map(async ({ url, source }) => {
      const feed = await parser.parseURL(url);
      return feed.items.map(item => normalizeRssItem(item, source));
    })
  );
  return results.flatMap(r => r.value || []);
}

async function fetchGuardian() {
  const config = getConfig();
  if (!config.guardian) return [];
  try {
    const url = `https://content.guardianapis.com/search?q=military+conflict+war&section=world&api-key=${config.guardian}&page-size=50&show-fields=trailText`;
    const res = await fetch(url);
    const data = await res.json();
    return (data.response?.results || []).map(a => ({
      id: a.id,
      title: a.webTitle,
      url: a.webUrl,
      description: a.fields?.trailText || '',
      publishedAt: a.webPublicationDate,
      source: 'guardian',
      type: 'news'
    }));
  } catch (err) {
    console.warn('[news] Guardian failed:', err.message);
    return [];
  }
}

export async function fetchNews() {
  const cached = cache.get('news');
  if (cached) return cached;

  const [rss, guardian] = await Promise.allSettled([fetchRssFeeds(), fetchGuardian()]);

  const all = [
    ...(rss.value || []),
    ...(guardian.value || [])
  ];

  const filtered = filterConflictNews(all)
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
    .slice(0, 100);

  cache.set('news', filtered);
  return filtered;
}
