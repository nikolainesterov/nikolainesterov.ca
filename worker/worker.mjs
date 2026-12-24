// Single module for the Cloudflare dashboard. R2 binding: GALLERIES (private).
// Routes on nikolainesterov.ca: /gallery/*, /galleries/*, /images/*
const PRIVATE = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff'
};
const IMAGE_TYPES = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  webp: 'image/webp', gif: 'image/gif', avif: 'image/avif'
};

function error(status, message, headers = {}) {
  return new Response(message, { status, headers: { ...PRIVATE, ...headers } });
}

function validSlug(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]+$/.test(value);
}

function imageType(file) {
  if (typeof file !== 'string' || /[/\\\x00-\x1f\x7f]/.test(file)) return null;
  const ext = file.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase();
  return Object.hasOwn(IMAGE_TYPES, ext) ? IMAGE_TYPES[ext] : null;
}

// An expiry date includes the full calendar day in Calgary, even across DST.
const calendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit'
});

function expired(date, now = new Date()) {
  if (date == null || date === '') return false; // Legacy galleries without an expiry
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date) {
    throw new Error('Invalid expiry date');
  }
  return calendar.format(now) > date;
}

// Resolve authorization afresh for each request, including HEAD and downloads.
// A bad manifest or R2 failure must never fall through to the origin or asset.
async function manifest(bucket, slug) {
  if (!validSlug(slug)) return null;
  const object = await bucket.get(`galleries/${slug}/gallery.json`);
  if (!object) return null;
  const data = await object.json();
  if (!Array.isArray(data?.photos) || (data.slug != null && data.slug !== slug) ||
      (data.hero && !imageType(data.hero)) ||
      !data.photos.every(p => imageType(typeof p === 'string' ? p : p?.file))) {
    throw new Error('Invalid gallery manifest');
  }
  return { data, closed: expired(data.expires) };
}

function attachment(file) {
  const encoded = encodeURIComponent(file).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16));
  const fallback = file.replace(/[^a-z0-9._ -]/gi, '_');
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

async function asset(request, url, bucket, path) {
  const [, , slug, ...parts] = path.split('/');
  if (!parts.length || parts.length > 2 || parts.some(p => !p || p === '.' || p === '..')) {
    return error(404, 'Not found');
  }
  const gallery = await manifest(bucket, slug);
  if (!gallery) return error(404, 'Not found');
  if (gallery.closed) return error(410, 'Gallery expired');

  const { data } = gallery;
  const file = parts.at(-1);
  if (parts.length === 1 && file === 'gallery.json') {
    // Distinguish a server-checked response from the old Worker during rollback.
    return Response.json(data, { headers: { ...PRIVATE, 'X-Gallery-Expiry': 'enforced' } });
  }

  const archive = parts.length === 2 && parts[0] === 'downloads' &&
    ['original-all.zip', 'social-all.zip'].includes(file);
  const photo = parts.length === 2 && ['original', 'social'].includes(parts[0]) &&
    data.photos.some(p => (typeof p === 'string' ? p : p.file) === file);
  const hero = parts.length === 1 && data.hero === file;
  if (!archive && !photo && !hero) return error(404, 'Not found');

  const key = path.slice(1);
  const item = request.method === 'HEAD' ? await bucket.head(key) : await bucket.get(key);
  if (!item) return error(404, 'Not found');
  const headers = new Headers(PRIVATE);
  headers.set('Content-Type', archive ? 'application/zip' : imageType(file));
  headers.set('ETag', item.httpEtag);
  if (archive || url.searchParams.get('download') === '1') {
    headers.set('Content-Disposition', attachment(file));
  }
  return new Response(item.body ?? null, { headers });
}

