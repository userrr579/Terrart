// 地形和图钉共用球面投影。北方对应 +Y 轴，中心经度为零时本初子午线正对相机。
import { sites } from './sites.js'

const rad = Math.PI / 180
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const wrap = a => a - 360 * Math.floor((a + 180) / 360)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const start = { lon: -66, lat: 10, zoom: 1 }
const base = import.meta.env.BASE_URL

// 无 WebGL 时用 Canvas 投影同一张地图。动画期间复用各像素的经纬度与光照，只更新经度偏移。
function softwareRenderer(canvas, map) {
  const ctx = canvas.getContext('2d')
  const pixels = document.createElement('canvas')
  const w = pixels.width = map.width, h = pixels.height = map.height
  const sample = pixels.getContext('2d')
  sample.drawImage(map,0,0)
  const src = sample.getImageData(0,0,w,h).data
  let size, frame, offsets, light, mask, cachedLat
  function project(lat) {
    const s = Math.sin(lat*rad), c = Math.cos(lat*rad)
    for(let i=0; i<size*size; i++) {
      const x = 2*(i%size)/size - 1
      const y = 1 - 2*Math.floor(i/size)/size
      mask[i] = x*x+y*y <= 1 ? 1 : 0
      const z = Math.sqrt(Math.max(0,1-x*x-y*y))
      const u = w*(1.5 + Math.atan2(x,z*c-y*s)/(2*Math.PI))
      const v = clamp(Math.floor(h*(.5-Math.asin(y*c+z*s)/Math.PI)),0,h-1)
      offsets[i] = v*w + Math.floor(u)%w
      const l = -.58*x+.64*y+.61*z
      light[i] = l < -.35 ? .53 : l < -.17 ? .7 : l < .16 ? .86 : l>.77 ? 1.09 : 1
    }
    cachedLat = lat
  }
  return {
    resize(baseSize, qualityZoom) {
      cachedLat = null
      const dpr = Math.min(2,devicePixelRatio||1)
      size = Math.min(Math.ceil(baseSize * qualityZoom * dpr),1400)
      if(canvas.width === size && canvas.height === size) return
      canvas.width = canvas.height = size
      frame = ctx.createImageData(size,size)
      light = new Float32Array(size*size)
      mask = new Uint8Array(size*size)
      offsets = new Uint32Array(size*size)
    },
    draw({lat,lon}) {
      if (cachedLat !== lat) project(lat)
      const shift = Math.round(w*lon/360)
      const dest = frame.data
      for(let i=0;i<offsets.length;i++) {
        const old = offsets[i]
        const x = old % w + shift
        const start = (old + shift + (x<0 ? w : x>=w ? -w : 0))*4
        const k = light[i]
        dest[i*4] = src[start]*k
        dest[i*4+1] = src[start+1]*k
        dest[i*4+2] = src[start+2]*k + (1-k)*65
        dest[i*4+3] = mask[i]*255
      }
      ctx.putImageData(frame,0,0)
    },
  }
}

function projected(lat, lon, view) {
  const pitch = view.lat*rad
  const d = rad*(lon - view.lon)
  const a = Math.cos(lat*rad)
  const b = Math.sin(lat*rad)
  const x = a*Math.sin(d)
  const y = b*Math.cos(pitch)-a*Math.cos(d)*Math.sin(pitch)
  const z = b*Math.sin(pitch)+a*Math.cos(d)*Math.cos(pitch)
  return { x:(1+x)/2, y:(1-y)/2, z }
}

