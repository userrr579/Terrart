// 数据来源和目录见 README。按有符号 16 位整数逐行读取未压缩的 NOAA 高程，保留海平面以下的负值。
import fs from 'node:fs'
import sharp from 'sharp'

const dir = 'local-only/elevation/'
const tiff = fs.readFileSync(dir + 'ETOPO1_Bed_g_geotiff.tif')
const tags = {}
const ifd = tiff.readUInt32LE(4)
for (let j = 0; j < tiff.readUInt16LE(ifd); j++) {
  const i = ifd + 2 + 12 * j
  tags[tiff.readUInt16LE(i)] = tiff.readUInt32LE(i + 8)
}
if (tiff.toString('ascii', 0, 2) !== 'II' || tags[256] !== 21601 || tags[257] !== 10801 ||
  tags[258] !== 16 || tags[259] !== 1 || tags[278] !== 1 || tags[339] !== 2) {
  throw new Error('Expected ETOPO1_Bed_g_geotiff.tif, 1 arc-minute grid')
}
const W = 2048, H = W / 2, N = W * H
const raster = { width: W, height: H, channels: 1 }
const meter = new Float32Array(N)
const spacing = 21600 / W
for (let y = 0; y < 10800; y++) {
  const offset = tiff.readUInt32LE(tags[273] + 4 * y)
  const row = Math.floor((y + .5) / spacing) * W
  for (let x = 0; x < 21600; x++) {
    meter[row + Math.floor((x + .5) / spacing)] += tiff.readInt16LE(offset + 2 * x)
  }
}
for (let i = 0; i < N; i++) {
  const count = x => Math.ceil((x + 1) * spacing - .5) - Math.ceil(x * spacing - .5)
  meter[i] /= count(Math.floor(i / W)) * count(i % W)
}