async function galleryPage(request, url, bucket) {
  // Pages only needs the static template. Never forward a client link to Pages.
  const origin = new URL(url);
  origin.search = '';
  const headers = new Headers(request.headers);
  for (const name of ['Referer', 'If-None-Match', 'If-Modified-Since', 'Range']) headers.delete(name);
  const response = await fetch(origin.href, { method: request.method, headers, redirect: 'manual' });
  const page = new Response(response.body, response);
  for (const [name, value] of Object.entries(PRIVATE)) page.headers.set(name, value);
  page.headers.delete('ETag');
  page.headers.delete('Last-Modified');

  const slug = url.searchParams.get('g');
  // Keep the link working if Pages redirects index.html to its directory.
  if (validSlug(slug) && page.status >= 300 && page.status < 400 && page.headers.has('Location')) {
    const target = new URL(page.headers.get('Location'), url);
    if (target.origin === url.origin && target.pathname === '/gallery/') {
      target.searchParams.set('g', slug);
      page.headers.set('Location', target.href);
    }
  }
  if (request.method === 'HEAD' || !page.ok || !validSlug(slug) ||
      !page.headers.get('Content-Type')?.includes('text/html')) return page;

  // Keep the generic page for expired/missing galleries and transient errors.
  // The browser requests the manifest separately to select the correct state.
  let gallery;
  try { gallery = await manifest(bucket, slug); } catch { return page; }
  if (!gallery || gallery.closed) return page;
  const { title, hero } = gallery.data;
  const tags = {
    title: title + ' - Private Gallery',
    description: 'A private photo gallery by Nikolai Nesterov Photography.',
    image: url.origin + (hero ? `/galleries/${slug}/${encodeURIComponent(hero)}` : '/gallery/hero-placeholder.jpg'),
    url: url.origin + url.pathname + '?g=' + slug
  };
  const rewriter = new HTMLRewriter().on('title', {
    element(el) { el.setInnerContent(tags.title); }
  });
  for (const [name, value] of Object.entries(tags)) {
    const change = { element(el) { el.setAttribute('content', value); } };
    rewriter.on(`meta[property="og:${name}"]`, change);
    if (name !== 'url') rewriter.on(`meta[name="twitter:${name}"]`, change);
    if (name === 'description') rewriter.on('meta[name="description"]', change);
  }
  return rewriter.transform(page);
}

async function publicImage(request, path) {
  const ref = request.headers.get('Referer');
  const site = request.headers.get('Sec-Fetch-Site');
  const dest = request.headers.get('Sec-Fetch-Dest');
  const mode = request.headers.get('Sec-Fetch-Mode');
  const denied = () => error(403, 'Visit nikolainesterov.ca to view this image.');
  if (site === 'cross-site') return denied();
  if (ref) {
    let source;
    try { source = new URL(ref).origin; } catch { return denied(); }
    if (!['https://nikolainesterov.ca', 'https://www.nikolainesterov.ca'].includes(source)) return denied();
  }

  const portfolio = path.startsWith('/images/gallery/') || path === '/images/about/portrait.jpg';
  if (!portfolio) return fetch(request);
  // Keep older browsers with a valid referrer and same-origin, referrerless images.
  if (mode === 'navigate' || (dest && dest !== 'image') ||
      (!ref && !(dest === 'image' && site === 'same-origin'))) return denied();

  // Allow conditional revalidation, but never reuse a display response for navigation.
  const response = await fetch(request);
  const result = new Response(response.body, response);
  result.headers.set('Cache-Control', 'private, no-cache, must-revalidate');
  result.headers.append('Vary', 'Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site, Referer');
  return result;
}

async function route(request, env) {
  const url = new URL(request.url);
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { return error(400, 'Bad URL'); }
  if (path.includes('//') || /%2f|%5c/i.test(url.pathname) || /[\\\x00-\x1f\x7f]/.test(path)) {
    return error(400, 'Bad URL');
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    return error(405, 'Method not allowed', { Allow: 'GET, HEAD' });
  }
  if (path.startsWith('/galleries/')) return asset(request, url, env.GALLERIES, path);
  if (path.startsWith('/gallery/')) return galleryPage(request, url, env.GALLERIES);
  if (path.startsWith('/images/') && /\.(jpe?g|png|webp|gif|avif|svg)$/i.test(path)) {
    return publicImage(request, path);
  }
  return fetch(request);
}

export default {
  async fetch(request, env) {
    let response;
    try { response = await route(request, env); }
    catch { response = error(503, 'Temporarily unavailable'); }
    return request.method === 'HEAD' ? new Response(null, response) : response;
  }
};
