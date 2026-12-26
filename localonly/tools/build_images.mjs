#!/usr/bin/env node
/*
 * Download compact Sentinel-2 visual composites from the public Planetary
 * Computer Data API, crop the requested AOI, make a percentage stretch with
 * gamma correction, and keep a recommended spectral composite beside it.
 *
 * This is deliberately under localonly/ and never touches src/ or public/.
 */

import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const MANIFEST = path.join(ROOT, 'manifest', 'sites.json')
const SETS = path.join(ROOT, 'sets')
const GRIDS = path.join(ROOT, 'grids')
const API = 'https://planetarycomputer.microsoft.com/api/data/v1/item/preview.png'
const TILE_API = 'https://planetarycomputer.microsoft.com/api/data/v1/item/tiles/WebMercatorQuad'
const PREVIEW_SIZE = 2048
const OUTPUT_SIZE = 900

const args = process.argv.slice(2)
const start = Number(args[0] || 13)
const end = Number(args[1] || 70)

await fs.mkdir(SETS, { recursive: true })
await fs.mkdir(GRIDS, { recursive: true })

const sites = JSON.parse(await fs.readFile(MANIFEST, 'utf8'))
const selected = sites.filter(site => Number(site.id) >= start && Number(site.id) <= end)
if (!selected.length) throw new Error(`No sites in ${start}-${end}`)

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v))
}

function previewUrl(site, assets) {
  const url = new URL(API)
  url.searchParams.set('collection', 'sentinel-2-l2a')
  url.searchParams.set('item', site.item_id)
  url.searchParams.set('width', String(PREVIEW_SIZE))
  url.searchParams.set('height', String(PREVIEW_SIZE))
  const high = site.rescale_max ?? (site.process === 'dry' ? 6000 : site.process === 'ice' ? 8000 : site.process === 'water' ? 3500 : 4000)
  url.searchParams.set('rescale', `0,${high}`)
  url.searchParams.set('nodata', '0')
  url.searchParams.set('format', 'png')
  for (const asset of assets) url.searchParams.append('assets', asset)
  return url.toString()
}

function tileUrl(site, assets, zoom, x, y) {
  const url = new URL(`${TILE_API}/${zoom}/${x}/${y}@1x`)
  url.searchParams.set('collection', 'sentinel-2-l2a')
  url.searchParams.set('item', site.item_id)
  url.searchParams.set('format', 'png')
  url.searchParams.set('nodata', '0')
  const high = site.rescale_max ?? (site.process === 'dry' ? 6000 : site.process === 'ice' ? 8000 : site.process === 'water' ? 3500 : 4000)
  url.searchParams.set('rescale', `0,${high}`)
  for (const asset of assets) url.searchParams.append('assets', asset)
  return url.toString()
}

async function getBuffer(url) {
  let last
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'Terrart-localonly/1.0' } })
      if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`)
      return Buffer.from(await res.arrayBuffer())
    } catch (error) {
      last = error
      if (attempt < 3) await new Promise(resolve => setTimeout(resolve, 800 * (attempt + 1)))
    }
  }
  throw last
}

async function getJson(url) {
  let last
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'Terrart-localonly/1.0' } })
      if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`)
      return await res.json()
    } catch (error) {
      last = error
      if (attempt < 3) await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)))
    }
  }
  throw last
}