// 用独立的矢量海岸线保留小岛、内陆湖泊和基岩低于海平面的冰盖，主要河流用浅色线绘制。
function paths(type, rank) {
  const { features } = JSON.parse(fs.readFileSync(dir + 'natural/' + type + '.json'))
  function draw(coords) {
    if (typeof coords[0][0] !== 'number') return coords.map(draw).join('')
    return 'M' + coords.map(([x, y]) =>
      ((180+x)*W/360).toFixed(1) + ' ' + ((90-y)*W/360).toFixed(1)).join('L')
  }
  return features.filter(f => (f.properties.scalerank || 0) <= rank)
    .map(f => '<path d="' + draw(f.geometry.coordinates) + '"/>').join('')
}
function mask(content) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'"><rect width="100%" height="100%"/>'+content+'</svg>'
  return sharp(Buffer.from(svg)).removeAlpha().greyscale().raw().toBuffer()
}
const land = await mask('<g fill="white" fill-rule="evenodd">'+paths('land',3)+'</g>'+paths('lakes',3))
const rivers = await mask('<g fill="none" stroke="white" stroke-width="1.4">'+ paths('rivers_lake_centerlines',2) +'</g>')
const blur = (arr, sigma) => sharp(arr,{raw:raster}).blur(sigma).greyscale().raw().toBuffer()
const coast = await blur(land, 2.4)
const shelf = await blur(land, 9)
const height = Buffer.alloc(N)
for(let i=0;i<N;i++) {
  height[i] = land[i] > 128 ? Math.min(255,Math.sqrt(Math.max(meter[i],0))*3.35) : 0
}
const medium = await blur(height, 1.8)
const broad = await blur(height, 6)
const shading = Buffer.alloc(N*3)
const palette = {
  ice: [250,250,230], snow: [216,239,229], rock: [182,125,74], sun: [252,210,112],
  sand: [237,174,87], field: [188,209,95], moss: [133,194,91], grass: [91,174,99], forest: [58,149,97],
  blue: [38,145,216], sea: [47,167,224], ocean: [55,185,230], shallow: [57,203,221],
  surf: [97,227,218], foam: [169,247,222], ink: [25,71,78], shadow:[28,87,104]
}
const mix = (a,b,t) => a.map((v,k) => v * (1-t) + b[k]*t)
const p = palette
for(let i=0;i<N;i++) {
  const x = i % W, y = Math.floor(i / W)
  const lat = 90 - y * 360 / W, lon = x * 360 / W - 180
  const abs = Math.abs(lat)
  const h = meter[i], mid = medium[i], b = broad[i]
  const noise = Math.sin(x*.13 + y*.051)*Math.cos(y*.16) + .5*Math.sin(x*.021-y*.2) + .3*Math.cos(x*.7+y*.3)
  const grain = Math.sin(i*.3197 + Math.sin(13*i)*17)*3
  let c
  if(land[i] > 127) {
    const arid = (u,v,rx,ry) => ((lon-u)/rx)**2 + ((lat-v)/ry)**2 < 1 + noise*.08 + .1*Math.cos(x*.04 + y*.07)
    const dry = arid(12,23,30,9) || arid(44,24,14,11) || arid(134,-26,15,10) ||
      arid(-111,31,8,10) || arid(17,-23,7,9) || arid(80,39,25,7)
    const polar = lat < -60 || lat > 71 || (lat > 60 && lon > -62 && lon < -20)
    const z = .45 * mid + .3 * b + .25 * height[i] + noise*5
    const vegetation = .29*z + 7*Math.cos(y*.044) + 5*Math.sin(x*.046+y*.02) + noise*4
    c = vegetation < 7 ? p.forest : vegetation < 17 ? p.grass : vegetation < 28 ? p.moss : p.field
    if(z > 114 || dry) c = z > 159 ? p.rock : z > 116 || (dry && vegetation>22) ? p.sand : p.sun
    if (polar || (h > 4000-abs*22 && mid > 171)) c = z > 132 || polar ? p.ice : p.snow

    // 在两种尺度上计算坡度，将明暗分级以突出山脊。
    const slope = (medium[i+2] - medium[i-2] + medium[i+W*2] - medium[i-W*2]) * .54 +
      (broad[i+5*W+5]-broad[i-5*W-5]) * .36
    if(slope < -8) c = mix(c,p.shadow,slope<-38?.57:slope<-20?.39:.2)
    if(slope > 7) c = mix(c,z>126 || polar?p.ice:p.sun,slope>34?.56:slope>18?.34:.18)
    if (h > 1600 && mid > 125 && height[i] - mid > 8 && slope>1) c = p.ice
    if(rivers[i]) c = mix(c,p.blue, rivers[i]/360)
    if(coast[i]<200) c = mix(c,p.ink,.81)
    else if(coast[i]<245) c = mix(c,p.sun,.41)
  } else {
    const depth = -h + noise*150
    c = depth < 100 ? p.surf : depth<750 ? p.shallow : depth<3000 ? p.ocean :
      depth<4700 ? p.sea : p.blue
    if(shelf[i]>12) c = mix(c,p.surf,shelf[i]>55?.83:.36)
    if(coast[i]>43) c = p.ink
    else if(coast[i]>3) c = p.foam
    else if(shelf[i]>58 && shelf[i]<67) c = mix(c,p.foam,.72)
  }
  for(let k=0;k<3;k++) shading[i*3+k] = Math.min(255,c[k]+grain)
}
fs.mkdirSync('public/globe',{recursive:true})
// 沿纬线添加少量水纹。
let seed=122
const random = () => ((seed = seed*16807%2147483647)/2147483647)
let strokes = ''
for (let j=0; j<580; j++) {
  const x=Math.floor(random()*W), y=Math.floor((.12+.76*random())*H)
  if(shelf[y*W+x] || land[y*W+x]) continue
  const scale = (.45 + random()*.85).toFixed(2)
  const d = random()<.24 ? 'M-16 0q4 6 9 0 4 6 9 0 4 6 9 0' :
    random()<.45 ? 'M-10 0H7m6 0h4m-21 6h8' : 'M-6 0h10'
  strokes += '<path transform="translate('+x+' '+y+') scale('+scale+')" d="'+d+'"/>'
}
const waves = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'"><g stroke="#d0ffff" opacity=".64" stroke-width="2.7" stroke-linecap="round" fill="none">'+strokes+'</g></svg>')
await sharp(shading,{raw:{ ...raster, channels:3 }}).composite([{ input:waves }]).webp({quality:91,effort:5}).toFile('public/globe/atlas.webp')
await sharp(medium,{raw:raster}).resize(W/2).greyscale().webp({quality:95,effort:5}).toFile('public/globe/relief.webp')
