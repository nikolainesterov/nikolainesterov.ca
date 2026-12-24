// npm run images — local, public photographs only. Install with npm ci --prefix scripts.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const sharp = require('sharp');

function digest(...parts) {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part);
  return hash.digest('hex').slice(0, 24);
}

function read(file) {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
}

function write(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

async function original(src, quality = 90, version = 1) {
  const bytes = fs.readFileSync(src);
  const image = sharp(bytes);
  const metadata = await image.metadata().catch(error => {
    throw new Error(src + ': ' + error.message);
  });
  const { width, height } = metadata.autoOrient;
  // Keep the Phase 2A recipe identical so its existing hashed URLs still match.
  const resize = { kernel: sharp.kernel.lanczos3, fastShrinkOnLoad: false, withoutEnlargement: true };
  const webp = { quality, effort: 5, smartSubsample: true };
  const recipe = JSON.stringify({ version, sharp: sharp.versions.sharp, resize, webp });
  const id = digest(recipe, bytes);

  async function encode(target, crop = width) {
    const out = image.clone().autoOrient();
    if (crop < width) out.extract({ left: Math.floor((width - crop) / 2), top: 0, width: crop, height });
    out.resize({ ...resize, width: target });
    // Preserve RGB profiles without copying private EXIF/GPS. WebP needs RGB.
    if (metadata.icc && metadata.space === 'srgb') out.keepIccProfile();
    else out.withIccProfile('srgb');
    return out.webp(webp).toBuffer();
  }

  return { src, id, width, height, encode };
}

function targets(widths, limit) {
  return [...new Set(widths.map(w => Math.min(w, limit)))];
}

async function build(generators) {
  process.chdir(path.resolve(__dirname, '..'));
  // Finish validating sources and markup before touching the current website.
  const outputs = new Map();
  const edits = new Map();
  const obsolete = new Set();
  const totals = new Map();
  let skipped = 0;

  async function variant(photo, file, width, current, crop) {
    if (!totals.has(photo.src)) totals.set(photo.src, { generated: [], skipped: 0 });
    const row = totals.get(photo.src);
    if (current || outputs.has(file)) {
      row.skipped++;
      skipped++;
      return;
    }
    const bytes = await photo.encode(width, crop).catch(error => {
      throw new Error(photo.src + ' -> ' + file + ': ' + error.message);
    });
    outputs.set(file, bytes);
    row.generated.push(path.basename(file));
    return bytes;
  }

  function update(file, text) {
    const previous = read(file);
    if (previous.includes('\r\n')) text = text.replace(/\r?\n/g, '\r\n');
    if (previous !== text) edits.set(file, text);
  }

  // A cached script must not continue pointing at retired WebPs after a replacement.
  function updateScript(file, text, page) {
    const version = digest(text.replace(/\r\n/g, '\n'));
    const html = read(page);
    let found = false;
    const next = html.replace(/<script src="([^"?]+)(?:\?v=[a-f0-9]+)?"/g, (tag, src) => {
      if (src !== file) return tag;
      found = true;
      return '<script src="' + src + '?v=' + version + '"';
    });
    if (!found) throw new Error('Missing ' + file + ' in ' + page);
    update(file, text);
    update(page, next);
  }

  const tools = { original, variant, targets, update, updateScript, read, digest, obsolete };
  for (const generate of generators) await generate(tools);

  for (const [file, bytes] of outputs) {
    if (!fs.existsSync(file) || !fs.readFileSync(file).equals(bytes)) write(file, bytes);
  }
  for (const [file, text] of edits) write(file, text);
  for (const file of obsolete) {
    // Only explicit, previously generated WebP names may be retired.
    if (!/^images\/(?:gallery\/thumbnails\/[a-f0-9]{24}|(?:gallery\/)?site\/[a-z-]+)-\d+\.webp$/.test(file)) {
      throw new Error('Unexpected generated filename: ' + file);
    }
    fs.unlinkSync(file);
  }

  for (const [src, { generated, skipped }] of totals) {
    if (generated.length) {
      console.log('Regenerated ' + src + ' -> ' + generated.join(', ') + (skipped ? ' (' + skipped + ' skipped)' : ''));
    } else {
      console.log('Skipped ' + src + ' (' + skipped + ' WebPs)');
    }
  }
  for (const file of edits.keys()) console.log('Updated ' + file);
  for (const file of obsolete) console.log('Removed obsolete ' + file);
  console.log(totals.size + ' photos | ' + outputs.size + ' WebPs generated, ' +
    skipped + ' skipped, ' + obsolete.size + ' obsolete removed.');
}

function run(...generators) {
  build(generators).catch(error => {
    console.error('Image build failed: ' + error.message);
    process.exitCode = 1;
  });
}

module.exports = { run };
if (require.main === module) run(require('./thumbnails'), require('./site-images'));