function wgs84ToUtm(lat, lon, epsg) {
  const zone = Number(epsg) % 100
  const south = Number(epsg) >= 32700
  const a = 6378137.0
  const eccSquared = 0.00669438
  const k0 = 0.9996
  const latRad = lat * Math.PI / 180
  const lonRad = lon * Math.PI / 180
  const origin = ((zone - 1) * 6 - 180 + 3) * Math.PI / 180
  const eccPrimeSquared = eccSquared / (1 - eccSquared)
  const n = a / Math.sqrt(1 - eccSquared * Math.sin(latRad) ** 2)
  const t = Math.tan(latRad) ** 2
  const c = eccPrimeSquared * Math.cos(latRad) ** 2
  const aa = Math.cos(latRad) * (lonRad - origin)
  const m = a * ((1 - eccSquared / 4 - 3 * eccSquared ** 2 / 64 - 5 * eccSquared ** 3 / 256) * latRad
    - (3 * eccSquared / 8 + 3 * eccSquared ** 2 / 32 + 45 * eccSquared ** 3 / 1024) * Math.sin(2 * latRad)
    + (15 * eccSquared ** 2 / 256 + 45 * eccSquared ** 3 / 1024) * Math.sin(4 * latRad)
    - (35 * eccSquared ** 3 / 3072) * Math.sin(6 * latRad))
  const easting = k0 * n * (aa + (1 - t + c) * aa ** 3 / 6
    + (5 - 18 * t + t ** 2 + 72 * c - 58 * eccPrimeSquared) * aa ** 5 / 120) + 500000
  let northing = k0 * (m + n * Math.tan(latRad) * (aa ** 2 / 2
    + (5 - t + 9 * c + 4 * c ** 2) * aa ** 4 / 24
    + (61 - 58 * t + t ** 2 + 600 * c - 330 * eccPrimeSquared) * aa ** 6 / 720))
  if (south) northing += 10000000
  return [easting, northing]
}

function cropWindow(site, width, height, projection) {
  const [west, south, east, north] = site.item_bbox
  const lonSpan = Math.max(0.0001, east - west)
  const latSpan = Math.max(0.0001, north - south)
  const cos = Math.max(0.18, Math.cos(site.lat * Math.PI / 180))
  const wantedLon = site.span_km / (111.32 * cos)
  const wantedLat = site.span_km / 111.32
  let cw = clamp(Math.round(wantedLon / lonSpan * width), 128, width)
  let ch = clamp(Math.round(wantedLat / latSpan * height), 128, height)
  let px = (site.lon - west) / lonSpan * width
  let py = (north - site.lat) / latSpan * height
  // Sentinel-2 previews preserve the native UTM grid, whose swath footprint is
  // diagonal in the square PNG.  Mapping through the native affine transform
  // avoids selecting a transparent corner for scenes near a tile edge.
  if (projection?.epsg && projection?.transform && projection?.shape) {
    // B02/B03/B04/B08 are 10 m bands.  Convert the requested ground span to
    // native pixels before scaling it into the preview PNG; using item_bbox
    // here would overestimate the height for the diagonal Sentinel swath.
    const nativeSpan = site.span_km * 100
    cw = clamp(Math.round(nativeSpan / projection.shape[1] * width), 128, width)
    ch = clamp(Math.round(nativeSpan / projection.shape[0] * height), 128, height)
    const [easting, northing] = wgs84ToUtm(site.lat, site.lon, projection.epsg)
    const t = projection.transform
    const nativeX = (easting - t[2]) / t[0]
    const nativeY = (northing - t[5]) / t[4]
    px = nativeX / projection.shape[1] * width
    py = nativeY / projection.shape[0] * height
  }
  const left = clamp(Math.round(px - cw / 2), 0, width - cw)
  const top = clamp(Math.round(py - ch / 2), 0, height - ch)
  return { left, top, width: cw, height: ch }
}

async function cropAndResize(buffer, site, projection) {
  const image = sharp(buffer, { limitInputPixels: false })
  const meta = await image.metadata()
  const crop = cropWindow(site, meta.width, meta.height, projection)
  return image
    .extract(crop)
    .resize(OUTPUT_SIZE, OUTPUT_SIZE, { fit: 'cover', kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })
}

const MERCATOR_RADIUS = 6378137
const MERCATOR_WORLD = 2 * Math.PI * MERCATOR_RADIUS

function lonLatToWorldPixels(lat, lon, zoom) {
  const scale = 256 * 2 ** zoom
  const clampedLat = clamp(lat, -85.05112878, 85.05112878)
  const latitude = clampedLat * Math.PI / 180
  const x = (lon + 180) / 360 * scale
  const y = (0.5 - Math.asinh(Math.tan(latitude)) / (2 * Math.PI)) * scale
  return { x, y, scale }
}

