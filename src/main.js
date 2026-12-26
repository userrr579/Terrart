import './style.css'
import { sites, studies, picture, coordinates } from './sites.js'
import { icon, plane, satellite, star } from './art.js'
import { createPlanet } from './planet.js'

const $ = selector => document.querySelector(selector)
const pad = n => String(n).padStart(2, '0')
const button = (id, glyph, name) => `<button type="button" id="${id}" title="${name}" aria-label="${name}">${icon(glyph)}</button>`
const assets = import.meta.env.BASE_URL
const seasons = [['field','春'],['sun','夏'],['leaf','秋'],['ice','冬']]
const steps = ['预报卫星过境', '筛选无云影像', '下载预览图']
const state = { index:-1, study:0, year:2024, phase:'idle', folded:false }
const current = () => sites[state.index < 0 ? 0 : state.index]
const country = site => site.country.split(' · ')[0]
const terrain = site => `<span class="terrain" style="--terrain:${site.color}">${icon(site.icon)}${site.terrain}</span>`
const catalogImage = site => site.available === false
  ? '<span class="catalog-pending">点位已加入<br>影像待补</span>'
  : `<img src="${picture(site,0,true)}" loading="lazy" alt="">`

$('#app').innerHTML = `
  <header>
    <button id="home" class="brand" title="返回初始视图">
      <img src="${assets}planet.svg" alt=""><b>Terrart</b>
    </button>
    <div class="nav">
      <button class="paper" id="collection">${icon('book')}精选地点<span>${sites.length}</span>${icon('down')}</button>
      <button class="paper" id="random">${icon('dice')}随机一站</button>
      ${button('help','help','使用说明与数据来源')}
    </div>
  </header>
  <section class="map" aria-label="地球与精选点位">
    <div class="sky" aria-hidden="true">
      <div class="airplane">${plane}</div>
      <i class="spark s1">${star}</i><i class="spark s2">${star}</i><i class="spark s3">${star}</i>
    </div>
    <div class="globe">
      <canvas tabindex="-1" aria-label="拖动地球或按方向键旋转，滚动鼠标滚轮或按加减键缩放"></canvas>
      <div class="pins"></div>
    </div>
    <i class="location-leader" aria-hidden="true" hidden></i>
    <article class="location paper" hidden>
      <div class="location-body">
        <button id="place" title="定位当前点位"></button>
        <button id="search" aria-label="搜索卫星影像" title="搜索卫星影像（演示）">${icon('search')}</button>
      </div>
    </article>
  </section>

  <div class="workspace">
    <section class="viewer" aria-label="遥感影像与艺术显色">
      <div class="viewer-splash">
        <h1 class="sr-only">地球色谱</h1>
        <span class="eyebrow">SATELLITE FIELD NOTES · 2024—2026</span>
        <img class="splash-title" alt="地球色谱" src="${assets}fonts/title.svg">
        <p>沿着地貌，寻找地球的颜色。</p>
        <small>拖动旋转 · 滚轮缩放 · 点击圆点选址</small>
        <div class="splash-satellite">${satellite('cover')}</div>
      </div>
      <div class="viewer-prompt" hidden>
        <span class="eyebrow" id="promptEyebrow"></span>
        <h2 id="promptTitle" aria-live="polite"></h2>
        <p class="prompt-description">点击地名旁的放大镜，查找卫星影像。</p>
        <section id="progress" aria-label="卫星影像检索进度" hidden>
          <div class="reading">
            <div class="signal">${satellite('search')}</div>
            <div><strong>正在搜索卫星影像</strong><small role="status"></small></div>
          </div>
          <div class="progress-steps">
            ${steps.map((label,i)=>`
              <div class="progress-step">
                <span class="step-id" aria-hidden="true"><span>${pad(i+1)}</span>${icon('check')}</span>
                <b>${label}</b><output aria-hidden="true">0%</output>
                <div class="track" role="progressbar" aria-label="${label}" aria-valuenow="0"><i></i></div>
              </div>`).join('')}
          </div>
        </section>
      </div>
      <figure id="print" class="paper" hidden>
        <button class="photo" type="button" aria-label="放大查看影像">
          <img id="photo" alt="">
          <span class="enlarge">${icon('expand')}</span>
          <span id="error" hidden>加载失败，点击重试</span>
          <span class="flash">${star}${star}${star}</span>
        </button>
        <figcaption>
          <div><strong id="caption"></strong><span id="meta"></span></div>
          <a id="save" class="paper" title="保存当前图片" download>${icon('download')}保存图片</a>
        </figcaption>
      </figure>
      <aside id="rail" aria-label="切换显色效果" hidden>
        <div class="satellite">${satellite('studies')}</div>
        <h2>${icon('sparkle')}显色样片</h2>
        <div id="studies"></div>
        <div id="developing" role="status" hidden>${icon('palette')}<b>正在显色</b><span>生成 9 种艺术显色</span></div>
      </aside>
      <button type="button" class="fold" id="fold" aria-label="收起样片" title="收起样片" aria-expanded="true" aria-controls="rail" hidden>${icon('right')}</button>
    </section>

    <section class="timeline paper" aria-label="年度影像时间尺" hidden>
      <div class="year">
        ${button('prev','left','上一年')}<button id="year" title="回到当前影像年份"></button>${button('next','right','下一年')}
      </div>
      <div class="ruler">
        <div class="seasons">${seasons.map(([key,label])=>`<span>${icon(key)}${label}</span>`).join('')}</div>
        <div class="marks"></div>
        <div class="months">${Array.from({length:12}, (_,i)=>`<span>${i+1}</span>`).join('')}</div>
        <button id="dateTag"></button>
      </div>
    </section>
  </div>

  <dialog id="catalog">
    <div class="dialog-title"><h2>${icon('book')}精选地点</h2>${button('closeCatalog','close','关闭地点图鉴')}</div>
    <div class="index-list">${sites.map((site,i)=>`<button data-site="${i}">
      ${catalogImage(site)}
      <span><strong>${site.name}</strong><small>${country(site)} · ${site.date}</small>${terrain(site)}</span>
    </button>`).join('')}</div>
  </dialog>
  <dialog id="guide">
    <div class="dialog-title"><h2>${icon('help')}地球色谱</h2>${button('closeGuide','close','关闭说明')}</div>
    <p>地球会缓慢自转。拖动或按方向键旋转，使用鼠标滚轮或加减键缩放。点击圆点或从「精选地点」选择地貌后，地球会自动停下。点击左上角 Terrart 返回首页。</p>
    <p>点地名旁的放大镜，预演卫星过境预报、云影筛选和样片下载。查询完成后，时间尺会标记主景的 UTC 日期。切换到相邻年份再搜索，可查看跨年提示。</p>
     <p>点击小图切换显色效果，点击大图查看细节。保存的是当前预览图。网页已先接入全部地球点位；新增点位的影像素材将在后续批次补充。</p>
    <h3>影像与地形资料</h3>
    <p lang="en">Contains modified Copernicus Sentinel data (2024–2026). Source: <a href="https://planetarycomputer.microsoft.com/dataset/sentinel-2-l2a" target="_blank" rel="noreferrer">Microsoft Planetary Computer, Sentinel-2 L2A</a>.</p>
    <p>地球浮雕基于 <a href="https://www.ncei.noaa.gov/products/etopo-global-relief-model" target="_blank" rel="noreferrer">NOAA ETOPO1</a>，海岸和水系取自 <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>。地形起伏和颜色经过艺术化夸张。</p>
    <p>字体采用思源黑体系列 Noto Sans SC、马善政毛笔楷书、Lilita One 和 Caveat（SIL OFL 1.1）。</p>
  </dialog>
  <dialog id="lightbox">
    <div class="dialog-title"><h2></h2>${button('closeLightbox','close','关闭放大图')}</div>
    <div class="large">
      <img alt="">
      ${button('prevImage','left','上一张样片')}${button('nextImage','right','下一张样片')}
    </div>
    <p></p><small></small>
  </dialog>
  <div id="message" role="status"></div>
`
const planet = createPlanet($('.map'), chooseSite)
let toastTimeout
function notify(text) {
  $('#message').textContent = text
  clearTimeout(toastTimeout)
  toastTimeout = setTimeout(() => { $('#message').textContent = '' }, 2800)
}

