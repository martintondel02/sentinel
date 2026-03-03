import { normalizeRssItem, filterConflictNews } from '../services/news.js';

test('normalizeRssItem maps RSS item to standard format', () => {
  const item = {
    title: 'Ukraine war: Drone strike hits Kyiv',
    link: 'https://bbc.com/news/123',
    pubDate: '2026-02-28T10:00:00Z',
    contentSnippet: 'Ukrainian officials said...'
  };
  const result = normalizeRssItem(item, 'bbc');
  expect(result).toMatchObject({
    title: 'Ukraine war: Drone strike hits Kyiv',
    url: 'https://bbc.com/news/123',
    source: 'bbc',
    type: 'news'
  });
  expect(result.publishedAt).toBeDefined();
});

test('filterConflictNews filters out non-conflict articles', () => {
  const items = [
    { title: 'Airstrike kills 5 in Gaza', source: 'bbc' },
    { title: 'Celebrity wedding news', source: 'bbc' },
    { title: 'Military forces advance on city', source: 'reuters' }
  ];
  const result = filterConflictNews(items);
  expect(result).toHaveLength(2);
});