async function fetchMapWindow(site, assets) {
  const cos = Math.max(0.18, Math.cos(site.lat * Math.PI / 180))
  const projectedSpan = site.span_km * 1000 / cos
  const zoom = clamp(Math.round(Math.log2(MERCATOR_WORLD * 4 / projectedSpan)), 7, 17)
  const center = lonLatToWorldPixels(site.lat, site.lon, zoom)
  const pixelSpan = projectedSpan / MERCATOR_WORLD * center.scale
  const targetSize = Math.max(256, Math.round(pixelSpan))
  const leftWorld = center.x - pixelSpan / 2
  const topWorld = center.y - pixelSpan / 2
  const rightWorld = leftWorld + pixelSpan
  const bottomWorld = topWorld + pixelSpan
  const firstX = Math.floor(leftWorld / 256)
  const lastX = Math.floor((rightWorld - 1e-6) / 256)
  const firstY = Math.floor(topWorld / 256)
  const lastY = Math.floor((bottomWorld - 1e-6) / 256)
  const tileCountX = lastX - firstX + 1
  const tileCountY = lastY - firstY + 1
  if (tileCountX > 12 || tileCountY > 12) throw new Error(`Unexpected tile window ${tileCountX}x${tileCountY}`)

  const jobs = []
  for (let y = firstY; y <= lastY; y++) for (let x = firstX; x <= lastX; x++) {
    jobs.push({ x, y, promise: getBuffer(tileUrl(site, assets, zoom, x, y)) })
  }
  const settled = await Promise.allSettled(jobs.map(job => job.promise))
  const composites = []
  let okTiles = 0
  for (let i = 0; i < jobs.length; i++) {
    const result = settled[i]
    if (result.status !== 'fulfilled') continue
    okTiles++
    composites.push({ input: result.value, left: (jobs[i].x - firstX) * 256, top: (jobs[i].y - firstY) * 256 })
  }
  if (!okTiles) throw new Error(`No rendered Sentinel-2 tiles for ${site.id}`)

  const mosaicWidth = tileCountX * 256
  const mosaicHeight = tileCountY * 256
  const mosaic = await sharp({ create: { width: mosaicWidth, height: mosaicHeight, channels: 4, background: '#10242a' } })
    .composite(composites)
    .png()
    .toBuffer()
  const cropLeft = clamp(Math.round(leftWorld - firstX * 256), 0, mosaicWidth - 1)
  const cropTop = clamp(Math.round(topWorld - firstY * 256), 0, mosaicHeight - 1)
  const cropWidth = clamp(Math.round(pixelSpan), 1, mosaicWidth - cropLeft)
  const cropHeight = clamp(Math.round(pixelSpan), 1, mosaicHeight - cropTop)
  const cutout = await sharp(mosaic)
    .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight })
    .resize(OUTPUT_SIZE, OUTPUT_SIZE, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .ensureAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { ...cutout, zoom, okTiles, tileCount: jobs.length }
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b)
  const position = (sorted.length - 1) * p
  const lo = Math.floor(position)
  const hi = Math.ceil(position)
  if (lo === hi) return sorted[lo]
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (position - lo)
}

// Jacobi eigenvectors for a real symmetric 3x3 matrix.  Returned columns are
// orthonormal eigenvectors; ordering is largest eigenvalue first.
function eigenSymmetric3(matrix) {
  const a = matrix.map(row => row.slice())
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  for (let iteration = 0; iteration < 36; iteration++) {
    let p = 0; let q = 1; let max = Math.abs(a[0][1])
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
      if (Math.abs(a[i][j]) > max) { max = Math.abs(a[i][j]); p = i; q = j }
    }
    if (max < 1e-8) break
    const theta = (a[q][q] - a[p][p]) / (2 * a[p][q])
    const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1))
    const c = 1 / Math.sqrt(t * t + 1)
    const sn = t * c
    const app = a[p][p]; const aqq = a[q][q]; const apq = a[p][q]
    a[p][p] = c * c * app - 2 * sn * c * apq + sn * sn * aqq
    a[q][q] = sn * sn * app + 2 * sn * c * apq + c * c * aqq
    a[p][q] = 0; a[q][p] = 0
    for (let k = 0; k < 3; k++) if (k !== p && k !== q) {
      const akp = a[k][p]; const akq = a[k][q]
      a[k][p] = c * akp - sn * akq; a[p][k] = a[k][p]
      a[k][q] = sn * akp + c * akq; a[q][k] = a[k][q]
    }
    for (let k = 0; k < 3; k++) {
      const vkp = v[k][p]; const vkq = v[k][q]
      v[k][p] = c * vkp - sn * vkq
      v[k][q] = sn * vkp + c * vkq
    }
  }
  const order = [0, 1, 2].sort((i, j) => a[j][j] - a[i][i])
  return { values: order.map(i => a[i][i]), vectors: v.map(row => order.map(i => row[i])) }
}