function renderDate() {
  $('.timeline').hidden = state.phase !== 'ready'
  if($('.timeline').hidden) return
  const {year} = state
  const site = current()
  const y0 = Date.UTC(year,0,1)
  const offset = (Date.parse(site.date) - y0) / (Date.UTC(year+1,0,1) - y0)
  $('#year').textContent = year
  const tag = $('#dateTag')
  tag.hidden = offset<0 || offset>=1
  if(!tag.hidden) {
    tag.textContent = site.date.slice(5).replace('-','.')
    tag.setAttribute('aria-label',site.name+' '+site.date+' 主景')
    tag.style.left = 100*offset+'%'
    tag.title = site.name+' · '+site.date+' UTC'
  }
}

function renderPlace() {
  $('.location').hidden = state.index < 0
  document.querySelectorAll('[data-site]').forEach((b,i) => b.setAttribute('aria-pressed',i===state.index))
  if(state.index < 0) return
  const site = current()
  const pending = site.available === false
  $('#promptEyebrow').textContent = country(site)+' · '+site.roman.toUpperCase()
  $('#place').innerHTML = `<span>${icon('pin')}<strong>${site.name}</strong></span>
    <small>${country(site)}${terrain(site)}</small>`
  $('#promptTitle').textContent = site.name
  $('.prompt-description').textContent = pending ? '点位已加入地球，影像素材将在后续批次补充。' : '点击地名旁的放大镜，查找卫星影像。'
  $('#search').disabled = pending
}

