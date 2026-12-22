// 从已经显色的作品生成网页预览，保留完整的方形构图。
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const sourceDirectory = 'local-only/source/地球色谱_Sentinel2/01_单图'
const files = await fs.readdir(sourceDirectory)
const found = new Set()
for (const directory of ['gallery', 'thumbnails']) {
  await fs.mkdir('public/' + directory, { recursive: true })
}
for (const file of files.sort()) {
  const match = /^(0[1-9]|1[0-2])_.+?_(0[0-9])_.+\.(jpe?g|png)$/i.exec(file)
  if (!match) continue
  const output = 'site-' + match[1] + '-' + match[2] + '.webp'
  if (found.has(output)) throw new Error('Duplicate image ' + file)
  found.add(output)
  const photo = sharp(path.join(sourceDirectory, file)).rotate()
  await Promise.all([
    photo.clone().resize(1080).webp({ quality: 81 }).toFile('public/gallery/' + output),
    photo.clone().resize(216).webp({ quality: 76 }).toFile('public/thumbnails/' + output),
  ])
}
if (found.size !== 120) throw new Error('Expected 120 previews, got ' + found.size)
