// 地形和图钉共用球面投影。北方对应 +Y 轴，中心经度为零时本初子午线正对相机。
import { sites } from './sites.js'

const rad = Math.PI / 180
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const wrap = a => a - 360 * Math.floor((a + 180) / 360)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const start = { lon: -66, lat: 10, zoom: 1 }
const base = import.meta.env.BASE_URL

async function meshRenderer(canvas, map, elevation, context, three) {
  const globe = canvas.parentElement
  const {
    WebGLRenderer, Scene, OrthographicCamera, Texture, RepeatWrapping,
    ShaderMaterial, SphereGeometry, Mesh,
  } = three
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 10)
  camera.position.z = 4
  const texture = new Texture(map)
  texture.wrapS = RepeatWrapping
  texture.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy())
  texture.needsUpdate = true
  const heights = new Texture(elevation)
  heights.needsUpdate = true
  // 地图色值叠加分段明暗、阴影网点和柔和的大气边缘光。
  const material = new ShaderMaterial({
    uniforms: { atlas: { value: texture }, relief: { value: heights } },
    vertexShader: `
    uniform sampler2D relief;
    varying vec2 coords;
    varying vec3 viewNormal;
    void main() {
      coords = uv;
      viewNormal = normalMatrix * normal;
      float h = texture2D(relief, uv).r;
      vec3 raised = position * (1.0 + 0.043 * h * h);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(raised, 1.0);
    }`,
    fragmentShader: `
    uniform sampler2D atlas;
    varying vec2 coords;
    varying vec3 viewNormal;
    void main() {
      vec3 n = normalize(viewNormal);
      vec3 c = texture2D(atlas, coords).rgb;
      float light = dot(n, normalize(vec3(-.58,.64,.61)));
      float dots = length(fract(gl_FragCoord.xy / 5.5) - .5);
      vec3 highlight = vec3(1.0,.99,.76);
      vec3 shade = vec3(.025,.16,.36);
      if(light > .77) c = mix(c,highlight,.10);
      if(light < .16) c = mix(c,shade,.16);
      if(light < -.17) c = mix(c,shade,.24);
      if(light < -.41) c = mix(c,shade,.24);
      if(light < .23 && dots < .15 - .11*light) c *= .86;
      if(n.z < .25 && light > -.35) c = mix(c,vec3(.5,.92,1.),.47);
      if(n.z < .125) c = mix(c,vec3(.91,1.,1.),.75);
      float rim = pow(1.0 - max(n.z, 0.0), 2.4);
      c = mix(c, vec3(.52,.78,.87), rim * .22);
      gl_FragColor = vec4(c,1.);
    }`,
  })
  const sphere = new Mesh(new SphereGeometry(1, 192, 128), material)
  scene.add(sphere)
  return {
    resize(size, zoom, qualityZoom=zoom) {
      const pixels = Math.ceil(size * qualityZoom * Math.min(2,devicePixelRatio||1))
      if(canvas.width !== pixels || canvas.height !== pixels) renderer.setSize(pixels,pixels,false)
    },
    display(size,zoom) {
      globe.style.width = size * zoom+'px'
      globe.style.height = size * zoom+'px'
      globe.style.left = size*(1-zoom)/2+'px'
      globe.style.top = size*(1-zoom)/2+'px'
    },
    draw({lat,lon,zoom}) {
      sphere.rotation.set(rad * lat, -rad * (lon + 90), 0, 'XYZ')
      renderer.render(scene,camera)
    },
  }
}

