#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════
   CREATE-GALLERY.JS
   Local script for creating private client photo galleries.

   USAGE:
     1. cd scripts
     2. npm install          (only needed once)
     3. cp .env.example .env  and fill in your R2 credentials
     4. node create-gallery.js

   Prepare a folder on your computer shaped like this first:

     my-shoot/
       hero.jpg
       social/
         photo-01.jpg
         photo-02.jpg
         ...
       original/
         photo-01.jpg
         photo-02.jpg
         ...

   (filenames in social/ and original/ must match — same
   photo, two resolutions)

   The script will:
     - Ask you for the source folder path, client/gallery title,
       shoot date, and an optional expiry date
     - Generate a random unguessable slug
     - Upload hero + all social + all original images to R2
     - Build two ZIPs (social-all.zip, original-all.zip) and
       upload them
     - Write and upload gallery.json with all metadata
     - Print the finished client link
═══════════════════════════════════════════════════════════ */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const prompts = require('prompts');
const { connect, publish, validDate, validName } = require('./gallery-tools');

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function main() {
  const s3 = connect();
  console.log('\n📸  Nikolai Nesterov — Private Gallery Creator\n');

  const answers = await prompts([
    {
      type: 'text',
      name: 'sourceFolder',
      message: 'Path to the shoot folder (contains hero.jpg, social/, original/):',
      validate: (val) => fs.existsSync(val) ? true : 'That folder does not exist.'
    },
    {
      type: 'text',
      name: 'title',
      message: 'Gallery / client title (e.g. "John & Jane Smith"):',
      validate: (val) => val.trim().length ? true : 'Required.'
    },
    {
      type: 'text',
      name: 'date',
      message: 'Shoot date (YYYY-MM-DD):',
      validate: (val) => validDate(val) ? true : 'Use format YYYY-MM-DD'
    },
    {
      type: 'text',
      name: 'expires',
      message: 'Expiry date, optional — leave blank for no expiry (YYYY-MM-DD):',
      validate: (val) => (!val || validDate(val)) ? true : 'Use format YYYY-MM-DD or leave blank'
    },
    {
      type: 'text',
      name: 'heroFile',
      message: 'Hero image filename (must exist in the shoot folder root, e.g. hero.jpg):',
      initial: 'hero.jpg',
      validate: val => validName(val) || 'Enter only the image filename.'
    }
  ]);

  if (!answers.heroFile) {
    console.log('\nCancelled.\n');
    return;
  }

  const sourceFolder = path.resolve(answers.sourceFolder);
  const slug = (slugify(answers.title) || 'gallery') + '-' + crypto.randomBytes(16).toString('hex');
  console.log(`\n🔑  Generated slug: ${slug}\n`);

  await publish(s3, slug, sourceFolder, {
    slug,
    title: answers.title,
    date: answers.date,
    expires: answers.expires || null,
    hero: answers.heroFile
  });

  /* ── Done ── */
  const link = `https://nikolainesterov.ca/gallery/?g=${slug}`;

  console.log('\n✅  Gallery created successfully!\n');
  console.log('   Client link:');
  console.log('   ' + link + '\n');

  if (answers.expires) {
    console.log(`   ⏰  Expires: ${answers.expires}\n`);
  }
}

main().catch((err) => {
  console.error('\n❌  Something went wrong:\n', err);
  process.exit(1);
});