function renderStudies() {
  $('#studies').innerHTML = studies.map((method,i) => `
    <button class="sample" data-study="${i}" aria-label="${method}" aria-pressed="${i===state.study}">
      <img src="${picture(current(),i,true)}" alt=""/>
      <span class="sample-name">${method}</span>
      <i>${icon('check')}</i>
    </button>`).join('')
}

function refreshPhoto(small=false, study=state.study) {
  const site = current()
  const label = studies[study]
  const photo = $('#photo')
  const url = picture(site,study,small)
  photo.alt = site.name+' · '+label
  $('#error').hidden=true
  if(photo.getAttribute('src')!==url) photo.src = url
  $('#caption').textContent = site.name
  $('#meta').textContent = label + '  /  '+site.date.replaceAll('-','.')
  $('#save').href = picture(site,study)
  $('#save').download = site.name+'_'+label+'.webp'
  document.querySelectorAll('[data-study]').forEach((b,i)=>b.setAttribute('aria-pressed',i===study))
  if($('#lightbox').open) showLarge()
}

function chooseStudy(index) {
  if(state.phase !== 'ready') return
  state.study = (index+studies.length)%studies.length
  refreshPhoto()
}
function chooseSite(index) {
  search?.abort()
  state.index = index
  state.year = Number(current().date.slice(0,4))
  state.study = 0
  $('#photo').removeAttribute('src')
  $('#save').removeAttribute('href')
  $('#studies').replaceChildren()
  $('#message').textContent = ''
  fold(false)
  renderPlace()
  setPhase('idle')
  if(index < 0) planet.reset()
  else planet.focus(index)
}

