/** Cache and key the service worker uses to hand a shared image to the page. */
export const SHARE_CACHE = 'puzzlepieces-share';
export const SHARED_IMAGE_KEY = '/__shared-image';
export const SHARE_TARGET_PATH = 'share-target';
export const SHARED_QUERY_PARAM = 'shared';

export interface SearchProvider {
  id: string;
  label: string;
  home: string;
  search: (query: string) => string;
}

export const SEARCH_PROVIDERS: readonly SearchProvider[] = [
  {
    id: 'google',
    label: 'Google Images',
    home: 'https://images.google.com/',
    search: (q) => `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}`,
  },
  {
    id: 'bing',
    label: 'Bing Images',
    home: 'https://www.bing.com/images',
    search: (q) => `https://www.bing.com/images/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'openverse',
    label: 'Openverse (free to use)',
    home: 'https://openverse.org/',
    search: (q) => `https://openverse.org/search/image?q=${encodeURIComponent(q)}`,
  },
];

/** URL to open for a query; an empty query opens the provider's home page. */
export function imageSearchUrl(providerId: string, query: string): string {
  const provider = SEARCH_PROVIDERS.find((p) => p.id === providerId) ?? SEARCH_PROVIDERS[0];
  if (!provider) throw new Error('No search providers configured');
  const q = query.trim();
  return q ? provider.search(q) : provider.home;
}
