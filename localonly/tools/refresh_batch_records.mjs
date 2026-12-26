#!/usr/bin/env node
/* Refresh batch records so their grid paths match the current global grouping. */
import fs from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const sites = JSON.parse(await fs.readFile(path.join(root, 'manifest', 'sites.json'), 'utf8'))
const ranges = [[13, 22], [23, 32], [33, 42], [43, 52], [53, 62], [63, 70]]
const groups = []
for (let i = 0; i < sites.length; i += 3) groups.push(sites.slice(i, i + 3))
for (const [start, end] of ranges) {
  const selected = sites.filter(site => Number(site.id) >= start && Number(site.id) <= end)
  const grids = groups
    .filter(group => group.some(site => Number(site.id) >= start && Number(site.id) <= end))
    .map(group => `grids/group-${group.map(site => site.id).join('-')}.webp`)
  const record = {
    requested_start: start,
    requested_end: end,
    requested_count: selected.length,
    processed_count: selected.length,
    processed_ids: selected.map(site => site.id),
    grids,
    generated_utc: new Date().toISOString(),
  }
  await fs.writeFile(path.join(root, `batch-${start}-${end}.json`), JSON.stringify(record, null, 2) + '\n')
}
console.log(`refreshed ${ranges.length} final batch records`)