// 只有主景和样片都已就绪才显示时间尺。搜索面板和相片共用同一块区域。
function setPhase(phase) {
  state.phase = phase
  const viewer = $('.viewer')
  const searching = phase === 'searching'
  const working = phase === 'developing'
  const ready = phase === 'ready'
  const busy = searching || working
  viewer.classList.toggle('searching',searching)
  viewer.classList.toggle('working',working)
  viewer.classList.toggle('arrived',ready)
  viewer.classList.remove('refreshing')
  $('.viewer-splash').hidden = state.index >= 0
  $('.viewer-prompt').hidden = state.index < 0 || working || ready
  $('#progress').hidden = !searching
  $('#print').hidden = $('#rail').hidden = !working && !ready
  $('#developing').hidden = !working
  $('#studies').hidden = $('#fold').hidden = $('#save').hidden = !ready
  $('.photo').disabled = !ready
  $('#search').innerHTML = icon(busy?'close':'search')
  $('#search').setAttribute('aria-label',busy?'取消搜索':'搜索卫星影像')
  $('#search').title = busy?'取消搜索':'搜索卫星影像（演示）'
  renderDate()
}

function fold(folded) {
  state.folded = folded
  const label = folded?'展开样片':'收起样片'
  $('.viewer').classList.toggle('folded',folded)
  $('#fold').title = label
  $('#fold').setAttribute('aria-label',label)
  $('#fold').setAttribute('aria-expanded',!folded)
  $('#rail').inert = folded
}

const bars = [...document.querySelectorAll('.progress-step')]
function setProgress(step, percent) {
  const track = step.querySelector('.track')
  track.setAttribute('aria-valuenow',percent)
  track.firstElementChild.style.transform = 'scaleX('+percent/100+')'
  step.querySelector('output').textContent = percent+'%'
  step.classList.toggle('active',percent>0 && percent<100)
  step.classList.toggle('done',percent===100)
}

// 动画按经过时间推进。取消、换点或返回首页时，旧任务不能再更新画面。
function advance(signal, index, info, duration, end=100) {
  const step = bars[index]
  const from = Number(step.querySelector('.track').getAttribute('aria-valuenow'))
  $('#progress small').textContent = info
  return new Promise((resolve,reject) => {
    const start = performance.now()
    function tick(now) {
      if(signal.aborted) return reject(signal.reason)
      const elapsed = Math.max(0,now-start)
      const value = Math.min(end,from+Math.ceil((end-from)*elapsed/duration))
      setProgress(step,value)
      if(value<end) requestAnimationFrame(tick)
      else resolve()
    }
    requestAnimationFrame(tick)
  })
}

let search
async function runSearch() {
  if(state.index < 0) return
  if(current().available === false) {
    notify('该点位已加入地球，影像素材将在后续批次补充')
    return
  }
  if(search) {
    search.abort()
    return
  }
  search = new AbortController()
  const { signal } = search
  const previous = state.phase
  const site = current()
  const year = Number(site.date.slice(0,4))
  const distance = year - state.year
  const delay = ms => new Promise(resolve => setTimeout(resolve,ms))
  function restore() {
    if(previous === 'ready') refreshPhoto()
    else {
      $('#photo').removeAttribute('src')
      $('#save').removeAttribute('href')
      $('#studies').replaceChildren()
    }
    setPhase(previous)
  }
  signal.addEventListener('abort',() => {
    search = null
    restore()
  },{once:true})
  $('#message').textContent = ''
  planet.focus(state.index)
  fold(false)
  bars.forEach(step => setProgress(step,0))
  setPhase('searching')
  try {
    await advance(signal,0,state.year+' 年 · 过境预报演示',950)
    await advance(signal,1,'第 1 轮 · 筛选全年影像',1050,distance?50:100)
    if(distance) {
      await advance(signal,1,'超过一年，开始第 2 轮 · '+(state.year+Math.sign(distance))+' 年',1450)
      if(Math.abs(distance)>1) {
        restore()
        notify('两轮内没有样片，当前地点的主景在 '+year+' 年')
        return
      }
    }
    refreshPhoto(true,0)
    await Promise.all([$('#photo').decode(),advance(signal,2,'云量 '+site.cloud+' · 下载预览图',800,94)])
    signal.throwIfAborted()
    await advance(signal,2,'预览图已就绪',150)
    await delay(210)
    signal.throwIfAborted()

    setPhase('developing')
    planet.focus(state.index,1.04)
    const full = new Image()
    full.src = picture(site)
    await Promise.all([full.decode(),delay(650)])
    signal.throwIfAborted()
    if(!$('#studies').childElementCount) renderStudies()
    refreshPhoto(false,0)
    $('.viewer').classList.add('refreshing')
    const samples = [...document.querySelectorAll('#studies img')]
    await Promise.all([delay(1150), ...samples.map(img => img.decode())])
    signal.throwIfAborted()

    state.study = 0
    state.year = year
    setPhase('ready')
  } catch {
    if(signal.aborted) return
    search.abort()
    notify('样片加载失败，请重新搜索')
  } finally {
    if(search?.signal === signal) search = null
  }
}

