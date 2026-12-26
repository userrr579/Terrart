#!/usr/bin/env node
/* Rebuild contact sheets from already-written set images without re-downloading. */
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const sets = path.join(root, 'sets')
const grids = path.join(root, 'grids')
const [firstArg = '13', lastArg = '70'] = process.argv.slice(2)
const first = Number(firstArg); const last = Number(lastArg)
const sites = JSON.parse(await fs.readFile(path.join(root, 'manifest', 'sites.json'), 'utf8'))
  .filter(site => Number(site.id) >= first && Number(site.id) <= last)
const kinds = ['original', 'percent-gamma', 'recommended']
const labelNames = { original: '原图 · TRUE COLOR', 'percent-gamma': '百分比拉伸 + 伽马校正', recommended: '推荐显色 · SPECTRAL' }
await fs.mkdir(grids, { recursive: true })

function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}
function label(site, kind) {
  const text = escape(`${site.id}  ${site.roman}  /  ${labelNames[kind]}`)
  return Buffer.from(`<svg width="400" height="44" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="44" fill="#071319" fill-opacity="0.86"/><text x="14" y="29" fill="#f5f0df" font-family="sans-serif" font-size="16" font-weight="600">${text}</text></svg>`)
}
async function blank() {
  return sharp(Buffer.from('<svg width="400" height="400" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="400" fill="#142229"/><text x="200" y="205" text-anchor="middle" fill="#8ca0a1" font-family="sans-serif" font-size="18">待补充地点</text></svg>')).png().toBuffer()
}
for (let index = 0; index < sites.length; index += 3) {
  const group = sites.slice(index, index + 3)
  const composites = []
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const site = group[col]
      let tile
      if (site) {
        const file = path.join(sets, `site-${site.id}`, `${kinds[row]}.webp`)
        const exists = await fs.stat(file).then(() => true).catch(() => false)
        tile = exists
          ? await sharp(file).resize(400, 400, { fit: 'cover' }).composite([{ input: label(site, kinds[row]), top: 0, left: 0 }]).webp({ quality: 90 }).toBuffer()
          : await blank()
      } else tile = await blank()
      composites.push({ input: tile, left: col * 400, top: row * 400 })
    }
  }
  const out = path.join(grids, `group-${group.map(site => site.id).join('-')}.webp`)
  await sharp({ create: { width: 1200, height: 1200, channels: 4, background: '#071319' } }).composite(composites).webp({ quality: 90, effort: 5 }).toFile(out)
  console.log(path.relative(root, out))
}
