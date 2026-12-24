// Shared local-only helpers for the two interactive gallery commands.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pipeline, finished } = require('node:stream/promises');
const archiver = require('archiver');
const sizeOf = require('image-size').default || require('image-size');
const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');

const types = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif'
};
const validSlug = value => typeof value === 'string' && /^[A-Za-z0-9_-]+$/.test(value);
const validName = name => typeof name === 'string' && !/[/\\:\x00-\x1f\x7f]/.test(name) &&
  !!types[path.extname(name).toLowerCase()];

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  const units = ['KB', 'MB', 'GB'];
  let val = bytes;
  let i = -1;
  do { val /= 1024; i++; } while (val >= 1024 && i < units.length - 1);
  return val.toFixed(val >= 10 ? 0 : 1) + ' ' + units[i];
}

function connect() {
  require('dotenv').config({ path: path.join(__dirname, '.env') });
  const required = ['R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_ACCOUNT_ID', 'R2_BUCKET_NAME'];
  const missing = required.filter(k => !process.env[k]);
  if (missing.length) throw new Error('Missing required .env values: ' + missing.join(', '));

  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
    }
  });
}

async function readGallery(s3, slug) {
  if (!validSlug(slug)) throw new Error('Invalid gallery slug.');
  const key = `galleries/${slug}/gallery.json`;
  const result = await s3.send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: key }));
  const data = JSON.parse(await result.Body.transformToString());
  if (!Array.isArray(data?.photos) || (data.slug != null && data.slug !== slug) ||
      data.photos.some(p => !validName(typeof p === 'string' ? p : p?.file))) {
    throw new Error('Invalid or mismatched gallery.json. No changes made.');
  }
  return data;
}

async function put(s3, key, body, contentType, size) {
  await s3.send(new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME, Key: key, Body: body,
    ContentType: contentType, ContentLength: size, CacheControl: 'private, no-store'
  }));
}

async function writeGallery(s3, slug, data) {
  const body = Buffer.from(JSON.stringify(data, null, 2));
  await put(s3, `galleries/${slug}/gallery.json`, body, 'application/json', body.length);
}

function checkImage(file) {
  const stat = fs.lstatSync(file);
  if (!validName(path.basename(file)) || !stat.isFile()) {
    throw new Error('Expected a regular image file: ' + file);
  }
  const type = types[path.extname(file).toLowerCase()];
  let dims;
  try {
    dims = sizeOf(file);
  } catch (err) {
    // image-size v1 reads only 512 KiB from a path. Large EXIF blocks can
    // push a valid JPEG's dimensions past that limit.
    if (type !== 'image/jpeg' || stat.size <= 512 * 1024) throw err;
    dims = sizeOf(fs.readFileSync(file));
  }
  const actual = dims.type === 'jpg' ? 'image/jpeg' : 'image/' + dims.type;
  if (!dims.width || !dims.height || actual !== type) throw new Error('Invalid image or extension: ' + file);
  return { w: dims.width, h: dims.height };
}

async function uploadImage(s3, file, key) {
  const body = fs.readFileSync(file);
  await put(s3, key, body, types[path.extname(file).toLowerCase()], body.length);
  return body.length;
}

function photoNames(folder) {
  if (!fs.lstatSync(folder).isDirectory()) throw new Error('Expected a photo directory: ' + folder);
  return fs.readdirSync(folder).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort();
}

// Validate the complete shoot before replacing even the hero or a single ZIP.
function inspectShoot(folder, hero, previous, merge) {
  if (!validName(hero)) throw new Error('Expected a hero image filename in the shoot folder.');
  checkImage(path.join(folder, hero));
  const social = photoNames(path.join(folder, 'social'));
  const original = photoNames(path.join(folder, 'original'));
  if (!social.length) throw new Error('No supported photos in social/.');
  if (social.length !== original.length || social.some((f, i) => f !== original[i])) {
    throw new Error('social/ and original/ must have identical photo filenames, including case.');
  }
  const existing = new Map(previous.map(p => [typeof p === 'string' ? p : p.file, p]));
  if (merge) {
    const files = new Set(social);
    for (const file of existing.keys()) {
      if (!files.has(file)) throw new Error('Add new only requires the complete local set. Missing: ' + file);
    }
  }
  const photos = social.map(file => {
    const dims = checkImage(path.join(folder, 'social', file));
    checkImage(path.join(folder, 'original', file));
    const old = existing.get(file);
    if (merge && old?.w && old?.h) return old;
    return { ...(typeof old === 'object' ? old : {}), file, ...dims };
  });
  return { photos, files: social, uploads: social.filter(f => !merge || !existing.has(f)) };
}

// Stream one ZIP at a time through a private temporary directory. Only include
// files from the validated list, never directory contents or sidecar files.
async function uploadZip(s3, folder, files, key) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'nn-gallery-'));
  const zip = path.join(temp, 'photos.zip');
  try {
    const archive = archiver('zip', { zlib: { level: 6 } });
    archive.on('warning', err => archive.destroy(err));
    for (const file of files) archive.file(path.join(folder, file), { name: file });
    const output = pipeline(archive, fs.createWriteStream(zip, { flags: 'wx', mode: 0o600 }));
    await Promise.all([output, archive.finalize()]);
    const size = fs.statSync(zip).size;
    const stream = fs.createReadStream(zip);
    try {
      await put(s3, key, stream, 'application/zip', size);
    } finally {
      stream.destroy();
      await finished(stream).catch(() => {});
    }
    return formatBytes(size);
  } finally {
    fs.rmSync(zip, { force: true });
    fs.rmdirSync(temp);
  }
}

async function publish(s3, slug, folder, data, merge = false) {
  const { photos, files, uploads } = inspectShoot(folder, data.hero, data.photos || [], merge);
  const prefix = `galleries/${slug}`;
  console.log('⬆️   Uploading hero image...');
  await uploadImage(s3, path.join(folder, data.hero), prefix + '/' + data.hero);
  for (const kind of ['social', 'original']) {
    const dir = path.join(folder, kind);
    console.log(`⬆️   Uploading ${uploads.length} ${kind} images (${files.length - uploads.length} skipped)...`);
    for (const file of uploads) {
      await uploadImage(s3, path.join(dir, file), `${prefix}/${kind}/${file}`);
      process.stdout.write('.');
    }
    console.log();
  }
  const sizes = {};
  for (const kind of ['social', 'original']) {
    console.log(`📦  Building and uploading ${kind} ZIP...`);
    sizes[kind + 'Zip'] = await uploadZip(s3, path.join(folder, kind), files, `${prefix}/downloads/${kind}-all.zip`);
    console.log(`    ${kind}-all.zip — ${sizes[kind + 'Zip']}`);
  }
  console.log('📝  Writing gallery.json...');
  await writeGallery(s3, slug, {
    ...data, photos, counts: { social: files.length, original: files.length }, sizes
  });
}

module.exports = {
  connect, readGallery, writeGallery, publish, uploadImage, checkImage,
  validDate, validName, validSlug, formatBytes
};
