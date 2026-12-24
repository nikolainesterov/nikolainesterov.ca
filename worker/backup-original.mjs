/* ═══════════════════════════════════════════════════════════
   CLOUDFLARE WORKER — combined:
     1. Public gallery hotlink protection  (/images/*)
     2. Private client gallery R2 proxy    (/galleries/*)

   SETUP:
   1. Paste this entire file into your existing Worker
      (replacing what's there) — Workers & Pages → your worker → Edit code
   2. Bind your R2 bucket:
      Worker → Settings → Bindings → Add → R2 Bucket
        Variable name: GALLERIES
        Bucket:        nikolai-galleries   (or whatever you named it)
   3. Add a new route (same place you added /images/*):
      nikolainesterov.ca/galleries/*  →  this worker
   4. Deploy.
═══════════════════════════════════════════════════════════ */

export default {
  async fetch(request, env) {
    const url     = new URL(request.url);
    const referer = request.headers.get('Referer') || '';

    const fromYourSite = referer.includes('nikolainesterov.ca');
    const noReferer     = referer === '';

    /* ═══════════════════════════════════════════════════════
       0. PRIVATE GALLERY PAGE — per-gallery OG/title rewrite
       Route: nikolainesterov.ca/gallery/*  (singular — the page itself,
       NOT /galleries/* which is the R2 asset proxy below)

       Crawlers (WhatsApp, Telegram, etc.) don't run the page's JS, so
       they only ever see whatever is hardcoded in <head>. This rewrites
       the title/OG tags server-side, per slug, before they see it.
    ═══════════════════════════════════════════════════════ */
    if (url.pathname.startsWith('/gallery/')) {

      const slug = url.searchParams.get('g');
      const originResponse = await fetch(request);

      if (!slug) {
        // No slug — nothing to rewrite, serve the page as-is.
        return originResponse;
      }

      let data;
      try {
        const object = await env.GALLERIES.get('galleries/' + slug + '/gallery.json');
        if (!object) return originResponse; // gallery not found — fall back
        data = await object.json();
      } catch (err) {
        return originResponse; // any lookup/parse failure — fall back
      }

      const title = `${data.title} - Private Gallery`;
      const description = 'A private photo gallery by Nikolai Nesterov Photography.';
      const heroUrl = data.hero
        ? `${url.origin}/galleries/${encodeURIComponent(slug)}/${data.hero}`
        : `${url.origin}/gallery/hero-placeholder.jpg`;
      const canonicalUrl = `${url.origin}${url.pathname}?g=${encodeURIComponent(slug)}`;

      const rewriter = new HTMLRewriter()
        .on('title', {
          element(el) { el.setInnerContent(title); }
        })
        .on('meta[name="description"]', {
          element(el) { el.setAttribute('content', description); }
        })
        .on('meta[property="og:title"]', {
          element(el) { el.setAttribute('content', title); }
        })
        .on('meta[property="og:description"]', {
          element(el) { el.setAttribute('content', description); }
        })
        .on('meta[property="og:image"]', {
          element(el) { el.setAttribute('content', heroUrl); }
        })
        .on('meta[property="og:url"]', {
          element(el) { el.setAttribute('content', canonicalUrl); }
        })
        .on('meta[name="twitter:title"]', {
          element(el) { el.setAttribute('content', title); }
        })
        .on('meta[name="twitter:description"]', {
          element(el) { el.setAttribute('content', description); }
        })
        .on('meta[name="twitter:image"]', {
          element(el) { el.setAttribute('content', heroUrl); }
        });

      return rewriter.transform(originResponse);
    }

    /* ═══════════════════════════════════════════════════════
       1. PRIVATE GALLERY ASSETS — served from R2
       Route: nikolainesterov.ca/galleries/*
    ═══════════════════════════════════════════════════════ */
    if (url.pathname.startsWith('/galleries/')) {

      // R2 key = everything after "/galleries/"
      const key = decodeURIComponent(url.pathname.slice(1));

      const object = await env.GALLERIES.get(key);

      if (!object) {
        return new Response('Not found', { status: 404 });
      }

      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set('etag', object.httpEtag);
      headers.set('Cache-Control', 'public, max-age=3600');

      // Always force-download ZIP files
      const isZip = key.toLowerCase().endsWith('.zip');
      // Force-download images only when explicitly requested (?download=1)
      const forceDownload = url.searchParams.get('download') === '1';

      if (isZip || forceDownload) {
        const filename = key.split('/').pop();
        headers.set('Content-Disposition', `attachment; filename="${filename}"`);
      }

      return new Response(object.body, { headers, status: 200 });
    }

    /* ═══════════════════════════════════════════════════════
       2. PUBLIC PHOTOGRAPHY GALLERY — hotlink protection
       Route: nikolainesterov.ca/images/*
    ═══════════════════════════════════════════════════════ */
    const isImage = /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(url.pathname);

    if (isImage && url.pathname.startsWith('/images/')) {
      if (!fromYourSite && !noReferer) {
        // Blocked — return a transparent 1×1 pixel instead of the real image
        const pixel = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        const bytes = Uint8Array.from(atob(pixel), c => c.charCodeAt(0));
        return new Response(bytes, {
          status: 200,
          headers: { 'Content-Type': 'image/gif' }
        });
      }
    }

    /* ═══════════════════════════════════════════════════════
       3. EVERYTHING ELSE — pass through to origin normally
    ═══════════════════════════════════════════════════════ */
    return fetch(request);
  }
};