// 无 WebGL 时用 Canvas 投影同一张地图。动画期间复用各像素的经纬度与光照，只更新经度偏移。
function softwareRenderer(canvas, map) {
  const globe = canvas.parentElement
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
    resize(baseSize, zoom, qualityZoom=zoom) {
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
    display(baseSize,zoom) {
      globe.style.width = baseSize * zoom+'px'
      globe.style.height = baseSize * zoom+'px'
      globe.style.left = baseSize*(1-zoom)/2+'px'
      globe.style.top = baseSize*(1-zoom)/2+'px'
    },
    draw({lat,lon,zoom}) {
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

function projected(lat, lon, view, radius) {
  const pitch = view.lat*rad
  const d = rad*(lon - view.lon)
  const a = Math.cos(lat*rad)
  const b = Math.sin(lat*rad)
  const x = a*Math.sin(d)
  const y = b*Math.cos(pitch)-a*Math.cos(d)*Math.sin(pitch)
  const z = b*Math.sin(pitch)+a*Math.cos(d)*Math.cos(pitch)
  return { x:x*radius, y:-y*radius, z }
}

export function createPlanet(root, onPick) {
  const canvas = root.querySelector('canvas')
  const globe = root.querySelector('.globe')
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
  let drawnZoom = 0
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

  function updateLayers() {
    const radius = size * .5 * view.zoom
    for(let i=0;i<pins.length;i++) {
      const pin = pins[i]
      const point = projected(sites[i].lat,sites[i].lon,view,radius)
      const selected = active === i
      const {x,y,z} = point
      pin.hidden = z < .08
      if(pin.hidden) continue
      pin.classList.toggle('active',selected)
      pin.style.left = (50+100*x/(size*view.zoom))+'%'
      pin.style.top = (50+100*y/(size*view.zoom))+'%'
    }
    const selectedSite = active < 0 ? null : sites[active]
    if(!selectedSite || location.hidden) {
      leader.hidden = true
      return
    }
    const anchor = projected(selectedSite.lat,selectedSite.lon,view,radius)
    const cardWidth = Math.min(location.offsetWidth,size*.56)
    const cardHeight = location.offsetHeight
    const gap = Math.max(16,Math.min(28,size*.035))
    const anchorX = size*.5+anchor.x
    const anchorY = size*.5+anchor.y
    const rightSpace = size-anchorX-8
    const leftSpace = anchorX-8
    let left, top, edgeX, edgeY
    if(Math.max(rightSpace,leftSpace) >= cardWidth+gap) {
      const rightSide = rightSpace >= cardWidth+gap || rightSpace >= leftSpace
      left = clamp(anchorX+(rightSide?gap:-gap-cardWidth),8,size-cardWidth-8)
      top = clamp(anchorY-cardHeight*.5,8,size-cardHeight-8)
      edgeX = rightSide ? left : left+cardWidth
      edgeY = clamp(anchorY,top+12,top+cardHeight-12)
    } else {
      left = clamp(anchorX-cardWidth*.5,8,size-cardWidth-8)
      const below = anchorY+gap+cardHeight <= size-8
      top = below ? anchorY+gap : clamp(anchorY-gap-cardHeight,8,size-cardHeight-8)
      edgeX = clamp(anchorX,left+12,left+cardWidth-12)
      edgeY = below ? top : top+cardHeight
    }
    location.style.width = cardWidth+'px'
    location.style.left = left+'px'
    location.style.top = top+'px'
    const dx = edgeX-anchorX
    const dy = edgeY-anchorY
    leader.hidden = false
    leader.style.left = anchorX+'px'
    leader.style.top = anchorY+'px'
    leader.style.width = Math.hypot(dx,dy)+'px'
    leader.style.rotate = Math.atan2(dy,dx)+'rad'
  }
  function frame(time) {
    const dt = Math.min(100,time-last)/1000
    if(!renderer) return
    if(!dirty && !tween && !running) return
    if(dt < .032 && !dirty) return schedule()
    last = time
    if(tween) {
      const t = clamp((time-tween.start)/tween.duration,0,1)
      const k = .5 - .5*Math.cos(Math.PI*t)
      for (const key of ['lat','lon','zoom']) view[key] = tween.from[key]+(tween.to[key]-tween.from[key])*k
      if(t===1) { tween = null; view.lon = wrap(view.lon) }
    } else if(running) {
      view.lon = wrap(view.lon - dt * .65)
    }
    renderer.display(size,view.zoom)
    const qualityZoom = tween ? Math.min(2.2,Math.ceil(view.zoom*2)/2) : view.zoom
    if(drawnZoom !== qualityZoom) {
      drawnZoom = qualityZoom
      renderer.resize(size,view.zoom,qualityZoom)
    }
    renderer?.draw(view)
    updateLayers()
    dirty = false
    if(tween || running) schedule()
  }
  function schedule() {
    cancelAnimationFrame(raf)
    raf=requestAnimationFrame(frame)
  }
  function moveTo(target, duration=650) {
    const from = tween ? {...tween.to} : {...view}
    const to = {...from,...target}
    to.lon = from.lon + wrap(to.lon - from.lon)
    tween = { from, to, start:performance.now(), duration:reduced.matches?1:duration }
    dirty = true
    schedule()
  }
  function focus(i, zoom=1.12) {
    active = i
    running = false
    moveTo({lon:sites[i].lon, lat:sites[i].lat, zoom}, zoom>1.5?900:720)
  }
  function changeZoom(factor) {
    moveTo({zoom:clamp((tween?.to.zoom ?? view.zoom)*factor,1,2.2)},320)
  }
  function reset() {
    tween = null
    active = -1
    running = !reduced.matches
    moveTo(start)
  }
  root.querySelector('#zoomIn').onclick = () => changeZoom(1.32)
  root.querySelector('#zoomOut').onclick = () => changeZoom(1/1.32)
  root.querySelector('#reset').onclick = reset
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
    const shift = {ArrowLeft:[12,0],ArrowRight:[-12,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key]
    if(!shift) return
    e.preventDefault()
    moveTo({lon:view.lon+shift[0],lat:clamp(view.lat+shift[1],-80,80)},240)
  }

  function resize() {
    size = root.clientWidth
    drawnZoom = 0
    if(renderer) {
      renderer.display(size,view.zoom)
      renderer.resize(size,view.zoom)
    }
    dirty = true
    schedule()
  }
  new ResizeObserver(resize).observe(root)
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
    load('relief.webp'),
    gl ? import('three') : Promise.resolve(null),
  ]).then(async ([atlas, relief, three]) => {
    renderer = gl ? await meshRenderer(canvas,atlas,relief,gl,three) : softwareRenderer(canvas,atlas)
    root.dataset.renderer = gl?'webgl':'canvas'
    root.dataset.ready = 'true'
    canvas.tabIndex = 0
    canvas.style.pointerEvents = 'auto'
    resize()
  }).catch(() => { root.classList.add('unavailable'); root.dataset.ready = 'error' })
  return { focus, reset }
}
