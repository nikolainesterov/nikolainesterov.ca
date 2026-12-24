// Public page photographs. Replace the JPEG and run npm run images at the site root.
const fs = require('node:fs');
const cache = 'scripts/site-images.json';
const recitals = ['events/masters-recital-1.html', 'events/masters-recital-2.html'];

// Name, original relative to images/, candidate widths, pages using the picture.
// Extra widths are only produced when a replacement has the resolution for them.
const pictures = [
  ['hero', 'hero/hero.jpg', [960, 1104, 1280, 1600, 1920, 2560], ['index.html']],
  ['portrait', 'about/portrait.jpg', [384, 512, 768, 1024, 1440], ['index.html']],
  ['bio', 'about/landscape.jpg', [384, 768, 1024, 1440, 2160], ['bio.html']],
  ['recording', 'about/recording-photo.jpg', [384, 576, 768, 960, 1280, 1600], ['recording.html']],
  ['recital', 'events/masters-recital-1/cover.jpg', [576, 768, 960, 1200, 1600, 1920, 2560], ['events/masters-recital-1.html']],
  ['peaks', 'events/peaks+prairies 5th anniversary/cover.jpg', [576, 800, 1080], []],
  ['recital-photo', 'events/masters-recital-1/photo-1.jpg', [288, 432, 648, 864, 1152], recitals]
];

// The narrow hero can show at most 2:3 and the recording frame is 4:5.
// Keep the full height and a small margin around the visible centre, even
// when a new photograph has a completely different size or orientation.
function cropWidth({ width, height }, ratio) {
  // Match the source width's parity so the centre never moves half a pixel.
  return Math.min(width, Math.ceil(height * ratio / 32) * 32 + width % 2);
}

function attribute(tag, key, value) {
  const pattern = new RegExp('(\\s' + key + '=)"[^"]*"');
  if (!pattern.test(tag)) throw new Error('Expected ' + key + ' in ' + tag);
  return tag.replace(pattern, (_, prefix) => prefix + '"' + value + '"');
}

