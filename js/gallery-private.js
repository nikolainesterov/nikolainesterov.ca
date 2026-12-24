/* ─── gallery-private.js ─────────────────────────────────────
   Private client gallery engine.

   Reads ?g={slug} from the URL, fetches:
     /galleries/{slug}/gallery.json
   from the Worker-proxied R2 bucket, then renders:
     - hero (title, date, hero image)
     - justified grid of social-size images (auto dimension detection,
       same algorithm as the public photography gallery)
     - lightbox with per-photo download menu (Social / Original) + favorite
     - "Download All" modal linking directly to pre-built ZIPs
     - Favorites stored in localStorage, filterable via toolbar toggle
     - Worker-enforced expiry (HTTP 410), with fallback for the original Worker
──────────────────────────────────────────────────────────── */

(function () {
  'use strict';

  /* ── Config ── */
  var TARGET_ROW_HEIGHT = 280;
  var GAP               = 6;
  var LAST_ROW_MAX      = 0.75;
  var MAX_DOWNLOADS     = 2;
  var MAX_CACHED        = 10;
  var PIXEL_BUDGET      = 24 * 1024 * 1024;

  /* ── State ── */
  var slug;
  var photos = [];
  var list = [];                      // Current grid order, including the favorites filter
  var showFavsOnly = false;
  var favKey;
  var favorites = new Set();          // Filenames only
  var stopped = false;
  var lifetime = new AbortController();
  var hero = {};
  var expiryTimer, resizeTimer;
  var gridObserver;
  var inView = new Set();
  var images = new Map();             // One social request and decoded node per photo
  var running = 0;
  var selected = null;                // Target of the latest navigation gesture
  var displayed = null;               // Owner of the visible caption and actions
  var nearby = [];
  var closeTimer, settleTimer, lastStep;

  async function privateRequest(path, options) {
    if (stopped) throw new Error('Gallery closed');
    var response = await fetch('/galleries/' + slug + '/' + path, {
      cache: 'no-store', signal: lifetime.signal, ...options
    });
    if (response.status === 410) stopGallery();
    if (stopped || !response.ok) {
      var error = new Error('Gallery request failed');
      error.status = response.status;
      throw error;
    }
    return response;
  }

  function stopGallery() {
    if (stopped) return;
    stopped = true;
    lifetime.abort();
    clearInterval(expiryTimer);
    clearTimeout(resizeTimer);
    if (gridObserver) gridObserver.disconnect();
    closeLightbox(true);
    closeDownloadAllModal();
    images.forEach(release);
    images.clear();
    inView.clear();
    release(hero);
    photos = [];
    list = [];
    document.getElementById('pgGrid').replaceChildren();
    document.getElementById('pgHeroBg').replaceChildren();
    document.getElementById('pgTitle').textContent = '';
    document.getElementById('pgToolbar').style.display = 'none';
    document.getElementById('pgEmptyFavs').style.display = 'none';
    document.getElementById('pgModalSocial').removeAttribute('href');
    document.getElementById('pgModalOriginal').removeAttribute('href');
    document.title = 'Private Gallery — Nikolai Nesterov Photography';
    showState('pgExpired');
  }

  // An already decoded image won't trigger another HTTP response. Recheck the
  // manifest on open, on return to the tab and at the end of the gallery day.
  function checkAccess() {
    if (!stopped) privateRequest('gallery.json', { method: 'HEAD' }).catch(function () {
      // A transient network failure is not evidence of expiry.
    });
  }

  function galleryDay() {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date());
  }

  /* ════════════════════════════════════════════════════════
     INIT
  ════════════════════════════════════════════════════════ */
  function init() {
    var params = new URLSearchParams(window.location.search);
    slug = params.get('g');

    if (!slug || !/^[A-Za-z0-9_-]+$/.test(slug)) {
      showState('pgNotFound');
      return;
    }

    favKey = 'nn-gallery-favs-' + slug;

    favorites = new Set(getFavs());
    privateRequest('gallery.json')
      .then(async function (res) {
        var data = await res.json();
        if (stopped) return;
        if (data.expires && res.headers.get('X-Gallery-Expiry') !== 'enforced' &&
            galleryDay() > data.expires) return stopGallery();
        if (data.expires) {
          expiryTimer = setInterval(function () {
            if (galleryDay() > data.expires) checkAccess();
          }, 60000);
        }
        document.addEventListener('visibilitychange', function () {
          if (!document.hidden) checkAccess();
        });
        renderGallery(data);
      })
      .catch(function (error) {
        if (stopped) return;
        if (error.status === 404) return showState('pgNotFound');
        var state = document.getElementById('pgNotFound');
        state.querySelector('.pg-state-title').textContent = 'Gallery temporarily unavailable';
        state.querySelector('.pg-state-sub').textContent = 'Please try again in a few minutes.';
        showState('pgNotFound');
      });
  }

  function showState(id) {
    document.getElementById('pgHero').style.display = 'none';
    ['pgLoading', 'pgNotFound', 'pgExpired'].forEach(function (s) {
      var el = document.getElementById(s);
      if (el) el.style.display = (s === id) ? 'flex' : 'none';
    });
  }

  /* ════════════════════════════════════════════════════════
     RENDER HERO + TOOLBAR + GRID
  ════════════════════════════════════════════════════════ */
  function renderGallery(data) {
    // Match legacy crop overrides without putting client links in public CSS.
    if (window.crypto && window.crypto.subtle) {
      window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(slug)).then(function (hash) {
        document.body.dataset.galleryHash = Array.from(new Uint8Array(hash), function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
      });
    }
    document.getElementById('pgLoading').style.display = 'none';
    document.getElementById('pgYear').textContent = new Date().getFullYear();

    /* Hero text */
    document.title = data.title + ' - Private Gallery';
    document.getElementById('pgTitle').textContent = data.title;

    if (data.date) {
      var d = new Date(data.date + 'T00:00:00');
      document.getElementById('pgDate').textContent =
        d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });
    }

    if (data.expires) {
      var expiryDate = new Date(data.expires + 'T00:00:00');
      var expiryEl = document.getElementById('pgExpiry');
      expiryEl.textContent = 'Expires on ' +
        expiryDate.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });
      expiryEl.style.display = 'block';
    }

    /* Toolbar — shows immediately, doesn't depend on any images */
    document.getElementById('pgToolbar').style.display = 'block';
    document.getElementById('pgDownloadAllBtn').addEventListener('click', openDownloadAllModal);
    document.getElementById('pgFavToggle').addEventListener('click', toggleFavsFilter);
    // Keep the in-memory set in sync if the same gallery is open in two tabs.
    window.addEventListener('storage', function (event) {
      if (stopped || (event.key !== null && event.key !== favKey)) return;
      favorites = new Set(getFavs());
      updateFavCount();
      if (showFavsOnly) return refreshFilteredGrid();
      photos.forEach(updateFavoriteButtons);
    });
    updateFavCount();

    /* Photos list (data only — no network requests yet) */
    photos = (data.photos || []).map(function (p, idx) {
      return {
        file: typeof p === 'string' ? p : p.file,
        idx: idx,
        _w: (typeof p === 'object' && p.w) ? p.w : null,
        _h: (typeof p === 'object' && p.h) ? p.h : null
      };
    });

    /* Show the pulsing-dot loader in the grid area right away, so
       there's visible activity below the hero while it loads. */
    document.getElementById('pgGrid').innerHTML =
      '<div class="jg-loading"><span></span><span></span><span></span></div>';

    /* Download-all modal content (no network) */
    setupDownloadAllModal(data);

    /* Resize handling */
    window.addEventListener('resize', scheduleLayout);

    /* Hero first, with the existing timeout for slow responses. */
    if (!data.hero) return buildGrid();
    var timeout = setTimeout(buildGrid, 2500);
    loadImage(hero, encodeURIComponent(data.hero), data.title, 'high').then(function () {
      if (!stopped) document.getElementById('pgHeroBg').appendChild(hero.img);
    }).catch(function () {
      release(hero);
    }).finally(function () {
      clearTimeout(timeout);
      if (!stopped && !gridObserver) buildGrid();
    });
  }

  /* ── In-memory social images, shared by the grid and the lightbox ── */
  async function loadImage(entry, path, alt, priority, photo) {
    entry.state = 'loading';
    if (!entry.url) {
      entry.controller = new AbortController();
      var response = await privateRequest(path, { signal: entry.controller.signal, priority: priority });
      var blob = await response.blob();
      if (stopped || entry.controller.signal.aborted) return;
      entry.url = URL.createObjectURL(blob);
    }
    if (photo && !shouldDecode(photo)) {
      entry.state = 'buffered';
      return;
    }
    entry.img = new Image();
    entry.img.alt = alt;
    entry.img.draggable = false;
    entry.img.src = entry.url;
    await entry.img.decode();
    entry.state = 'ready';
  }

  function release(entry) {
    if (entry.controller) entry.controller.abort();
    if (entry.img) entry.img.removeAttribute('src');
    if (entry.url) URL.revokeObjectURL(entry.url);
    entry.img = entry.url = null;
  }

  function fillTile(photo, entry) {
    if (entry.state === 'ready' && photo.tile && inView.has(photo) && photo.tile.src !== entry.url) {
      photo.tile.src = entry.url;
    }
  }

  async function loadSocial(photo) {
    var entry = images.get(photo) || {};
    images.set(photo, entry);
    running++;
    try {
      await loadImage(entry, 'social/' + encodeURIComponent(photo.file), photo.file,
        photo === selected ? 'high' : selected ? 'low' : 'auto', photo);
      if (images.get(photo) !== entry || stopped || entry.state !== 'ready') return;
      // Legacy manifests omit dimensions. Measure only photos actually in
      // demand, using the same download that will populate the grid.
      if (!photo._w || !photo._h) {
        photo._w = entry.img.naturalWidth;
        photo._h = entry.img.naturalHeight;
        scheduleLayout();
      }
    } catch (error) {
      release(entry);
      if (images.get(photo) === entry) entry.state = 'failed';
    } finally {
      running--;
      syncImages();
    }
  }

  function pixels(photo) {
    return photo._w * photo._h || 2000000;
  }

  // Fetch all five neighbors even for oversized social exports. Keep the
  // farthest ones compressed until they fit the decoded pixel budget.
  function shouldDecode(photo) {
    if (photo === selected || photo === displayed || inView.has(photo)) return true;
    var remaining = PIXEL_BUDGET;
    for (var neighbor of nearby) {
      remaining -= pixels(neighbor);
      if (neighbor === photo) return remaining >= 0;
    }
    return true; // Recent entries already passed lightboxCache's budget check.
  }

  // Only the directional window initiates work. Keep a few recent results
  // for reversals without letting a long browsing session grow the cache.
  function lightboxCache() {
    var keep = new Set(nearby);
    if (displayed) keep.add(displayed);
    var remaining = PIXEL_BUDGET;
    keep.forEach(function (photo) { remaining -= pixels(photo); });
    for (var photo of Array.from(images.keys()).reverse()) {
      if (keep.size >= MAX_CACHED || remaining <= 0) break;
      if (keep.has(photo) || inView.has(photo) || images.get(photo).state === 'failed') continue;
      if (showFavsOnly && !isFavorite(photo)) continue;
      if (pixels(photo) > remaining) continue;
      keep.add(photo);
      remaining -= pixels(photo);
    }
    return keep;
  }

  function syncImages() {
    if (stopped) return;
    var keep = selected ? lightboxCache() : inView;
    var current = images.get(selected);
    var pending = [];

    // Abort obsolete jobs first. They count against the two slots until
    // their promises settle, even during rapid reversals.
    images.forEach(function (entry, photo) {
      if (!keep.has(photo) && !inView.has(photo) && photo !== displayed) {
        images.delete(photo);
        release(entry);
      } else {
        if (entry.state === 'ready' && !shouldDecode(photo)) {
          entry.img.removeAttribute('src');
          entry.img = null;
          entry.state = 'buffered';
        }
        fillTile(photo, entry);
        if (entry.state === 'loading') pending.push(photo);
      }
    });

    if (selected) {
      if (current?.state === 'ready') displayPhoto(selected, current.img);
      else if (current?.state === 'failed') showImageError();
      else {
        if (current?.state === 'loading' || (settleTimer && !current)) return;
        // A jump can put the new selection behind two speculative requests.
        if (pending.length >= MAX_DOWNLOADS) {
          var last = pending.find(function (p) { return !nearby.includes(p); }) ||
            nearby.slice().reverse().find(function (p) { return pending.includes(p); });
          release(images.get(last));
          images.delete(last);
        }
        if (running < MAX_DOWNLOADS) loadSocial(selected);
        return;
      }
    }

    if (settleTimer) return;
    for (var photo of selected ? nearby : inView) {
      if (running >= MAX_DOWNLOADS) break;
      var entry = images.get(photo);
      if (!entry || (entry.state === 'buffered' && shouldDecode(photo))) loadSocial(photo);
    }
  }

  function scheduleLayout() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(buildGrid, 150);
  }

  function observeGrid(grid) {
    if (gridObserver) gridObserver.disconnect();
    inView.forEach(function (photo) {
      if (!photo.tile) inView.delete(photo);
      else if (images.has(photo)) fillTile(photo, images.get(photo));
    });
    gridObserver = new IntersectionObserver(function (changes, observer) {
      if (stopped || observer !== gridObserver) return;
      changes.forEach(function (change) {
        var photo = photos[Number(change.target.dataset.idx)];
        if (change.isIntersecting) inView.add(photo);
        else {
          inView.delete(photo);
          photo.tile.removeAttribute('src');
        }
      });
      syncImages();
    }, { rootMargin: '160px 0px' });
    grid.querySelectorAll('.jg-item').forEach(function (tile) { gridObserver.observe(tile); });
    if (!selected) syncImages();
  }

  /* ════════════════════════════════════════════════════════
     BUILD JUSTIFIED GRID
  ════════════════════════════════════════════════════════ */
  function buildGrid() {
    var grid = document.getElementById('pgGrid');
    var emptyFavs = document.getElementById('pgEmptyFavs');
    if (!grid || stopped) return;
    photos.forEach(function (photo) { photo.tile = null; });
    list = showFavsOnly ? photos.filter(isFavorite) : photos;

    grid.innerHTML = '';
    emptyFavs.style.display = 'none';

    if (!list.length) {
      if (showFavsOnly) emptyFavs.style.display = 'block';
      observeGrid(grid);
      return;
    }

    var containerW = grid.offsetWidth || 900;
    var rows = [];
    var rowBuf = [];
    var rowSum = 0;

    list.forEach(function (photo) {
      var ar = (photo._w && photo._h) ? (photo._w / photo._h) : 1.5;
      rowBuf.push({ photo: photo, ar: ar });
      rowSum += ar;
      var idealW = rowSum * TARGET_ROW_HEIGHT + GAP * (rowBuf.length - 1);
      if (idealW >= containerW) {
        rows.push({ items: rowBuf.slice(), sum: rowSum, last: false });
        rowBuf = []; rowSum = 0;
      }
    });
    if (rowBuf.length) rows.push({ items: rowBuf.slice(), sum: rowSum, last: true });

    rows.forEach(function (row) {
      var totalGap = GAP * (row.items.length - 1);
      var rowH;
      if (row.last) {
        rowH = TARGET_ROW_HEIGHT;
        var partialW = row.sum * TARGET_ROW_HEIGHT + totalGap;
        if (partialW >= containerW * LAST_ROW_MAX) rowH = (containerW - totalGap) / row.sum;
      } else {
        rowH = (containerW - totalGap) / row.sum;
      }

      var rowEl = document.createElement('div');
      rowEl.style.cssText = 'display:flex; gap:' + GAP + 'px; margin-bottom:' + GAP + 'px;';

      row.items.forEach(function (item) {
        var imgW = Math.floor(rowH * item.ar);
        var photo = item.photo;

        var wrap = document.createElement('div');
        wrap.className = 'jg-item';
        wrap.dataset.idx = photo.idx;
        wrap.style.cssText =
          'position:relative; overflow:hidden; cursor:zoom-in; flex-shrink:0;' +
          'width:' + imgW + 'px; height:' + Math.floor(rowH) + 'px; background:var(--surface);';

        var img = document.createElement('img');
        photo.tile = img;
        img.alt = photo.file;
        img.draggable = false;
        img.style.cssText =
          'width:100%; height:100%; object-fit:cover; display:block;' +
          'transition:transform 0.55s cubic-bezier(0.25,0.46,0.45,0.94), filter 0.4s;' +
          '-webkit-user-drag:none; user-select:none; pointer-events:none;';

        /* Hover action icons: favorite + download */
        var actions = document.createElement('div');
        actions.className = 'pg-item-actions';
        actions.innerHTML =
          '<button class="pg-item-btn pg-fav-btn' + (isFavorite(photo) ? ' active' : '') + '" ' +
            'title="Save to favorites">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">' +
              '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/>' +
            '</svg></button>' +
          '<button class="pg-item-btn pg-grid-download-btn" title="Download">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">' +
              '<path d="M12 3v13m0 0-4-4m4 4 4-4M4 21h16"/>' +
            '</svg></button>';

        var downloadMenu = document.createElement('div');
        downloadMenu.className = 'pg-grid-download-menu';
        downloadMenu.innerHTML =
          '<button data-type="social">Social Media</button>' +
          '<button data-type="original">Original Resolution</button>';

        markFavorite(actions.querySelector('.pg-fav-btn'), isFavorite(photo));
        wrap.appendChild(img);
        wrap.appendChild(actions);
        wrap.appendChild(downloadMenu);
        wrap.querySelectorAll('button').forEach(function (button) {
          button.dataset.file = photo.file;
        });
        rowEl.appendChild(wrap);
      });

      grid.appendChild(rowEl);
    });
    observeGrid(grid);
  }

  /* ════════════════════════════════════════════════════════
     HOVER (delegated)
  ════════════════════════════════════════════════════════ */
  document.addEventListener('mouseover', function (e) {
    var item = e.target.closest('.jg-item');
    if (!item) return;
    var img = item.querySelector('img');
    if (img) { img.style.transform = 'scale(1.04)'; img.style.filter = 'brightness(0.65)'; }
  });
  document.addEventListener('mouseout', function (e) {
    var item = e.target.closest('.jg-item');
    if (!item || item.contains(e.relatedTarget)) return;
    var img = item.querySelector('img');
    if (img) { img.style.transform = 'scale(1)'; img.style.filter = 'brightness(1)'; }
  });

  /* Disable right-click on gallery images */
  document.addEventListener('contextmenu', function (e) {
    if (e.target.closest('.jg-item, .lb-img-wrap')) e.preventDefault();
  });

  /* ════════════════════════════════════════════════════════
     GRID CLICK HANDLING (favorite / download menu / open lightbox)
  ════════════════════════════════════════════════════════ */
  document.addEventListener('click', function (e) {

    /* Favorite toggle */
    var favBtn = e.target.closest('.pg-fav-btn');
    if (favBtn) {
      e.stopPropagation();
      toggleFavorite(favBtn.dataset.file);
      return;
    }

    /* Grid download icon → open small menu */
    var dlBtn = e.target.closest('.pg-grid-download-btn');
    if (dlBtn) {
      e.stopPropagation();
      var menu = dlBtn.closest('.jg-item').querySelector('.pg-grid-download-menu');
      document.querySelectorAll('.pg-grid-download-menu.open').forEach(function (m) {
        if (m !== menu) m.classList.remove('open');
      });
      menu.classList.toggle('open');
      return;
    }

    /* Grid download menu option */
    var dlOption = e.target.closest('.pg-grid-download-menu button');
    if (dlOption) {
      e.stopPropagation();
      downloadPhoto(dlOption.dataset.file, dlOption.dataset.type);
      dlOption.closest('.pg-grid-download-menu').classList.remove('open');
      return;
    }

    /* Click elsewhere closes any open grid menu */
    if (!e.target.closest('.pg-grid-download-menu')) {
      document.querySelectorAll('.pg-grid-download-menu.open').forEach(function (m) {
        m.classList.remove('open');
      });
    }

    /* Open lightbox */
    var item = e.target.closest('.jg-item');
    if (item) {
      openLightbox(parseInt(item.dataset.idx, 10));
    }
  });

  /* ════════════════════════════════════════════════════════
     FAVORITES (localStorage)
  ════════════════════════════════════════════════════════ */
  function getFavs() {
    try {
      var files = JSON.parse(localStorage.getItem(favKey) || '[]');
      return Array.isArray(files) ? files : [];
    } catch (e) { return []; }
  }
  function isFavorite(photo) {
    return favorites.has(photo.file);
  }

  function markFavorite(button, active) {
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active);
  }

  function toggleFavorite(file) {
    if (stopped) return;
    var removing = favorites.has(file);
    if (removing) favorites.delete(file);
    else favorites.add(file);
    try { localStorage.setItem(favKey, JSON.stringify(Array.from(favorites))); } catch (e) {}
    updateFavCount();

    if (showFavsOnly) return refreshFilteredGrid();
    var photo = photos.find(function (p) { return p.file === file; });
    if (photo) updateFavoriteButtons(photo);
  }

  function updateFavoriteButtons(photo) {
    var active = isFavorite(photo);
    if (displayed === photo) markFavorite(lbFavBtn, active);
    if (photo.tile) markFavorite(photo.tile.parentNode.querySelector('.pg-fav-btn'), active);
  }

  function refreshFilteredGrid() {
    // Remove the photo the visitor was actually viewing, even if a newer
    // navigation target is still downloading.
    var previous = displayed || selected;
    var index = list.indexOf(previous);
    buildGrid();
    if (!selected) return;
    if (!list.length) return closeLightbox(true);
    var retained = list.indexOf(previous);
    if (displayed) {
      markFavorite(lbFavBtn, retained >= 0);
      lbFavBtn.disabled = lbDlBtn.disabled = retained < 0;
      if (retained >= 0) lbCounter.textContent = (retained + 1) + ' / ' + list.length;
    }
    selectPhoto(retained >= 0 ? retained : Math.max(0, Math.min(index, list.length - 1)), 1);
  }

  function updateFavCount() {
    var el = document.getElementById('pgFavCount');
    el.textContent = favorites.size || '';
  }

  function toggleFavsFilter() {
    if (stopped) return;
    if (selected) closeLightbox(true);
    showFavsOnly = !showFavsOnly;
    markFavorite(document.getElementById('pgFavToggle'), showFavsOnly);
    buildGrid();
  }

  /* Check expiry only on an explicit download. Keep large files and ZIPs
     streaming through the browser's normal attachment handling. */
  async function download(path, file) {
    if (stopped) return;
    try {
      await privateRequest(path, { method: 'HEAD' });
      if (stopped) return;
      var a = document.createElement('a');
      a.href = '/galleries/' + slug + '/' + path;
      a.download = file;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (error) {
      if (!stopped) window.alert('Download unavailable. Please try again.');
    }
  }

  function downloadPhoto(file, type) {
    var folder = type === 'original' ? 'original' : 'social';
    download(folder + '/' + encodeURIComponent(file) + '?download=1', file);
  }

  /* ════════════════════════════════════════════════════════
     DOWNLOAD ALL MODAL
  ════════════════════════════════════════════════════════ */
  function setupDownloadAllModal(data) {
    var socialLink = document.getElementById('pgModalSocial');
    var originalLink = document.getElementById('pgModalOriginal');

    [socialLink, originalLink].forEach(function (link, index) {
      var file = index ? 'original-all.zip' : 'social-all.zip';
      link.href = '/galleries/' + slug + '/downloads/' + file;
      link.addEventListener('click', function (e) {
        e.preventDefault();
        download('downloads/' + file, file);
      });
    });

    var counts = data.counts || {};
    var sizes  = data.sizes  || {};

    document.getElementById('pgModalSocialMeta').textContent =
      (counts.social || photos.length) + ' photos · ' + (sizes.socialZip || '—');
    document.getElementById('pgModalOriginalMeta').textContent =
      (counts.original || photos.length) + ' photos · ' + (sizes.originalZip || '—');
  }

  function openDownloadAllModal() {
    if (stopped) return;
    document.getElementById('pgModalOverlay').classList.add('open');
  }
  function closeDownloadAllModal() {
    document.getElementById('pgModalOverlay').classList.remove('open');
  }
  document.getElementById('pgModalClose').addEventListener('click', closeDownloadAllModal);
  document.getElementById('pgModalOverlay').addEventListener('click', function (e) {
    if (e.target.id === 'pgModalOverlay') closeDownloadAllModal();
  });

  /* ════════════════════════════════════════════════════════
     LIGHTBOX
  ════════════════════════════════════════════════════════ */
  var lb          = document.getElementById('lightbox');
  var frame       = document.getElementById('pgLbFrame');
  var lbError     = document.getElementById('pgLbError');
  var lbTitle     = document.getElementById('lbTitle');
  var lbCounter   = document.getElementById('lbCounter');
  var lbFavBtn    = document.getElementById('pgLbFav');
  var lbDlBtn     = document.getElementById('pgLbDownload');
  var lbDlMenu    = document.getElementById('pgLbDownloadMenu');
  var lbWrap      = lb ? lb.querySelector('.lb-img-wrap') : null;

  var zoomCtrl = (window.NNLightboxZoom && lbWrap)
    ? window.NNLightboxZoom.attach(frame, lbWrap, {
        onZoomChange: function (isZoomed) {
          lb.classList.toggle('zoomed-in', isZoomed);
        }
      })
    : { isZoomed: function () { return false; }, reset: function () {}, onImageChange: function () {} };

  function openLightbox(photoIdx) {
    var index = list.indexOf(photos[photoIdx]);
    if (stopped || index < 0) return;
    clearTimeout(closeTimer);
    clearDisplay();
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
    checkAccess();
    selectPhoto(index, 1);
  }

  function clearDisplay() {
    displayed = null;
    frame.replaceChildren();
    lbTitle.textContent = lbCounter.textContent = '';
    delete lbFavBtn.dataset.file;
    delete lbDlBtn.dataset.file;
    markFavorite(lbFavBtn, false);
    lbFavBtn.disabled = lbDlBtn.disabled = true;
    lb.removeAttribute('aria-busy');
    lbError.hidden = true;
  }

  function closeLightbox(immediate) {
    clearTimeout(settleTimer);
    settleTimer = lastStep = null;
    selected = null;
    nearby = [];
    lb.classList.remove('open');
    document.body.style.overflow = '';
    lbDlMenu.classList.remove('open');
    zoomCtrl.reset();
    clearTimeout(closeTimer);
    if (immediate === true) clearDisplay();
    else closeTimer = setTimeout(function () {
      clearDisplay();
      syncImages();
    }, 350);
    syncImages();
  }

  function selectPhoto(index, direction) {
    if (!list.length || stopped) return;
    // During a key repeat or a burst of taps, paint cache hits immediately
    // but let the selection settle before requesting photos it may skip.
    var now = performance.now();
    clearTimeout(settleTimer);
    settleTimer = null;
    if (lastStep && now - lastStep < 60) {
      settleTimer = setTimeout(function () {
        settleTimer = null;
        syncImages();
      }, 60);
    }
    lastStep = now;
    selected = list[index];
    lbDlMenu.classList.remove('open');
    lbError.hidden = true;
    lb.setAttribute('aria-busy', 'true');
    if (!displayed) {
      var spinner = document.createElement('div');
      spinner.className = 'pg-spinner';
      frame.replaceChildren(spinner);
    }

    // Phase 2C's directional window. Avoid duplicate slots in short lists.
    nearby = [];
    for (var offset of [0, 1, -1, 2, 3, -2]) {
      var pos = (index + direction * offset + list.length) % list.length;
      var photo = list[pos];
      if (!nearby.includes(photo)) nearby.push(photo);
    }
    var entry = images.get(selected);
    if (entry) {
      images.delete(selected);
      if (entry.state !== 'failed') images.set(selected, entry); // Most recently used
    }
    syncImages();
  }

  // Commit the decoded pixels, caption and action targets together. While a
  // request is pending, the previous frame stays interactive under its own name.
  function displayPhoto(photo, img) {
    lb.removeAttribute('aria-busy');
    if (displayed === photo) return;
    zoomCtrl.reset();
    displayed = photo;
    img.id = 'lbImg';
    frame.replaceChildren(img);
    lbTitle.textContent = photo.file;
    lbCounter.textContent = (list.indexOf(photo) + 1) + ' / ' + list.length;
    lbFavBtn.dataset.file = lbDlBtn.dataset.file = photo.file;
    lbFavBtn.disabled = lbDlBtn.disabled = false;
    markFavorite(lbFavBtn, isFavorite(photo));
    lbDlMenu.classList.remove('open');
    zoomCtrl.onImageChange();
  }

  function showImageError() {
    lb.removeAttribute('aria-busy');
    if (!displayed) frame.replaceChildren();
    lbError.hidden = false;
  }

  function step(direction) {
    if (!selected || stopped || !list.length) return;
    selectPhoto((list.indexOf(selected) + direction + list.length) % list.length, direction);
  }
  function prev() { step(-1); }
  function next() { step(1); }

  document.getElementById('lbClose').addEventListener('click', closeLightbox);
  document.getElementById('lbPrev').addEventListener('click', function (e) { e.stopPropagation(); prev(); });
  document.getElementById('lbNext').addEventListener('click', function (e) { e.stopPropagation(); next(); });
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLightbox(); });

  lbFavBtn.addEventListener('click', function () {
    if (selected && displayed && !lbFavBtn.disabled) toggleFavorite(displayed.file);
  });

  lbDlBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (selected && displayed && !lbDlBtn.disabled) lbDlMenu.classList.toggle('open');
  });
  lbDlMenu.addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn || !selected || !displayed || lbDlBtn.disabled || !lbDlMenu.classList.contains('open')) return;
    downloadPhoto(displayed.file, btn.dataset.type);
    lbDlMenu.classList.remove('open');
  });

  document.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape')     closeLightbox();
    if (e.key === 'ArrowLeft')  prev();
    if (e.key === 'ArrowRight') next();
  });

  var touchStartX = 0;
  lb.addEventListener('touchstart', function (e) { touchStartX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) { dx < 0 ? next() : prev(); }
  }, { passive: true });

  /* ════════════════════════════════════════════════════════
     GO
  ════════════════════════════════════════════════════════ */
  window.addEventListener('pagehide', stopGallery);
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) location.reload();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
