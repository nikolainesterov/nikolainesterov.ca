/* ─── gallery.js ───────────────────────────────────────────
   Photography gallery: data, category rendering, lightbox

   HOW TO ADD PHOTOS
   ─────────────────
   1. Copy your image file into the appropriate folder:
      images/gallery/landscape/  (or the matching category folder)

   2. Add an entry to GALLERY_DATA below in the correct category:
      { src: 'images/gallery/landscape/my-photo.jpg',
        title: 'My Photo Title',
        caption: 'Place, AB' }

   3. Save this file and run from the site root: npm run images
      Include the generated js/gallery-thumbnails.js and WebPs with the originals.
──────────────────────────────────────────────────────────── */

/* ═══════════════════════════════════════════════════════════
   GALLERY DATA — edit this section to manage your photos
═══════════════════════════════════════════════════════════ */
var GALLERY_DATA = {

  landscape: {
    title: 'Landscape',
    description: 'The wilderness of the Canadian west and beyond — mountains, prairies, and open sky.',
    photos: [
      // ADD LANDSCAPE PHOTOS HERE
      // Example:
      // { src: 'images/gallery/landscape/rockies.jpg', title: 'Canadian Rockies', caption: 'Banff, AB' },
      // { src: 'images/gallery/landscape/bow-valley.jpg', title: 'Bow Valley Sunset', caption: 'Canmore, AB' },
      { src: 'images/gallery/landscape/Galactic Tides.JPG', title: 'Galactic Tides', caption: "Quidi Vidi, St. John's, Newfoundland" },
      { src: 'images/gallery/landscape/Silver Cascade.JPG', title: 'Silver Cascade', caption: "Johnston Canyon, Banff" },
      { src: 'images/gallery/landscape/Branches of the Infinite.JPG', title: 'Branches of the Infinite', caption: "Orford, Québéc" },
      { src: 'images/gallery/landscape/Snow and Starlit Fire.JPG', title: 'Snow and Starlit Fire', caption: "Orford, Québéc" },
      { src: 'images/gallery/landscape/Sunset Waves on the Rocks.JPG', title: 'Sunset Waves on the Rocks', caption: "Los Arcos, Puerto Vallarta, Mexico" },
      { src: 'images/gallery/landscape/Celestial Harvest.JPG', title: 'Celestial Harvest', caption: "Pincher Creek, Alberta" },
      { src: 'images/gallery/landscape/Twilight Whispers.JPG', title: 'Twilight Whispers', caption: "Nakusp, British Columbia" },
      { src: 'images/gallery/landscape/Waterton.JPG', title: 'Waterton', caption: "Waterton, Alberta" },
      { src: 'images/gallery/landscape/The Tree of Life.JPG', title: 'The Tree of Life', caption: "Alberta" },
      { src: 'images/gallery/landscape/_J8A5115.JPG', title: '_J8A5115', caption: "Newfoundland" },
      { src: 'images/gallery/landscape/_J8A7547.JPG', title: 'Giant Steps', caption: "Paradise Valley, Alberta" },
      { src: 'images/gallery/landscape/The Vein of Fire.JPG', title: 'The Vein of Fire', caption: "Johnston Canyon, Banff" },
      { src: 'images/gallery/landscape/_J8A7564.JPG', title: '_J8A7564', caption: "Paradise Valley, Alberta" },
      { src: 'images/gallery/landscape/Sunset at Quidi Vidi.JPG', title: 'Sunset at Quidi Vidi', caption: "Quidi Vidi, St. John's, Newfoundland" },
      { src: 'images/gallery/landscape/_J8A0032.JPG', title: '_J8A0032', caption: "Mont Mégantic, Québéc" },
      { src: 'images/gallery/landscape/Fading into Mist.JPG', title: 'Fading into Mist', caption: "Kootenay National Park, BC"},
      { src: 'images/gallery/landscape/Grotto Mountain.JPG', title: 'Grotto Mountain', caption: "Cammore" },
      { src: 'images/gallery/landscape/Peyto Lake.JPG', title: 'Peyto Lake', caption: "Icefields Parkway" },
      { src: 'images/gallery/landscape/_J8A5283.JPG', title: '_J8A5283', caption: "St. Vincent's Beach, Newfoundland" },
      { src: 'images/gallery/landscape/Where Silence Rests.JPG', title: 'Where Silence Rests', caption: "Trinity Bay, Newfoundland" },
      { src: 'images/gallery/landscape/Stormwatch.JPG', title: 'Stormwatch', caption: "Trinity Bay, Newfoundland" },
      { src: 'images/gallery/landscape/The Enchanted Grove.JPG', title: 'The Enchanted Grove', caption: "Orford, Québéc" },
      { src: 'images/gallery/landscape/Endless Journey.JPG', title: 'Endless Journey', caption: "Canadian Pacific Railway" },
      { src: 'images/gallery/landscape/Mt_Assiniboine.JPG', title: 'Maginificent Mt. Assiniboine', caption: "Canadian Rockies" },





    ]
  },

  astrophotography: {
    title: 'Astro',
    description: 'Looking upward into deep time — capturing the stillness, motion, and vastness of the universe above.',
    photos: [
      { src: 'images/gallery/astro/Our Moon.JPG', title: "Our Moon", caption: "Space"},
      { src: 'images/gallery/astro/The Orion Nebula.JPG', title: "The Orion Nebula (M42)", caption: "Deep Space"},
      { src: 'images/gallery/astro/Lunar Eclipse.JPG', title: "Lunar Exlipse", caption: "August 27, 2026"},
    ]
  },

  wildlife: {
    title: 'Wildlife',
    description: 'Life in its untamed rhythm — quiet encounters, instinct, and the presence of animals in the wild.',
    photos: [
      { src: "images/gallery/wildlife/Stellar's Jay.JPG", title: "Stellar's Jay", caption: "Lake Louise, "},
      { src: 'images/gallery/wildlife/Stout.JPG', title: "Eurasian Ermine (Stoat)", caption: ""},
      { src: 'images/gallery/wildlife/Northern Flicker.JPG', title: "Northern Flicker", caption: ""},
      { src: 'images/gallery/wildlife/Baby Bunny.JPG', title: "Baby Bunny", caption: ""},
      { src: 'images/gallery/wildlife/Mallard.JPG', title: "Mallard", caption: ""},
      { src: 'images/gallery/wildlife/Yellow-headed Blackbird.JPG', title: "Yellow-headed Blackbird", caption: ""},
      { src: 'images/gallery/wildlife/Cedar Waxwing.JPG', title: "Cedar Waxwing", caption: ""},



    ]
  },

  portrait: {
    title: 'Portrait',
    description: 'Faces and stories — candid and composed portraits.',
    photos: [
      { src: 'images/gallery/portrait/My Grandmother.jpg', title: 'My Grandmother', caption: "Margarita Nikolaevna Beliaeva" },
      { src: 'images/gallery/portrait/Jerry 1.JPG', title: 'Jerry Liao', caption: "" },
      { src: 'images/gallery/portrait/Nikolai Portrait-4.JPG', title: 'Nikolai Nesterov', caption: "Self Portrait" },
      { src: 'images/gallery/portrait/Jerry 2.JPG', title: 'Jerry Liao', caption: "" },
      { src: 'images/gallery/portrait/Oksana Yaremchuk.JPG', title: 'Oksana Yaremchuk', caption: "" },
      { src: 'images/gallery/portrait/Nikolai Portrait-6.JPG', title: 'Nikolai Nesterov', caption: "Self Portrait" },
      { src: 'images/gallery/portrait/Tatiana.JPG', title: 'Tatiana', caption: "" },
      { src: 'images/about/portrait.jpg', title: 'Nikolai Nesterov', caption: "Self Portrait" },
      { src: 'images/gallery/portrait/Nikolai Portrait-1.JPG', title: 'Nikolai Nesterov', caption: "Self Portrait" },
      { src: 'images/gallery/portrait/Nikolai Portrait-2.JPG', title: 'Nikolai Nesterov', caption: "Self Portrait" },
      { src: 'images/gallery/portrait/Nikolai Portrait-5.JPG', title: 'Nikolai Nesterov', caption: "Self Portrait" },
    ]
  },

  closeup: {
    title: 'Close-up',
    description: 'Details often overlooked — texture, form, and small moments seen at intimate range.',
    photos: [
      { src: 'images/gallery/close-up/A Fragile Coexistence.JPG', title: 'A Fragile Coexistence', caption: "Alberta" },

    ]
  },

  concert: {
    title: 'Concert',
    description: 'Music captured in performance — the energy and intimacy of live concerts.',
    photos: [
      // ADD CONCERT PHOTOS HERE
    ]
  },

  urban: {
    title: 'Urban',
    description: 'City geometry, light, and movement.',
    photos: [
      { src: 'images/gallery/urban/_J8A2778.JPG', title: "_J8A2778", caption: "Magog, Québéc"},
    ]
  },
};
/* ═══════════════════════════════════════════════════════════
   END OF DATA SECTION
═══════════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════════
   GALLERY ENGINE (Justified Gallery)
═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  // The local thumbnail builder reads the exact same ordered list as the browser.
  if (typeof document === 'undefined') {
    module.exports = GALLERY_DATA;
    return;
  }
 
  /* ── Layout config ── */
  var TARGET_ROW_HEIGHT = 280;  // ideal row height in px
  var GAP               = 6;    // gap between images in px
  var LAST_ROW_MAX      = 0.75; // justify last row if it fills > 75% width
 
  /* ── State ── */
  var currentPhotos = [];
  var currentIndex  = 0;
 
  var activeKey;
  var gridWidth;
  var thumbnails = window.GALLERY_THUMBNAILS || {};
  var imageObserver;

  // A replacement keeps its filename but gets a fresh browser cache key.
  function originalUrl(photo) {
    var meta = thumbnails[photo.src];
    return meta ? photo.src + '?v=' + meta.id : photo.src;
  }

  // Only the current panel can start requests. Defer even setting srcset until
  // a tile approaches the viewport, since native lazy loading can fetch far ahead.
  function requestImage(img, visible) {
    var tile = img.parentElement;
    var photo = currentPhotos[tile.dataset.idx];
    var meta = thumbnails[photo.src];
    img.loading = visible ? 'eager' : 'lazy';
    img.fetchPriority = visible ? 'high' : 'auto';
    if (!meta) {
      // Allow new entries to be previewed before running the generator.
      img.src = photo.src;
      return;
    }

    var base = 'images/gallery/thumbnails/' + meta.id + '-';
    img.srcset = meta.widths.map(function (width) {
      return base + width + '.webp ' + width + 'w';
    }).join(', ');
    img.src = base + meta.widths[0] + '.webp';
  }

  function loadGrid(grid) {
    if ('IntersectionObserver' in window) {
      imageObserver = new IntersectionObserver(function (entries, observer) {
        if (observer !== imageObserver) return;
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          requestImage(entry.target, false);
        });
      }, { rootMargin: '240px 0px' });
    }

    // Measure the finished layout once. On phones each tile spans the column,
    // while desktop widths depend on the other aspect ratios in its row.
    var images = Array.from(grid.querySelectorAll('.jg-item img'));
    var rects = images.map(function (img) { return img.getBoundingClientRect(); });
    images.forEach(function (img, i) {
      var rect = rects[i];
      var visible = rect.top < window.innerHeight && rect.bottom > 0;
      var ratio = img.getAttribute('width') / img.getAttribute('height');
      img.sizes = Math.ceil(Math.max(rect.width, rect.height * ratio)) + 'px';
      if (visible || !imageObserver) requestImage(img, visible);
      else imageObserver.observe(img);
    });
  }

  /* ════════════════════════════════════════════════════════
     BUILD NAVIGATION + PANELS
  ════════════════════════════════════════════════════════ */
  function buildNav() {
    var navEl    = document.getElementById('photoCatNav');
    var panelsEl = document.getElementById('galleryPanels');
    if (!navEl || !panelsEl) return;
 
    var keys = Object.keys(GALLERY_DATA);
    if (!keys.length) return;
 
    keys.forEach(function (key, i) {
      var cat   = GALLERY_DATA[key];
      var count = cat.photos.length;
 
      /* Nav button */
      var btn = document.createElement('button');
      btn.className   = 'cat-btn' + (i === 0 ? ' active' : '');
      btn.dataset.cat = key;
      btn.innerHTML   = cat.title +
        '<span class="cat-count">' + (count || '') + '</span>';
      btn.addEventListener('click', function () {
        document.querySelectorAll('.cat-btn').forEach(function (b) {
          b.classList.remove('active');
        });
        btn.classList.add('active');
        showPanel(key);
      });
      navEl.appendChild(btn);
 
      /* Panel shell */
      var panel = document.createElement('div');
      panel.className = 'gallery-panel' + (i === 0 ? ' active' : '');
      panel.id        = 'panel-' + key;
      panel.innerHTML =
        '<div class="gallery-panel-intro">' +
          '<h2 class="gallery-panel-title">' + cat.title + '</h2>' +
          '<p class="gallery-panel-desc">' + (cat.description || '') + '</p>' +
        '</div>' +
        '<div class="justified-grid" id="jgrid-' + key + '">' +
          /* Keep the existing pulse while the first thumbnails load. */
          '<div class="jg-loading">' +
            '<span></span><span></span><span></span>' +
          '</div>' +
        '</div>';
      panelsEl.appendChild(panel);
    });

    showPanel(keys[0]);

    /* Re-layout on window resize */
    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var grid = document.getElementById('jgrid-' + activeKey);
        if (grid.offsetWidth !== gridWidth) buildGrid(activeKey, currentPhotos);
      }, 150);
    });
  }
 
  /* ════════════════════════════════════════════════════════
     BUILD A JUSTIFIED GRID
  ════════════════════════════════════════════════════════ */
  function buildGrid(key, photos) {
    var grid = document.getElementById('jgrid-' + key);
    if (!grid) return;
    if (imageObserver) imageObserver.disconnect();
    imageObserver = null;
    gridWidth = grid.offsetWidth;
 
    if (!photos.length) {
      grid.innerHTML =
        '<div class="gallery-empty">' +
          '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1">' +
            '<rect x="6" y="10" width="36" height="28" rx="2"/>' +
            '<circle cx="18" cy="22" r="4"/>' +
            '<path d="M6 32l9-8 6 6 6-6 9 8"/>' +
          '</svg>' +
          '<p>Photos coming soon.</p>' +
        '</div>';
      return;
    }
 
    var containerW = gridWidth || grid.parentElement.offsetWidth || 900;
 
    /* ── Greedy row packing ── */
    var rows   = [];
    var rowBuf = [];
    var rowSum = 0;
 
    photos.forEach(function (photo, idx) {
      var meta = thumbnails[photo.src];
      var ar = meta ? meta.width / meta.height : 1.5;
      rowBuf.push({ photo: photo, ar: ar, idx: idx });
      rowSum += ar;
 
      var idealW = rowSum * TARGET_ROW_HEIGHT + GAP * (rowBuf.length - 1);
      if (idealW >= containerW) {
        rows.push({ items: rowBuf.slice(), sum: rowSum, last: false });
        rowBuf = [];
        rowSum = 0;
      }
    });
    if (rowBuf.length) {
      rows.push({ items: rowBuf.slice(), sum: rowSum, last: true });
    }
 
    /* ── Render rows ── */
    var spinner = grid.querySelector('.jg-loading');
    grid.innerHTML = '';
    function hideSpinner() {
      if (spinner) { spinner.remove(); spinner = null; }
    }
    if (spinner) {
      grid.style.position = 'relative';
      spinner.style.cssText = 'position:absolute;inset:0 0 auto;z-index:1;pointer-events:none;';
      grid.appendChild(spinner);
    }
 
    rows.forEach(function (row) {
      var totalGap = GAP * (row.items.length - 1);
      var rowH;
 
      if (row.last) {
        rowH = TARGET_ROW_HEIGHT;
        var partialW = row.sum * TARGET_ROW_HEIGHT + totalGap;
        if (partialW >= containerW * LAST_ROW_MAX) {
          rowH = (containerW - totalGap) / row.sum;
        }
      } else {
        rowH = (containerW - totalGap) / row.sum;
      }
 
      var rowEl = document.createElement('div');
      rowEl.style.cssText =
        'display:flex; gap:' + GAP + 'px; margin-bottom:' + GAP + 'px;';
 
      row.items.forEach(function (item) {
        var imgW = Math.floor(rowH * item.ar);
 
        var wrap = document.createElement('div');
        wrap.className        = 'jg-item';
        wrap.dataset.idx      = item.idx;
        wrap.dataset.category = key;
        wrap.style.cssText =
          'position:relative; overflow:hidden; cursor:zoom-in; flex-shrink:0;' +
          'width:' + imgW + 'px; height:' + Math.floor(rowH) + 'px;' +
          'background:var(--surface);';
 
        var img = document.createElement('img');
        var meta = thumbnails[item.photo.src];
        img.width = meta ? meta.width : 3;
        img.height = meta ? meta.height : 2;
        img.alt       = item.photo.title || '';
        img.draggable = false;
        img.style.cssText =
          'width:100%; height:100%; object-fit:cover; display:block;' +
          'transition:transform 0.55s cubic-bezier(0.25,0.46,0.45,0.94), filter 0.4s;' +
          '-webkit-user-drag:none; user-select:none; pointer-events:none;';
 
        // Keep the same aspect ratio before and after decoding rounded WebP sizes.
        img.style.aspectRatio = img.width + ' / ' + img.height;
        img.addEventListener('load', hideSpinner, { once: true });
        img.addEventListener('error', function () {
          if (img.hasAttribute('srcset') && wrap.isConnected) {
            img.src = originalUrl(item.photo);
            img.removeAttribute('srcset');
            return;
          }
          hideSpinner();
          wrap.innerHTML =
            '<div style="width:100%;height:100%;display:flex;align-items:center;' +
            'justify-content:center;">' +
              '<svg width="28" viewBox="0 0 48 48" fill="none" stroke="#c9a96e" stroke-width="0.8">' +
                '<rect x="6" y="10" width="36" height="28" rx="2"/>' +
                '<circle cx="18" cy="22" r="4"/><path d="M6 32l9-8 6 6 6-6 9 8"/>' +
              '</svg></div>';
        });
 
        /* Overlay */
        var overlay = document.createElement('div');
        overlay.style.cssText =
          'position:absolute; inset:0; pointer-events:none;' +
          'display:flex; flex-direction:column; justify-content:flex-end; padding:0.9rem;' +
          'background:linear-gradient(0deg,rgba(0,0,0,0.72) 0%,transparent 55%);' +
          'opacity:0; transform:translateY(6px);' +
          'transition:opacity 0.3s, transform 0.3s;';
        overlay.innerHTML =
          '<div class="masonry-title">' + (item.photo.title    || '') + '</div>' +
          '<div class="masonry-sub">'   + (item.photo.caption || '') + '</div>';
 
        /* Zoom icon */
        var zoom = document.createElement('div');
        zoom.style.cssText =
          'position:absolute; top:0.65rem; right:0.65rem; pointer-events:none;' +
          'width:26px; height:26px;' +
          'border:1px solid rgba(255,255,255,0.28);' +
          'display:flex; align-items:center; justify-content:center;' +
          'opacity:0; transition:opacity 0.3s;';
        zoom.innerHTML =
          '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.5" ' +
          'style="width:11px;">' +
            '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>' +
          '</svg>';
 
        wrap.appendChild(img);
        wrap.appendChild(overlay);
        wrap.appendChild(zoom);
        rowEl.appendChild(wrap);
      });
 
      grid.appendChild(rowEl);
    });
    loadGrid(grid);
  }
 
  /* ════════════════════════════════════════════════════════
     PANEL SWITCHING
  ════════════════════════════════════════════════════════ */
  function showPanel(key) {
    if (key === activeKey) return;
    if (lb && lb.classList.contains('open')) closeLightbox();
    if (activeKey) {
      document.getElementById('panel-' + activeKey).classList.remove('active');
      document.getElementById('jgrid-' + activeKey).replaceChildren();
    }
    activeKey = key;
    var panel = document.getElementById('panel-' + key);
    if (panel) {
      panel.classList.add('active');
      currentPhotos = GALLERY_DATA[key].photos;
      buildGrid(key, currentPhotos);
    }
  }
 
  /* ════════════════════════════════════════════════════════
     HOVER (event delegation — no per-element listeners)
  ════════════════════════════════════════════════════════ */
  document.addEventListener('mouseover', function (e) {
    var item = e.target.closest('.jg-item');
    if (!item) return;
    var img = item.querySelector('img');
    var ov  = item.children[1];
    var zm  = item.children[2];
    if (img) { img.style.transform = 'scale(1.04)'; img.style.filter = 'brightness(0.6)'; }
    if (ov)  { ov.style.opacity = '1';  ov.style.transform = 'translateY(0)'; }
    if (zm)  { zm.style.opacity = '1'; }
  });
 
  document.addEventListener('mouseout', function (e) {
    var item = e.target.closest('.jg-item');
    if (!item || item.contains(e.relatedTarget)) return;
    var img = item.querySelector('img');
    var ov  = item.children[1];
    var zm  = item.children[2];
    if (img) { img.style.transform = 'scale(1)'; img.style.filter = 'brightness(1)'; }
    if (ov)  { ov.style.opacity = '0';  ov.style.transform = 'translateY(6px)'; }
    if (zm)  { zm.style.opacity = '0'; }
  });
 
  /* ════════════════════════════════════════════════════════
     DISABLE RIGHT-CLICK SAVE
  ════════════════════════════════════════════════════════ */
  document.addEventListener('contextmenu', function (e) {
    if (e.target.closest('.jg-item, .lb-img-wrap')) {
      e.preventDefault();
    }
  });
 
  /* ════════════════════════════════════════════════════════
     LIGHTBOX
  ════════════════════════════════════════════════════════ */
  var lb        = document.getElementById('lightbox');
  var lbFrame   = document.getElementById('lbFrame');
  var lbTitle   = document.getElementById('lbTitle');
  var lbMeta    = document.getElementById('lbMeta');
  var lbCounter = document.getElementById('lbCounter');
  var lbWrap    = lb ? lb.querySelector('.lb-img-wrap') : null;

  var zoomCtrl = (window.NNLightboxZoom && lbWrap)
    ? window.NNLightboxZoom.attach(lbFrame, lbWrap, {
        onZoomChange: function (isZoomed) {
          lb.classList.toggle('zoomed-in', isZoomed);
        }
      })
    : { isZoomed: function () { return false; }, reset: function () {}, onImageChange: function () {} };
 
  document.addEventListener('click', function (e) {
    var item = e.target.closest('.jg-item');
    if (!item) return;
    var key = item.dataset.category;
    var idx = parseInt(item.dataset.idx, 10);
    if (key && GALLERY_DATA[key]) {
      currentPhotos = GALLERY_DATA[key].photos;
      openLightbox(idx);
    }
  });
 
  // The front of this bounded list is the selection. Keep the actual Image
  // nodes so revisiting a decoded original never assigns its protected URL again.
  var nearby = [];
  var displayed = null;
  var preloadTimer, releaseTimer, closeTimer;
  var pixelBudget = 16 * 1024 * 1024; // ~64 MiB RGBA, except for a larger selection

  function openLightbox(idx) {
    if (!lb || !currentPhotos.length) return;
    clearTimeout(closeTimer);
    clearTimeout(releaseTimer);
    // A fast reopen can interrupt the previous close animation.
    lbFrame.replaceChildren();
    displayed = null;
    currentIndex = idx;
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
    updateLightbox(0);
  }

  function cancel(entry, kind) {
    var job = entry[kind];
    if (job && !job.ready && !job.failed && !job.grid) job.img.removeAttribute('src');
    entry[kind] = null;
  }

  function closeLightbox() {
    lb.classList.remove('open');
    document.body.style.overflow = '';
    zoomCtrl.reset();
    clearTimeout(preloadTimer);
    nearby = nearby.filter(function (entry) {
      cancel(entry, 'preview');
      if (entry.full && entry.full.ready) return true;
      cancel(entry, 'full');
      return false;
    });
    closeTimer = setTimeout(function () {
      lbFrame.replaceChildren();
      displayed = null;
    }, 350);
    // Briefly retain decoded nodes for reopening, then release the whole window.
    releaseTimer = setTimeout(function () { nearby = []; }, 20000);
  }

  function tileFor(entry) {
    return document.querySelector('#galleryPanels .jg-item[data-idx="' + entry.index + '"] img');
  }

  function previewCanvas(img, title) {
    // Drawing the already-selected srcset candidate avoids a second thumbnail
    // request. Its naturalWidth may be density-corrected to the CSS tile width.
    var candidate = img.currentSrc.match(/-(\d+)\.webp/);
    var canvas = document.createElement('canvas');
    canvas.width = candidate ? Number(candidate[1]) : img.naturalWidth;
    canvas.height = Math.round(canvas.width * img.naturalHeight / img.naturalWidth);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', title);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function paintSelection() {
    var entry = nearby[0];
    var photo = currentPhotos[currentIndex];
    var node;
    if (entry.full.ready) {
      node = entry.full.img;
      if (lbFrame.firstChild === node) return;
      node.id = 'lbImg';
      node.alt = photo.title || '';
    } else {
      if (displayed === entry && lbFrame.querySelector('canvas')) return;
      var tile = tileFor(entry);
      var preview = tile && tile.complete && tile.naturalWidth ? tile :
        entry.preview && entry.preview.ready && entry.preview.img;
      if (preview) {
        node = previewCanvas(preview, photo.title || '');
      } else if (entry.full.failed && (entry.preview?.failed || !entry.meta)) {
        node = document.createElement('span');
        node.textContent = 'Photo unavailable';
      } else if (lbFrame.firstChild) {
        // A rapid jump can outrun even the grid. Keep the last picture and its
        // own caption together until the first pixels of the new one are ready.
        return;
      } else {
        // Opening a tile before its thumbnail has arrived.
        node = document.createElement('div');
        node.className = 'jg-loading';
        node.setAttribute('aria-label', 'Loading photo');
        node.innerHTML = '<span></span><span></span><span></span>';
      }
    }

    var w = entry.meta?.width || node.naturalWidth || node.width || 900;
    var h = entry.meta?.height || node.naturalHeight || node.height || 600;
    // Same natural-size cap and 88vw × 84vh fit as the original lightbox.
    lbWrap.style.width = 'min(' + w + 'px, 88vw, ' + (84 * w / h) + 'vh)';
    lbWrap.style.aspectRatio = w + ' / ' + h;
    lbFrame.replaceChildren(node);
    displayed = entry;
    lbTitle.textContent = photo.title || '';
    lbMeta.textContent = photo.caption || '';
    lbCounter.textContent = (currentIndex + 1) + ' / ' + currentPhotos.length;
    zoomCtrl.onImageChange();
  }

  function startImage(entry, kind, url, grid) {
    // The Worker requires Sec-Fetch-Dest: image for protected originals.
    var img = grid || new Image();
    var job = { img: img, grid: !!grid };
    entry[kind] = job;
    if (!grid) {
      img.decoding = 'async';
      img.fetchPriority = entry === nearby[0] ? 'high' : 'low';
      img.src = url;
    }

    function settled(ok) {
      // A cancelled request can finish after a reversal, close or reopen.
      if (entry[kind] !== job || !nearby.includes(entry) || !lb.classList.contains('open')) return;
      job.ready = ok;
      job.failed = !ok;
      if (kind === 'full' && ok) cancel(entry, 'preview');
      pump();
    }
    img.decode().then(function () { settled(true); }, function () { settled(false); });
  }

  function pending(job) {
    return job && !job.ready && !job.failed;
  }

  function pump() {
    var selected = nearby[0];
    if (!selected || !lb.classList.contains('open')) return;
    if (!selected.full) startImage(selected, 'full', selected.url);
    paintSelection();

    // Only one small fallback at a time, and only for tiles that aren't loaded.
    // Borrow a pending grid request instead of starting a competing download.
    if (!nearby.some(function (e) { return pending(e.preview); })) {
      // While the original downloads, limit fallback work to the next swipe
      // in either direction. Defer the rest until the selection is ready.
      var candidates = pending(selected.full) ? nearby.slice(0, 3) : nearby;
      for (var entry of candidates) {
        if (entry !== selected && preloadTimer) break;
        if (entry.preview || !entry.meta || (entry.full && entry.full.ready)) continue;
        var tile = tileFor(entry);
        if (tile && tile.complete && tile.naturalWidth) continue;
        if (tile && tile.hasAttribute('src') && !tile.complete) {
          if (entry !== selected) continue;
          tile.loading = 'eager';
          startImage(entry, 'preview', null, tile);
        } else {
          var meta = entry.meta;
          startImage(entry, 'preview', 'images/gallery/thumbnails/' + meta.id + '-' + meta.widths[0] + '.webp');
        }
        break;
      }
    }

    // Serialize speculative originals. A navigation can promote the active one
    // or start a high-priority selection without waiting for speculation.
    if (preloadTimer || nearby.some(function (e) { return pending(e.full); })) return;
    var nextEntry = nearby.find(function (e) { return !e.full; });
    if (nextEntry) startImage(nextEntry, 'full', nextEntry.url);
  }

  function updateLightbox(direction) {
    var count = currentPhotos.length;
    var windowPhotos = [];
    var pixels = 0;
    // In tiny albums keep the previous selection on a step instead of
    // cancelling its download to prefetch the last unseen photograph.
    var offsets = direction && count <= 3 ? [0, -1] :
      [0, 1, -1, 2, 3, -2].slice(0, Math.max(1, count - 1));
    for (var offset of offsets) {
      var index = (currentIndex + offset * (direction || 1) + count) % count;
      var photo = currentPhotos[index];
      var meta = thumbnails[photo.src];
      pixels += meta ? meta.width * meta.height : pixelBudget;
      if (offset && pixels > pixelBudget) break;
      var url = originalUrl(photo);
      if (windowPhotos.some(function (e) { return e.url === url; })) continue;
      var entry = nearby.find(function (e) { return e.url === url; }) || { url: url, meta: meta };
      entry.index = index;
      windowPhotos.push(entry);
    }
    nearby.forEach(function (entry) {
      if (windowPhotos.includes(entry)) return;
      cancel(entry, 'full');
      cancel(entry, 'preview');
    });
    nearby = windowPhotos;
    // Keep at most one other in-flight original and give the selection first
    // access to the preview slot. Never cancel a borrowed grid download.
    var retained = false;
    var selected = nearby[0];
    var needsPreview = !(selected.full && selected.full.ready) &&
      !(selected.preview && selected.preview.ready) && !tileFor(selected)?.naturalWidth;
    nearby.forEach(function (entry, i) {
      if (pending(entry.full)) {
        if (i && retained) cancel(entry, 'full');
        else {
          entry.full.img.fetchPriority = i ? 'low' : 'high';
          if (i) retained = true;
        }
      }
      if (i && needsPreview && pending(entry.preview)) cancel(entry, 'preview');
    });
    if (selected.full && selected.full.failed) selected.full = null;
    if (selected.preview && selected.preview.failed) selected.preview = null;
    zoomCtrl.reset();
    clearTimeout(preloadTimer);
    preloadTimer = setTimeout(function () { preloadTimer = null; pump(); }, 60);
    pump();
  }

  function prev() {
    currentIndex = (currentIndex - 1 + currentPhotos.length) % currentPhotos.length;
    updateLightbox(-1);
  }
  function next() {
    currentIndex = (currentIndex + 1) % currentPhotos.length;
    updateLightbox(1);
  }

  if (lb) {
    var btnClose = document.getElementById('lbClose');
    var btnPrev  = document.getElementById('lbPrev');
    var btnNext  = document.getElementById('lbNext');
    if (btnClose) btnClose.addEventListener('click', closeLightbox);
    if (btnPrev)  btnPrev.addEventListener('click',  function (e) { e.stopPropagation(); prev(); });
    if (btnNext)  btnNext.addEventListener('click',  function (e) { e.stopPropagation(); next(); });
    lb.addEventListener('click', function (e) { if (e.target === lb) closeLightbox(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape')     closeLightbox();
      if (e.key === 'ArrowLeft')  prev();
      if (e.key === 'ArrowRight') next();
    });
    var touchStartX = 0;
    lb.addEventListener('touchstart', function (e) {
      touchStartX = e.touches[0].clientX;
    }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 50) { dx < 0 ? next() : prev(); }
    }, { passive: true });
  }
 
  /* ════════════════════════════════════════════════════════
     LOADING INDICATOR STYLES  (injected once)
  ════════════════════════════════════════════════════════ */
  var style = document.createElement('style');
  style.textContent =
    '.jg-loading{display:flex;align-items:center;justify-content:center;' +
    'gap:6px;padding:4rem 0;}' +
    '.jg-loading span{display:block;width:6px;height:6px;border-radius:50%;' +
    'background:var(--gold-dim);animation:jgPulse 1.2s ease-in-out infinite;}' +
    '.jg-loading span:nth-child(2){animation-delay:0.2s;}' +
    '.jg-loading span:nth-child(3){animation-delay:0.4s;}' +
    '@keyframes jgPulse{0%,100%{opacity:0.2;transform:scale(0.8);}' +
    '50%{opacity:1;transform:scale(1.2);}}' +

    /* Single column on mobile — justified layout becomes a simple vertical stack */
    '@media(max-width:640px){' +
    '.justified-grid{display:flex!important;flex-direction:column!important;gap:6px!important;}' +
    '.justified-grid>div{display:flex!important;flex-direction:column!important;gap:6px!important;}' +
    '.jg-item{width:100%!important;height:auto!important;aspect-ratio:unset!important;}' +
    '.jg-item img{height:auto!important;min-height:200px;object-fit:cover;}' +
    '.jg-loading{flex-direction:row!important;}' +
    '}';
  document.head.appendChild(style);
 
  /* ════════════════════════════════════════════════════════
     INIT
  ════════════════════════════════════════════════════════ */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildNav);
  } else {
    buildNav();
  }
 
})();
