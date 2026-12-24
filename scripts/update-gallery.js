#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════
   UPDATE-GALLERY.JS
   Updates an EXISTING gallery — keeps the same link (slug).

   Three modes:

   ── HERO ONLY ──
   Update the cover and any expiry change, keeping photos and ZIPs.

   ── ADD NEW ONLY (fast) ──
   Compares your local social/ + original/ folders against what's
   already in gallery.json. Any filename already listed is SKIPPED
   during upload. All pairs are checked before uploading. Both
   ZIPs are rebuilt from the full local set and uploaded again.
   Assumption: same filename = unchanged content. If you've
   re-edited an existing photo under the same filename,
   use Full Refresh to keep the individual downloads and ZIPs in sync.

   ── FULL REFRESH ──
   Re-uploads everything and fully mirrors your local folder —
   including removing photos from the gallery that you've deleted
   locally. Old R2 objects are retained but left off the manifest.
   Use this whenever you've re-edited existing photos.

   The hero image is always re-uploaded in all modes (small file,
   no meaningful cost).

   USAGE:
     node update-gallery.js
═══════════════════════════════════════════════════════════ */

const fs = require('node:fs');
const path = require('node:path');
const prompts = require('prompts');
const {
  connect, readGallery, writeGallery, publish, uploadImage, checkImage,
  validDate, validSlug, formatBytes
} = require('./gallery-tools');

async function main() {
  const s3 = connect();
  console.log('\n🔄  Nikolai Nesterov — Update Existing Gallery\n');

  const { slug } = await prompts({
    type: 'text',
    name: 'slug',
    message: 'Existing gallery slug (the part after ?g= in the client link):',
    validate: val => validSlug(val) || 'Enter the slug only, without ?g= or the domain.'
  });

  if (!slug) { console.log('\nCancelled.\n'); return; }

  console.log('🔍  Looking up existing gallery...');
  const existing = await readGallery(s3, slug);

  console.log(`✅  Found: "${existing.title}" (${existing.date})\n`);

  const { updateExpiry } = await prompts({
    type: 'confirm',
    name: 'updateExpiry',
    message: `Update the expiry date? (currently: ${existing.expires || 'none set'})`,
    initial: false
  });

  if (updateExpiry === undefined) { console.log('\nCancelled.\n'); return; }
  let expires = existing.expires ?? null;

  if (updateExpiry) {
    const { newExpires } = await prompts({
      type: 'text',
      name: 'newExpires',
      message: 'New expiry date (YYYY-MM-DD), or leave blank to remove expiry entirely:',
      validate: (val) => (!val || validDate(val)) ? true : 'Use format YYYY-MM-DD or leave blank'
    });
    if (newExpires === undefined) { console.log('\nCancelled.\n'); return; }
    expires = newExpires || null;
  }
  if (expires != null && expires !== '' && !validDate(expires)) {
    throw new Error('Existing expiry is invalid. Choose to update it before continuing.');
  }

  const { mode } = await prompts({
    type: 'select',
    name: 'mode',
    message: 'How would you like to update this gallery?',
    choices: [
      {
        title: 'Update hero image only  (fastest — no photo re-upload, no rezip)',
        value: 'hero-only'
      },
      {
        title: 'Add new only  (fast — skips unchanged files, just adds new ones)',
        value: 'merge'
      },
      {
        title: 'Full refresh  (re-uploads everything, mirrors local folder exactly — use if you re-edited existing photos)',
        value: 'full'
      }
    ]
  });

  if (!mode) { console.log('\nCancelled.\n'); return; }

  /* ═══════════════════════════════════════════════════════
     HERO-ONLY MODE — separate lightweight path, exits early
  ═══════════════════════════════════════════════════════ */
  if (mode === 'hero-only') {
    const { heroPath: newHeroPath } = await prompts({
      type: 'text',
      name: 'heroPath',
      message: 'Path to the new hero image file:',
      validate: (val) => fs.existsSync(val) ? true : 'That file does not exist.'
    });

    if (!newHeroPath) { console.log('\nCancelled.\n'); return; }

    const resolvedHeroPath = path.resolve(newHeroPath);
    checkImage(resolvedHeroPath);
    const heroFilename = path.basename(resolvedHeroPath);
    const prefix = `galleries/${slug}`;

    console.log(`\n⬆️   Uploading new hero image (${heroFilename})...`);
    const heroBytes = await uploadImage(s3, resolvedHeroPath, `${prefix}/${heroFilename}`);
    console.log(`    done — ${formatBytes(heroBytes)}`);

    console.log('📝  Updating gallery.json...');
    await writeGallery(s3, slug, { ...existing, expires, hero: heroFilename });

    console.log('\n✅  Hero image updated — link is unchanged:\n');
    console.log('   https://nikolainesterov.ca/gallery/?g=' + slug + '\n');

    if (existing.hero && existing.hero !== heroFilename) {
      console.log(`   ℹ️  Note: the old hero file ("${existing.hero}") is still sitting in R2,`);
      console.log('      just no longer referenced. Safe to ignore, or delete it manually');
      console.log('      from the bucket if you want to tidy up.\n');
    }

    return;
  }

  const answers = await prompts([
    {
      type: 'text',
      name: 'sourceFolder',
      message: mode === 'merge'
        ? 'Path to the LOCAL folder (should contain the full set — old + new photos):'
        : 'Path to the LOCAL folder containing ALL photos (this fully replaces the gallery content):',
      validate: (val) => fs.existsSync(val) ? true : 'That folder does not exist.'
    }
  ]);

  if (!answers.sourceFolder) { console.log('\nCancelled.\n'); return; }

  const sourceFolder = path.resolve(answers.sourceFolder);
  await publish(s3, slug, sourceFolder, { ...existing, expires }, mode === 'merge');

  console.log(`\n✅  Gallery updated successfully (${mode === 'merge' ? 'add new only' : 'full refresh'}) — link is unchanged:\n`);
  console.log('   https://nikolainesterov.ca/gallery/?g=' + slug + '\n');
  console.log('   Expiry: ' + (expires || 'none') + '\n');
}

main().catch((err) => {
  console.error('\n❌  Something went wrong:\n', err);
  process.exit(1);
});
