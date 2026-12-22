// 地形、图钉和云层共用正交投影。北方对应 +Y 轴，中心经度为零时本初子午线正对相机。
import { sites } from './sites.js'
import { cloud, mapPin, icon } from './art.js'

const rad = Math.PI / 180
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const wrap = a => a - 360 * Math.floor((a + 180) / 360)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const start = { lon: -66, lat: 10, zoom: 1 }
const base = import.meta.env.BASE_URL

async function meshRenderer(canvas, map, elevation, context) {
  const {
    WebGLRenderer, Scene, OrthographicCamera, Texture, RepeatWrapping,
    ShaderMaterial, SphereGeometry, Mesh,
  } = await import('three')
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
  // 直接使用地图的 RGB 色值，叠加分段明暗、阴影网点和轮廓高光，保留漫画质感。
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
      gl_FragColor = vec4(c,1.);
    }`,
  })
  const sphere = new Mesh(new SphereGeometry(1, 320, 200), material)
  scene.add(sphere)
  return {
    resize: size => renderer.setSize(size,size,false),
    draw({lat,lon,zoom}) {
      sphere.rotation.set(rad * lat, -rad * (lon + 90), 0, 'XYZ')
      sphere.scale.setScalar(zoom)
      renderer.render(scene,camera)
    },
  }
}

// 无 WebGL 时用 Canvas 投影同一张地图。自转期间复用各像素的经纬度和光照，只更新经度偏移。
function softwareRenderer(canvas, map) {
  const ctx = canvas.getContext('2d')
  const pixels = document.createElement('canvas')
  const w = pixels.width = map.width, h = pixels.height = map.height
  const sample = pixels.getContext('2d')
  sample.drawImage(map,0,0)
  const src = sample.getImageData(0,0,w,h).data
  let size, frame, offsets, light, cachedLat, cachedZoom
  function project(lat, zoom) {
    const s = Math.sin(lat*rad), c = Math.cos(lat*rad)
    for(let i=0; i<size*size; i++) {
      const x = (2*(i%size)/size - 1)/zoom
      const y = (1 - 2*Math.floor(i/size)/size)/zoom
      const z = Math.sqrt(Math.max(0,1-x*x-y*y))
      const u = w*(1.5 + Math.atan2(x,z*c-y*s)/(2*Math.PI))
      const v = clamp(Math.floor(h*(.5-Math.asin(y*c+z*s)/Math.PI)),0,h-1)
      offsets[i] = v*w + Math.floor(u)%w
      const l = -.58*x+.64*y+.61*z
      light[i] = l < -.35 ? .53 : l < -.17 ? .7 : l < .16 ? .86 : l>.77 ? 1.09 : 1
    }
    cachedLat = lat
    cachedZoom = zoom
  }
  return {
    resize(n) {
      cachedLat = null
      size = canvas.width = canvas.height = Math.min(n,760)
      frame = ctx.createImageData(size,size)
      light = new Float32Array(size*size)
      offsets = new Uint32Array(size*size)
    },
    draw({lat,lon,zoom}) {
      if (cachedLat !== lat || cachedZoom !== zoom) project(lat,zoom)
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
        dest[i*4+3] = 255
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
  const spin = root.querySelector('#spin')
  const pins = sites.map((site, index) => {
    const pin = document.createElement('button')
    pin.className = 'geo-pin'
    pin.innerHTML = mapPin + '<span>'+site.name+'</span>'
    pin.setAttribute('aria-label','选择'+site.name)
    pin.addEventListener('click', () => onPick(index))
    root.querySelector('.pins').append(pin)
    return pin
  })
  // 云层略高于地表。拖动时跟随视角，自动播放时沿反方向漂移。
  const clouds = [
    [24,-144,26,0,-8], [7,-118,13,2,3], [-24,-126,20,1,-10],
    [-43,-90,19,2,6], [-5,-20,16,2,-6], [5,17,25,0,8],
    [56,-88,18,1,3], [29,-38,19,0,2], [-12,70,24,1,-3],
    [49,77,24,0,6], [5,118,16,2,-8], [24,172,22,1,-6],
    [-29,144,27,0,6], [60,-174,17,2,10], [-50,27,22,2,0]
  ].map(([lat,lon,width,type,angle]) => {
    const node = document.createElement('div')
    node.className = 'cloud'
    node.innerHTML = cloud(type)
    node.style.width = width+'%'
    node.style.rotate = angle+'deg'
    root.querySelector('.clouds').append(node)
    return {lat,lon,node}
  })
  let active = 0, running = !reduced.matches, drift = 0, renderer, drag, tween
  let size = 1, last = 0, dirty = true, raf
  const view = {...start}

  function showSpin() {
    spin.innerHTML = icon(running ? 'pause' : 'play')
    const action = running ? '暂停自转' : '恢复自转'
    spin.setAttribute('aria-label',action)
    spin.title = action
  }
  function pause() {
    running = false
    showSpin()
  }
  function updateLayers() {
    const radius = size * .5 * view.zoom
    const placed = []
    // 先放置选中点，再错开投影后相互重叠的图钉，用引线指向原坐标。
    const order = [active,...pins.keys()].filter((i,k)=>k===0 || i!==active)
    for(const i of order) {
      const pin = pins[i]
      const point = projected(sites[i].lat,sites[i].lon,view,radius)
      const selected = active === i
      const {x,y,z} = point
      pin.hidden = z < .14 || Math.hypot(x,y) > size*.504
      if(pin.hidden) continue
      let dx = 0, dy = 0
      const gap = Math.max(26, Math.min(43, size*.062))
      for (let attempt=0;attempt<12;attempt++) {
        if(!placed.some(p => Math.hypot(x+dx-p.x,(y+dy-p.y)*.77) < gap)) break
        const phi = (attempt*137 - 115) * rad
        dx = Math.cos(phi)*gap*(1+attempt*.05)
        dy = Math.sin(phi)*gap*(1+attempt*.05)
      }
      placed.push({x:x+dx,y:y+dy})
      pin.classList.toggle('active',selected)
      pin.style.transform = 'translate('+ (x+dx).toFixed(2)+'px,'+ (y+dy).toFixed(2)+'px) translate(-50%,-86%)'
      pin.style.setProperty('--length',Math.hypot(dx,dy)+'px')
      pin.style.setProperty('--direction',Math.atan2(-dy,-dx)+'rad')
    }
    for(const item of clouds) {
      const p = projected(item.lat, item.lon+drift,view,radius*1.038)
      const opacity = clamp((p.z+.2)*4,0,1)*clamp(2.25-view.zoom,0,1)
      item.node.hidden = opacity===0
      if(item.node.hidden) continue
      item.node.style.opacity = opacity
      item.node.style.transform = 'translate(-50%,-50%) scale('+ (.89+Math.max(0,p.z)*.16)+')'
      item.node.style.left = (50+100*p.x/size)+'%'
      item.node.style.top = (50+100*p.y/size)+'%'
    }
  }
  function frame(time) {
    const dt = Math.min(100,time-last)/1000
    if(!dirty && !tween && !running) return
    if(dt < .032 && !dirty) return schedule()
    last = time
    if(tween) {
      const t = clamp((time-tween.start)/tween.duration,0,1)
      const k = .5 - .5*Math.cos(Math.PI*t)
      for (const key of ['lat','lon','zoom']) view[key] = tween.from[key]+(tween.to[key]-tween.from[key])*k
      if(t===1) { tween = null; view.lon = wrap(view.lon) }
    } else if(running) {
      // 地表每秒向东转 0.65°，云层相对地表向西漂移 1.01°，画面中净向西 0.36°。
      view.lon = wrap(view.lon - dt * .65)
      drift = wrap(drift - dt * 1.01)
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
    if(running) pause()
    moveTo({lon:sites[i].lon, lat:sites[i].lat, zoom}, zoom>1.5?900:720)
  }
  function resume() {
    running = true
    showSpin()
    moveTo({zoom:1,lat:clamp(view.lat,-35,35)})
  }
  function changeZoom(factor) {
    pause()
    moveTo({zoom:clamp((tween?.to.zoom ?? view.zoom)*factor,1,3.5)},320)
  }
  function reset() {
    tween = null
    running = !reduced.matches
    drift = 0
    showSpin()
    moveTo(start)
  }
  spin.onclick = () => running ? pause() : resume()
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
    if(running) pause()
    tween = null
    view.lon = wrap(drag.lon - dx * 155/size/view.zoom)
    view.lat = clamp(drag.lat + dy * 155/size/view.zoom,-85,85)
    dirty = true
    schedule()
  }
  canvas.onlostpointercapture = () => { drag = null }
  canvas.onkeydown = e => {
    const shift = {ArrowLeft:[12,0],ArrowRight:[-12,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key]
    if(!shift) return
    e.preventDefault()
    pause()
    moveTo({lon:view.lon+shift[0],lat:clamp(view.lat+shift[1],-80,80)},240)
  }

  function resize() {
    size = canvas.clientWidth
    renderer?.resize(Math.ceil(size * Math.min(2,devicePixelRatio||1)))
    dirty = true
    schedule()
  }
  showSpin()
  new ResizeObserver(resize).observe(canvas)
  const load = async path => {
    const img = new Image()
    img.src = base+'globe/'+path
    await img.decode()
    return img
  }
  Promise.all([load('atlas.webp'), load('relief.png')]).then(async ([atlas, relief]) => {
    const gl = canvas.getContext('webgl2', {alpha:true,antialias:true})
    renderer = gl ? await meshRenderer(canvas,atlas,relief,gl) : softwareRenderer(canvas,atlas)
    root.dataset.renderer = gl?'webgl':'canvas'
    resize()
  }).catch(() => { root.classList.add('unavailable') })
  return { focus, reset }
}