export function createPlanet(root, onPick) {
  const header = document.querySelector('header')
  const canvas = root.querySelector('canvas')
  const globe = root.querySelector('.globe')
  const sky = root.querySelector('.sky')
  const leader = root.querySelector('.location-leader')
  const location = root.querySelector('.location')
  root.dataset.ready = 'false'
  const pins = sites.map((site, index) => {
    const pin = document.createElement('button')
    pin.className = 'geo-pin'
    pin.innerHTML = '<i class="pin-surface" aria-hidden="true"></i><span>'+site.name+'</span>'
    pin.setAttribute('aria-label','选择'+site.name)
    pin.addEventListener('click', () => onPick(index))
    root.querySelector('.pins').append(pin)
    return pin
  })
  let active = -1, running = !reduced.matches, renderer, drag, tween, hoverPaused = false
  let size = 1, last = 0, dirty = true, raf
  let drawnZoom = 0, targetZoom = 1, maxZoom = 2.2, above = false
  const view = {...start}
  for(const pin of pins) {
    pin.addEventListener('pointerenter',() => {
      if(active < 0 && running) {
        running = false
        hoverPaused = true
      }
    })
    pin.addEventListener('pointerleave',() => {
      if(!hoverPaused) return
      hoverPaused = false
      if(active < 0) {
        running = true
        dirty = true
        schedule()
      }
    })
  }

  function hideLocation() {
    leader.hidden = true
    location.style.visibility = 'hidden'
  }

  function updateLayers() {
    let anchor
    for(let i=0;i<pins.length;i++) {
      const pin = pins[i]
      // Pins use a tiny deterministic display offset when nearby locations
      // would overlap. Focus and metadata still use the source coordinates.
      const {x,y,z} = projected(sites[i].pinLat ?? sites[i].lat,sites[i].pinLon ?? sites[i].lon,view)
      pin.classList.toggle('active',active===i)
      pin.hidden = z < .05
      if(pin.hidden) continue
      pin.style.left = 100*x+'%'
      pin.style.top = 100*y+'%'
      if(active===i) anchor = {x,y}
    }
    // 点位、引线与卡片共用同一次投影，背面和屏幕外的点不保留浮层。
    if(!anchor || location.hidden) return hideLocation()
    const area = root.getBoundingClientRect()
    const disk = globe.getBoundingClientRect()
    const x = disk.left-area.left + disk.width*anchor.x
    const y = disk.top-area.top + disk.height*anchor.y
    if(x<0 || x>area.width || y<0 || y>area.height) return hideLocation()

    // 卡片沿水平方向滑动，允许越过球面。仅当所在一侧的页面空间不足时才换边。
    const width = location.offsetWidth, height = location.offsetHeight
    const gap = clamp(size*.043,20,34)
    const edge = 12
    const headerSpace = Math.max(0,header.getBoundingClientRect().bottom-area.top)
    const fitsAbove = y >= height+gap+edge+headerSpace
    const fitsBelow = y+height+gap+edge <= area.height
    if(!fitsBelow && fitsAbove) above = true
    if(!fitsAbove) above = false
    const left = clamp(x-width/2,edge,area.width-width-edge)
    const top = above ? y-gap-height : y+gap
    location.style.left = left+'px'
    location.style.top = top+'px'
    location.style.visibility = 'visible'
    const dx = clamp(x,left+12,left+width-12)-x
    const dy = above ? -gap : gap
    leader.hidden = false
    leader.style.left = x+'px'
    leader.style.top = y+'px'
    leader.style.width = Math.hypot(dx,dy)+'px'
    leader.style.rotate = Math.atan2(dy,dx)+'rad'
  }

  function frame(time) {
    if(!renderer) return
    const dt = Math.min(100,time-last)/1000
    if(dt < .032 && !dirty) return schedule()
    last = time
    if(tween) {
      const t = clamp((time-tween.start)/tween.duration,0,1)
      const k = .5 - .5*Math.cos(Math.PI*t)
      for (const key of ['lat','lon']) view[key] = tween.from[key]+(tween.to[key]-tween.from[key])*k
      if(t===1) { tween = null; view.lon = wrap(view.lon) }
    } else if(running) {
      view.lon = wrap(view.lon - dt * .65)
    }

    // 滚轮连续输入只改变目标倍率，独立于定位动画和自转。两个渲染器共享相同的画布布局。
    if(view.zoom !== targetZoom) {
      view.zoom += (targetZoom-view.zoom)*(1-Math.exp(-dt*14))
      if(reduced.matches || Math.abs(targetZoom-view.zoom)<.001) view.zoom = targetZoom
      root.style.setProperty('--zoom',view.zoom)
    }
    const zooming = view.zoom !== targetZoom
    const qualityZoom = zooming ? Math.ceil(view.zoom*2)/2 : view.zoom
    if(drawnZoom !== qualityZoom) {
      drawnZoom = qualityZoom
      renderer.resize(size,qualityZoom)
    }
    renderer.draw(view)
    updateLayers()
    if(root.dataset.ready !== 'true') {
      root.dataset.ready = 'true'
      canvas.tabIndex = 0
    }
    dirty = false
    if(tween || running || zooming) schedule()
  }
  function schedule() {
    cancelAnimationFrame(raf)
    raf=requestAnimationFrame(frame)
  }
  function moveTo({lon,lat}, duration=650) {
    const from = {...view}
    const to = {lat, lon:from.lon + wrap(lon - from.lon)}
    tween = { from, to, start:performance.now(), duration:reduced.matches?1:duration }
    dirty = true
    schedule()
  }
  function focus(i, zoom=1) {
    if(i!==active) { above = false; hideLocation() }
    active = i
    running = hoverPaused = false
    targetZoom = Math.max(targetZoom,zoom)
    moveTo(sites[i],720)
  }
  function changeZoom(factor) {
    targetZoom = clamp(targetZoom*factor,.65,maxZoom)
    schedule()
  }
  function reset() {
    active = -1
    targetZoom = 1
    hoverPaused = false
    running = !reduced.matches
    moveTo(start)
  }
  globe.addEventListener('wheel',e => {
    if(!renderer || e.ctrlKey || !e.deltaY) return
    e.preventDefault()
    const unit = e.deltaMode===1 ? 16 : e.deltaMode===2 ? size : 1
    changeZoom(Math.exp(-clamp(e.deltaY*unit,-100,100)*.0016))
  },{passive:false})
  canvas.onpointerdown = e => {
    if(e.button!==0) return
    canvas.setPointerCapture(e.pointerId)
    drag = {x:e.clientX,y:e.clientY,...view}
  }
  canvas.onpointermove = e => {
    if(!drag) return
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y
    if(Math.abs(dx)+Math.abs(dy)<3) return
    drag.moved = true
    if(running) {
      drag.wasRunning = true
      running = false
    }
    tween = null
    view.lon = wrap(drag.lon - dx * 155/size/view.zoom)
    view.lat = clamp(drag.lat + dy * 155/size/view.zoom,-85,85)
    dirty = true
    schedule()
  }
  canvas.onlostpointercapture = () => {
    if(drag?.moved && drag.wasRunning && active < 0) {
      running = true
      schedule()
    }
    drag = null
  }
  canvas.onkeydown = e => {
    if(['+','=','-'].includes(e.key) && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      changeZoom(e.key==='-' ? 1/1.15 : 1.15)
      return
    }
    const shift = {ArrowLeft:[12,0],ArrowRight:[-12,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key]
    if(!shift) return
    e.preventDefault()
    const target = tween?.to ?? view
    moveTo({lon:target.lon+shift[0],lat:clamp(target.lat+shift[1],-80,80)},240)
  }

  function resize() {
    const width = sky.getBoundingClientRect().width
    if(width!==size) {
      size = width
      drawnZoom = 0
    }
    // 放大时球面向页面外延伸，始终把球心和选中的地点留在可操作区域内。
    maxZoom = Math.min(2.2,root.clientWidth*1.55/size)
    targetZoom = Math.min(targetZoom,maxZoom)
    dirty = true
    schedule()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(sky)
  observer.observe(root)
  observer.observe(location)
  const load = async path => {
    const img = new Image()
    img.decoding = 'async'
    img.fetchPriority = 'high'
    img.src = base+'globe/'+path
    await img.decode()
    return img
  }
  const gl = canvas.getContext('webgl2', {alpha:true,antialias:true})
  Promise.all([
    load('atlas.webp'),
    gl && load('relief.webp'),
    gl && import('./mesh.js'),
  ]).then(([atlas, relief, mesh]) => {
    renderer = gl ? mesh.meshRenderer(canvas,atlas,relief,gl) : softwareRenderer(canvas,atlas)
    root.dataset.renderer = gl?'webgl':'canvas'
    resize()
  }).catch(() => { root.classList.add('unavailable'); root.dataset.ready = 'error' })
  return { focus, reset }
}
