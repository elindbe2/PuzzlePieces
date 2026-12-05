import { SHARE_CACHE, SHARED_IMAGE_KEY, SHARED_QUERY_PARAM } from '../core/share';

/**
 * If the app was opened via the Android share sheet, the service worker stashed the
 * image in Cache Storage. Take it out (once) and clean the URL.
 */
export async function takeSharedImage(): Promise<Blob | null> {
  const url = new URL(location.href);
  if (!url.searchParams.has(SHARED_QUERY_PARAM)) return null;
  url.searchParams.delete(SHARED_QUERY_PARAM);
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  if (!('caches' in window)) return null;
  const cache = await caches.open(SHARE_CACHE);
  const res = await cache.match(SHARED_IMAGE_KEY);
  if (!res) return null;
  await cache.delete(SHARED_IMAGE_KEY);
  return res.blob();
}

/** Read an image from the clipboard (after "Copy image" in the browser). */
export async function readClipboardImage(): Promise<Blob | null> {
  if (!navigator.clipboard?.read) return null;
  const items = await navigator.clipboard.read();
  for (const item of items) {
    const type = item.types.find((t) => t.startsWith('image/'));
    if (type) return item.getType(type);
  }
  return null;
}