// Change only generated attributes, preserving alt text, styling and behaviour.
// Fail before writing files if the expected picture or preload has been removed.
function updatePage(html, file, name, photo, urls, narrow) {
  const prefix = file.startsWith('events/') ? '../' : '';
  const src = prefix + photo.src;
  const ratio = photo.width / photo.height;
  const srcset = urls.map(({ url, width }) => prefix + url + ' ' + width + 'w').join(', ');
  const heroSizes = 'max(100vw, ' + Number((100 * ratio).toFixed(2)) + 'vh, ' + Math.ceil(680 * ratio) + 'px)';
  let matches = 0;
  const seen = new Set();

  function responsive(tag, preload) {
    const media = tag.includes('media="(max-aspect-ratio: 2/3)"');
    const desktop = tag.includes('media="(min-width: 1025px)"');
    const kind = (preload ? 'preload ' : '') + (media ? 'narrow' : desktop ? 'desktop' : 'base');
    if (seen.has(kind)) throw new Error('Duplicate ' + kind + ' for ' + src);
    seen.add(kind);
    if (media) return attribute(tag, preload ? 'href' : 'srcset', narrow);
    if (desktop) return attribute(tag, 'srcset', urls.at(-1).url);
    tag = attribute(tag, preload ? 'imagesrcset' : 'srcset', srcset);
    if (name === 'hero') tag = attribute(tag, preload ? 'imagesizes' : 'sizes', heroSizes);
    if (name === 'recital' || (name === 'recital-photo' && file === 'events/masters-recital-2.html')) {
      const vw = Math.max(100, Math.ceil(100 * ratio / 3));
      tag = attribute(tag, 'sizes', 'max(' + Math.ceil(280 * ratio) + 'px, ' + vw + 'vw)');
    }
    return tag;
  }

  html = html.replace(/<picture\b[^>]*>[\s\S]*?<\/picture>/g, block => {
    const original = block.match(/<img\b[^>]*\ssrc="([^"?]+)[^"]*"/)?.[1];
    if (original !== src) return block;
    matches++;
    return block.replace(/<source\b[^>]*>/g, tag => responsive(tag, false))
      .replace(/<img\b[^>]*>/, tag => {
        tag = attribute(tag, 'src', src + '?v=' + photo.id);
        tag = attribute(tag, 'width', photo.width);
        return attribute(tag, 'height', photo.height);
      });
  });

  const required = ['base'];
  if (name === 'hero') {
    required.push('narrow', 'preload narrow', 'preload base');
    // The preload media expression itself contains a ">" inside quotes.
    html = html.replace(/<link\b(?:[^">]|"[^"]*")*>/g, tag =>
      tag.includes('as="image"') && tag.includes('images/site/hero-') ? responsive(tag, true) : tag);
  }
  if (name === 'recording') required.push('desktop');
  if (matches !== 1 || required.some(kind => !seen.has(kind))) {
    throw new Error('Check the responsive markup for ' + src + ' in ' + file);
  }
  return html;
}

async function generate({ original, targets, variant, update, updateScript, read, digest, obsolete }) {
  const previous = JSON.parse(read(cache) || '{}');
  const next = {};
  const pages = new Map();
  const covers = {};

  for (const [name, source, widths, files] of pictures) {
    const photo = await original('images/' + source, name === 'hero' ? 90 : 93, 2);
    const { id, width, height, src } = photo;
    // The shared portrait stays covered by the stricter portfolio Worker rules.
    const folder = name === 'portrait' ? 'images/gallery/site/' : 'images/site/';

    async function render(label, target, crop) {
      const file = folder + label + '-' + target + '.webp';
      const old = previous[file];
      const current = old?.id === id && old.crop === crop && fs.existsSync(file) &&
        old.hash === digest(fs.readFileSync(file));
      const bytes = await variant(photo, file, target, current, crop);
      next[file] = current ? old : { id, crop, hash: digest(bytes) };
      return file + '?v=' + id;
    }

    const crop = name === 'recording' ? cropWidth(photo, 4 / 5) : width;
    const sizes = targets(widths, crop);
    const urls = [];
    for (const w of sizes) urls.push({ url: await render(name, w, crop), width: w });
    let narrow;
    if (name === 'hero') {
      const limit = cropWidth(photo, 2 / 3);
      narrow = await render('hero-narrow', Math.min(limit, 1280), limit);
    }

    for (const file of files) {
      pages.set(file, updatePage(pages.get(file) ?? read(file), file, name, photo, urls, narrow));
    }
    if (name === 'recital' || name === 'recital-photo' || name === 'peaks') {
      // The detailed recital cover needs at least 768px when available.
      const cards = name === 'recital' ? sizes.filter(w => w >= Math.min(width, 768)) : sizes;
      covers[src] = { name, id, widths: cards, width, height };
    }
  }

  for (const [file, html] of pages) update(file, html);
  const calendar = read('js/calendar.js');
  const pattern = /  var covers = \{[\s\S]*?\r?\n  \};/;
  if (!pattern.test(calendar)) throw new Error('Missing covers in js/calendar.js');
  const rows = Object.entries(covers).map(([src, data]) =>
    '    ' + JSON.stringify(src) + ': ' + JSON.stringify(data));
  const script = calendar.replace(pattern, '  var covers = {\n' + rows.join(',\n') + '\n  };');
  updateScript('js/calendar.js', script, 'calendar.html');

  // Never remove an original, a manually edited file or an unrelated WebP.
  for (const [file, old] of Object.entries(previous)) {
    if (!next[file] && /^images\/(?:gallery\/)?site\/[a-z-]+-\d+\.webp$/.test(file) &&
        fs.existsSync(file) && old.hash === digest(fs.readFileSync(file))) obsolete.add(file);
  }
  const entries = Object.entries(next).map(([file, data]) =>
    '  ' + JSON.stringify(file) + ': ' + JSON.stringify(data));
  update(cache, '{\n' + entries.join(',\n') + '\n}\n');
}

module.exports = generate;
if (require.main === module) require('./images').run(generate);
