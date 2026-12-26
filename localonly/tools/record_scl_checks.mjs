#!/usr/bin/env node
/* Store the center-point Sentinel-2 SCL spot checks for the revised locations. */
import fs from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const manifestPath = path.join(root, 'manifest', 'sites.json')
const sites = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
const checks = {
  '27': { scl_class: 5, class_name: '非植被地表', note: '中心点不是云/云影；浅色为高反射盐壳。整景云量0.26%。' },
  '31': { scl_class: 5, class_name: '非植被地表', note: '中心点不是云/云影。整景云量低于0.01%。' },
  '41': { scl_class: 6, class_name: '水体', note: '中心点分类为湖水。整景云量低于0.01%。' },
  '42': { scl_class: 6, class_name: '水体', note: '中心点分类为湖水，不是云/云影；浅绿带为水体与沉积物变化。整景云量0.68%。' },
  '53': { scl_class: 5, class_name: '非植被地表', note: '中心点不是云/云影。整景云量低于0.01%。' },
  '67': { scl_class: 5, class_name: '非植被地表', note: '中心点不是云/云影。整景云量0.24%。' },
}
for (const [id, check] of Object.entries(checks)) {
  const site = sites.find(entry => entry.id === id)
  if (!site) throw new Error(`Missing site ${id}`)
  site.quality_check = {
    asset: 'SCL',
    sample_point: [site.lon, site.lat],
    ...check,
    scope: 'single center point; eo:cloud_cover is scene-level',
  }
  const metadataPath = path.join(root, 'sets', `site-${id}`, 'metadata.json')
  const metadata = JSON.parse(await fs.readFile(metadataPath, 'utf8'))
  metadata.quality_check = site.quality_check
  await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2) + '\n')
}
await fs.writeFile(manifestPath, JSON.stringify(sites, null, 2) + '\n')
console.log(`recorded ${Object.keys(checks).length} SCL center-point checks`)
