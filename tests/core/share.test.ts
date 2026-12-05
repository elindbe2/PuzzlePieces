import { describe, expect, it } from 'vitest';
import { imageSearchUrl, SEARCH_PROVIDERS } from '../../src/core/share';

describe('imageSearchUrl', () => {
  it('builds an encoded image search URL', () => {
    expect(imageSearchUrl('google', ' red barn & snow ')).toBe(
      'https://www.google.com/search?tbm=isch&q=red%20barn%20%26%20snow',
    );
    expect(imageSearchUrl('openverse', 'cat')).toBe('https://openverse.org/search/image?q=cat');
  });
  it('opens the home page for an empty query', () => {
    expect(imageSearchUrl('bing', '   ')).toBe('https://www.bing.com/images');
  });
  it('falls back to the first provider for unknown ids', () => {
    expect(imageSearchUrl('nope', '')).toBe(SEARCH_PROVIDERS[0]?.home);
  });
  it('only uses https', () => {
    for (const p of SEARCH_PROVIDERS) {
      expect(p.home.startsWith('https://')).toBe(true);
      expect(p.search('x').startsWith('https://')).toBe(true);
    }
  });
});