function percentGamma(raw, width, height, gamma = 0.9) {
  const n = width * height
  const channels = [0, 1, 2].map(channel => {
    const values = []
    for (let i = 0; i < n; i++) values.push(raw[i * 4 + channel])
    return values
  })
  const lo = channels.map(values => percentile(values, 0.02))
  const hi = channels.map(values => percentile(values, 0.98))
  const out = Buffer.alloc(raw.length)
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      const stretched = clamp((raw[i * 4 + c] - lo[c]) / Math.max(1, hi[c] - lo[c]), 0, 1)
      out[i * 4 + c] = clamp(Math.round(255 * Math.pow(stretched, gamma)), 0, 255)
    }
    out[i * 4 + 3] = raw[i * 4 + 3]
  }
  return out
}

async function encode(raw, width = OUTPUT_SIZE, height = OUTPUT_SIZE, mode = 'original') {
  let image = sharp(raw, { raw: { width, height, channels: 4 } })
  if (mode === 'original') image = image.modulate({ saturation: 1.04, brightness: 1.02 })
  if (mode === 'recommended') image = image.modulate({ saturation: 1.14, brightness: 1.04 }).sharpen({ sigma: 0.45 })
  return image.flatten({ background: '#10242a' }).webp({ quality: 92, effort: 5 }).toBuffer()
}

async function writeImage(file, buffer) {
  await fs.writeFile(file, buffer)
}

function sourceLinks(site) {
  const tilejson = new URL('https://planetarycomputer.microsoft.com/api/data/v1/item/tilejson.json')
  tilejson.searchParams.set('collection', 'sentinel-2-l2a')
  tilejson.searchParams.set('item', site.item_id)
  return {
    tilejson: tilejson.toString(),
    original_assets: ['B04', 'B03', 'B02'],
    recommended_assets: site.recommended_assets,
  }
}

async function processSite(site) {
  const folder = path.join(SETS, `site-${site.id}`)
  await fs.mkdir(folder, { recursive: true })
  const links = sourceLinks(site)
  const stac = await getJson(site.stac_item_url)
  const asset = stac.assets?.B02 || {}
  const projection = {
    epsg: stac.properties?.['proj:epsg'],
    transform: asset['proj:transform'],
    shape: asset['proj:shape'],
  }
  const original = await fetchMapWindow(site, links.original_assets)
  const recommended = site.recommended_assets.join(',') === 'B04,B03,B02'
    ? original
    : await fetchMapWindow(site, site.recommended_assets)
  const percentGammaImage = percentGamma(original.data, original.info.width, original.info.height)
  await writeImage(path.join(folder, 'original.webp'), await encode(original.data, original.info.width, original.info.height, 'original'))
  await writeImage(path.join(folder, 'percent-gamma.webp'), await encode(percentGammaImage, original.info.width, original.info.height, 'percent-gamma'))
  await writeImage(path.join(folder, 'recommended.webp'), await encode(recommended.data, recommended.info.width, recommended.info.height, 'recommended'))
  const metadata = {
    ...site,
    image_files: ['original.webp', 'percent-gamma.webp', 'recommended.webp'],
    processing: {
      original: 'Sentinel-2 L2A B04/B03/B02 true-colour RGB, MPC Data API scene rescale',
      percent_gamma: 'Per-channel 2nd–98th percentile stretch followed by gamma correction (gamma=0.90)',
      recommended: `Sentinel-2 L2A ${site.recommended_assets.join('/')}, MPC Data API scene rescale, mild saturation/sharpen`,
    },
    source_urls: links,
    source_projection: projection,
    rendering: {
      method: 'Microsoft Planetary Computer WebMercatorQuad tiles mosaicked and cropped by geographic center',
      zoom: original.zoom,
      original_tiles_requested: original.tileCount,
      original_tiles_received: original.okTiles,
      recommended_tiles_requested: recommended.tileCount,
      recommended_tiles_received: recommended.okTiles,
      rescale_max: site.rescale_max ?? (site.process === 'dry' ? 6000 : site.process === 'ice' ? 8000 : site.process === 'water' ? 3500 : 4000),
    },
    generated_utc: new Date().toISOString(),
  }
  await fs.writeFile(path.join(folder, 'metadata.json'), JSON.stringify(metadata, null, 2) + '\n')
  return { site, folder }
}

