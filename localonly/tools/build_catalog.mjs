#!/usr/bin/env node
/* Create a read-only inventory of all 69 retained locations without changing the app. */
import fs from 'node:fs/promises'
import path from 'node:path'
import { sites as existing } from '../../src/sites.js'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const added = JSON.parse(await fs.readFile(path.join(root, 'manifest', 'sites.json'), 'utf8'))
const catalog = [
  ...existing.map(site => ({
    ...site,
    source_set: 'existing-web-assets',
    image_files: Array.from({ length: 10 }, (_, i) => `public/gallery/site-${site.id}-0${i}.webp`),
  })),
  ...added.map(site => ({
    ...site,
    source_set: 'localonly',
    image_files: [
      `localonly/sets/site-${site.id}/original.webp`,
      `localonly/sets/site-${site.id}/percent-gamma.webp`,
      `localonly/sets/site-${site.id}/recommended.webp`,
    ],
  })),
]
if (catalog.length !== 69) throw new Error(`Expected 69 catalog entries, got ${catalog.length}`)
await fs.writeFile(path.join(root, 'manifest', 'total-catalog.json'), JSON.stringify({
  total: catalog.length,
  existing_count: existing.length,
  added_count: added.length,
  note: 'Existing web assets are listed for inventory only; new imagery stays in localonly and the web app is untouched.',
  sites: catalog,
}, null, 2) + '\n')
console.log(`catalog entries: ${catalog.length}`)
