#!/usr/bin/env node
/* Apply the user's latest replacements and refresh exact live STAC metadata. */
import fs from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const manifestPath = path.join(root, 'manifest', 'sites.json')
const sites = JSON.parse(await fs.readFile(manifestPath, 'utf8'))

const changes = {
  '27': {
    item_id: 'S2C_MSIL2A_20260919T143741_R096_T19KFT_20260919T174907',
    preferred_months: [5, 6, 7, 8, 9, 10],
    recommended_assets: ['B12', 'B08', 'B04'],
    caption: '干季盐壳纹理与浅色盐盘铺开，细小的地表脉络从湖心向外分叉。',
    span_km: 12,
    rescale_max: 11000,
  },
  '31': {
    item_id: 'S2B_MSIL2A_20260531T085549_R007_T35SLA_20260531T130423',
    preferred_months: [5, 6, 9, 10],
    span_km: 12,
  },
  '41': {
    name: '图尔卡纳湖',
    roman: 'Lake Turkana',
    country: '肯尼亚 · Kenya',
    terrain: '沙漠湖 · 火山岛',
    lat: 3.5,
    lon: 36.0,
    preferred_months: [6, 7, 8, 9],
    process: 'wet',
    recommended_assets: ['B08', 'B04', 'B03'],
    span_km: 16,
    caption: '沙漠高原环抱碧绿色湖面，火山岛点缀在湖中。',
    item_id: 'S2B_MSIL2A_20260719T074609_R135_T36NZJ_20260719T101630',
  },
  '42': {
    item_id: 'S2B_MSIL2A_20260322T005659_R002_T53JQJ_20260322T033828',
    preferred_months: [1, 2, 3, 4],
    recommended_assets: ['B12', 'B08', 'B04'],
    recommended_assets: ['B08', 'B04', 'B03'],
    caption: '雨季水面和浅色盐壳在湖盆中勾出不规则的明暗边界。',
    span_km: 20,
    rescale_max: 7000,
  },
  '53': {
    item_id: 'S2C_MSIL2A_20260731T105621_R094_T30SUG_20260731T144309',
    span_km: 16,
  },
  '67': {
    name: '伦索伊斯马拉年塞斯国家公园',
    roman: 'Lençóis Maranhenses',
    country: '巴西 · Brazil',
    terrain: '白色沙丘 · 季节潟湖',
    lat: -2.55,
    lon: -43.12,
    preferred_months: [7, 8, 9],
    process: 'wet',
    recommended_assets: ['B08', 'B04', 'B03'],
    span_km: 18,
    rescale_max: 8000,
    caption: '白色沙丘间散布蓝绿季节潟湖，水与沙勾出细密弧线。',
    item_id: 'S2A_MSIL2A_20260818T132251_R038_T23MQT_20260818T204614',
  },
}

for (const [id, change] of Object.entries(changes)) {
  const site = sites.find(entry => entry.id === id)
  if (!site) throw new Error(`Missing site ${id}`)
  Object.assign(site, change)
  const url = `https://planetarycomputer.microsoft.com/api/stac/v1/collections/sentinel-2-l2a/items/${site.item_id}`
  let lastError
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
      const item = await response.json()
      site.date_utc = item.properties.datetime
      site.cloud_cover_pct = item.properties['eo:cloud_cover']
      site.mgrs_tile = item.properties['s2:mgrs_tile']
      site.item_bbox = item.bbox
      site.stac_item_url = url
      site.data_api_base = 'https://planetarycomputer.microsoft.com/api/data/v1/item/tiles/WebMercatorQuad'
      console.log(`${id} ${site.name}: ${site.date_utc.slice(0, 10)} ${Number(site.cloud_cover_pct).toFixed(2)}% ${site.mgrs_tile}`)
      lastError = null
      break
    } catch (error) {
      lastError = error
      if (attempt < 3) await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 800))
    }
  }
  if (lastError) throw lastError
}

if (sites.some(site => site.id === '20')) throw new Error('Id 20 must remain deleted')
if (sites.length !== 57) throw new Error(`Expected 57 retained sites, got ${sites.length}`)
await fs.writeFile(manifestPath, JSON.stringify(sites, null, 2) + '\n')