function showLarge() {
  const dialog = $('#lightbox')
  const site = current()
  const label = site.name+' · '+studies[state.study]
  $('#lightbox h2').textContent = label
  $('#lightbox img').alt = label
  $('#lightbox img').src = picture(site,state.study)
  $('#lightbox p').textContent = site.caption
  $('#lightbox small').textContent = `${coordinates(site)}  /  ${site.date} UTC  /  Sentinel-2 · ${site.tile}  /  云量 ${site.cloud}`
  if(!dialog.open) dialog.showModal()
}

$('#collection').onclick = () => $('#catalog').showModal()
$('#catalog').onclick = event => {
  const entry = event.target.closest('[data-site]')
  if(!entry) return
  chooseSite(+entry.dataset.site)
  $('#catalog').close()
}
$('#random').onclick = () => chooseSite(state.index < 0
  ? Math.floor(Math.random()*sites.length)
  : (state.index+1+Math.floor(Math.random()*(sites.length-1)))%sites.length)
$('#help').onclick = () => $('#guide').showModal()
$('#home').onclick = () => chooseSite(-1)
$('#place').onclick = () => { if(state.index>=0 && !search) planet.focus(state.index) }
$('#search').onclick = runSearch
$('#photo').onerror = () => { $('#error').hidden=false }
$('.photo').onclick = () => {
  if(state.phase !== 'ready') return
  if($('#error').hidden) showLarge()
  else {
    $('#photo').removeAttribute('src')
    refreshPhoto()
  }
}
$('#prevImage').onclick = () => chooseStudy(state.study-1)
$('#nextImage').onclick = () => chooseStudy(state.study+1)
$('#lightbox').onkeydown = e => {
  if(e.key==='ArrowLeft') chooseStudy(state.study-1)
  if(e.key==='ArrowRight') chooseStudy(state.study+1)
}
for(const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.dialog-title button').onclick = () => dialog.close()
  dialog.addEventListener('click', e => {
    if(e.target!==dialog) return
    const bounds = dialog.getBoundingClientRect()
    if(e.clientX<bounds.left || e.clientX>bounds.right || e.clientY<bounds.top || e.clientY>bounds.bottom) dialog.close()
  })
}
$('#studies').onclick = e => {
  const tile=e.target.closest('[data-study]')
  if(tile) chooseStudy(+tile.dataset.study)
}
$('#fold').onclick = () => fold(!state.folded)
function changeYear(year) {
  if(state.phase !== 'ready') return
  state.year=year
  renderDate()
  if($('#dateTag').hidden) notify(year+' 年暂无该地点的主景，点击年份可返回')
}
$('#prev').onclick = () => changeYear(state.year-1)
$('#next').onclick = () => changeYear(state.year+1)
$('#year').onclick = () => changeYear(Number(current().date.slice(0,4)))
$('#dateTag').onclick = () => { if(state.phase === 'ready') showLarge() }
renderPlace()
setPhase('idle')