function labelSvg(site, kind) {
  const labels = { original: '原图 · TRUE COLOR', 'percent-gamma': '百分比拉伸 + 伽马校正', recommended: '推荐显色 · SPECTRAL' }
  const safe = String(`${site.id}  ${site.roman}  /  ${labels[kind]}`)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  return Buffer.from(`<svg width="400" height="44" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="44" fill="#071319" fill-opacity="0.86"/><text x="14" y="29" fill="#f5f0df" font-family="sans-serif" font-size="16" font-weight="600">${safe}</text></svg>`)
}

async function makeGrid(group) {
  const tileSize = 400
  const kinds = ['original', 'percent-gamma', 'recommended']
  const composites = []
  for (let row = 0; row < kinds.length; row++) {
    for (let col = 0; col < group.length; col++) {
      const site = group[col]
      const folder = path.join(SETS, `site-${site.id}`)
      const file = path.join(folder, `${kinds[row]}.webp`)
      let tile
      if (await fs.stat(file).then(() => true).catch(() => false)) {
        tile = await sharp(file).resize(tileSize, tileSize, { fit: 'cover' }).composite([{ input: labelSvg(site, kinds[row]), top: 0, left: 0 }]).webp({ quality: 90 }).toBuffer()
      } else {
        const svg = `<svg width="400" height="400" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="400" fill="#142229"/><text x="200" y="205" text-anchor="middle" fill="#a7b9b9" font-family="sans-serif" font-size="18">本批次未使用</text></svg>`
        tile = await sharp(Buffer.from(svg)).png().toBuffer()
      }
      composites.push({ input: tile, left: col * tileSize, top: row * tileSize })
    }
    for (let col = group.length; col < 3; col++) {
      const svg = `<svg width="400" height="400" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="400" fill="#142229"/><text x="200" y="205" text-anchor="middle" fill="#8ca0a1" font-family="sans-serif" font-size="18">待补充地点</text></svg>`
      composites.push({ input: await sharp(Buffer.from(svg)).png().toBuffer(), left: col * tileSize, top: row * tileSize })
    }
  }
  const ids = group.map(site => site.id).join('-')
  const output = path.join(GRIDS, `group-${ids}.webp`)
  await sharp({ create: { width: 1200, height: 1200, channels: 4, background: '#071319' } })
    .composite(composites)
    .webp({ quality: 90, effort: 5 })
    .toFile(output)
  return output
}

const processed = []
for (const site of selected) {
  process.stdout.write(`processing ${site.id} ${site.name} ... `)
  try {
    const result = await processSite(site)
    processed.push(result.site)
    console.log('ok')
  } catch (error) {
    console.log(`FAILED: ${error.message}`)
    await fs.writeFile(path.join(SETS, `site-${site.id}-error.json`), JSON.stringify({ site, error: String(error.stack || error) }, null, 2) + '\n')
  }
}

const gridFiles = []
for (let i = 0; i < processed.length; i += 3) gridFiles.push(await makeGrid(processed.slice(i, i + 3)))
const batch = {
  requested_start: start,
  requested_end: end,
  requested_count: selected.length,
  processed_count: processed.length,
  processed_ids: processed.map(site => site.id),
  grids: gridFiles.map(file => path.relative(ROOT, file)),
  generated_utc: new Date().toISOString(),
}
await fs.writeFile(path.join(ROOT, `batch-${start}-${end}.json`), JSON.stringify(batch, null, 2) + '\n')
console.log(JSON.stringify(batch, null, 2))
