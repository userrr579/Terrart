import './style.css'
import { sites, studies, picture, coordinates } from './sites.js'
import { icon, plane, satellite, star } from './art.js'
import { createPlanet } from './planet.js'

const $ = selector => document.querySelector(selector)
const pad = n => String(n).padStart(2, '0')
const button = (id, glyph, name) => `<button type="button" id="${id}" title="${name}" aria-label="${name}">${icon(glyph)}</button>`
const assets = import.meta.env.BASE_URL
const frameColors = [
  ['象牙白','#fffef5'], ['向日葵黄','#ffda72'], ['蜜桃粉','#ffaf9e'], ['薄荷绿','#a4debd'], ['晴空蓝','#a7d8ff']
]
const seasons = [['field','春'],['sun','夏'],['leaf','秋'],['ice','冬']]
const state = { index:-1, study:0, frame:0, year:2024, folded:false, searching:false, selected:false, hasResults:false }
const current = () => sites[state.index < 0 ? 0 : state.index]
const country = site => site.country.split(' · ')[0]
const terrain = site => `<span class="terrain" style="--terrain:${site.color}">${icon(site.icon)}${site.terrain}</span>`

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
    <div class="airplane">${plane}</div>
    <i class="spark s1">${star}</i><i class="spark s2">${star}</i><i class="spark s3">${star}</i>
    <div class="globe">
      <canvas tabindex="-1" aria-label="拖动地球或按方向键旋转"></canvas>
      <div class="pins"></div>
    </div>
    <div class="map-tools">
      <div class="paper">${button('zoomIn','plus','放大地球')}${button('zoomOut','minus','缩小地球')}</div>
      ${button('reset','reset','重置视角')}
    </div>
    <i class="location-leader" aria-hidden="true"></i>
    <article class="location paper" hidden>
      <div class="location-body">
        <button id="place" title="定位当前点位"></button>
        <button id="search" aria-label="搜索卫星影像" title="搜索卫星影像（演示）">${icon('search')}</button>
      </div>
      <section id="progress" aria-live="polite" hidden>
        <div class="reading"><strong></strong><small></small></div>
        <div class="track"><i></i></div>
      </section>
    </article>
  </section>

  <section class="viewer" aria-label="遥感影像与艺术显色">
    <div class="viewer-splash">
      <h1 class="sr-only">地球色谱</h1>
      <span class="eyebrow">SATELLITE FIELD NOTES · 2024—2026</span>
      <img class="splash-title" alt="地球色谱" src="${assets}fonts/title.svg">
      <p>沿着地貌，寻找地球的颜色。</p>
      <small>旋转左侧地球，点击一个圆点开始探索</small>
      <div class="splash-satellite">${satellite}</div>
    </div>
    <div class="viewer-prompt" aria-live="polite">
      <span class="eyebrow">地点已选 · READY</span>
      <h2 id="promptTitle"></h2>
      <p>搜索此处的卫星影像，查看自然色主景与艺术显色样片。</p>
      <small class="prompt-searching">正在准备影像预览…</small>
    </div>
    <div class="print-box">
      <figure id="print" class="paper">
        <button class="photo" type="button" aria-label="放大查看影像">
          <img id="photo" alt="">
          <span class="enlarge">${icon('expand')}</span>
          <span id="error" hidden>加载失败，点击重试</span>
          <span class="flash">${star}${star}${star}</span>
        </button>
        <figcaption>
          <div><strong id="caption"></strong><span id="meta"></span></div>
        </figcaption>
      </figure>
      <div class="print-tools">
        <div class="frame-colors" aria-label="相框颜色">
          ${icon('palette')}<span>相框</span>
          ${frameColors.map(([label,color],index) => `<button style="--swatch:${color}" data-frame="${index}" aria-label="${label}相框" aria-pressed="${index===0}" title="${label}">${icon('check')}</button>`).join('')}
        </div>
        <a id="save" class="paper" download>${icon('download')}保存图片</a>
      </div>
    </div>
    <aside id="rail" aria-label="切换显色效果">
      <div class="satellite">${satellite}</div>
      <div class="rail-body">
        <h2>${icon('sparkle')}显色样片</h2>
        <div id="studies"></div>
        <div id="developing" hidden>${icon('palette')}<b>正在显色</b><span>调配 9 种色彩</span></div>
      </div>
    </aside>
    <button type="button" class="fold" id="fold" aria-label="收起样片" title="收起样片" aria-expanded="true" aria-controls="rail">${icon('right')}</button>
  </section>

  <section class="timeline paper" aria-label="年度影像时间尺">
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

  <dialog id="catalog">
    <div class="dialog-title"><h2>${icon('book')}精选地点</h2>${button('closeCatalog','close','关闭地点图鉴')}</div>
    <div class="index-list">${sites.map((site,i)=>`<button data-site="${i}">
      <img src="${picture(site,0,true)}" loading="lazy" alt="">
      <span><strong>${site.name}</strong><small>${country(site)} · ${site.date}</small>${terrain(site)}</span>
    </button>`).join('')}</div>
  </dialog>
  <dialog id="guide">
    <div class="dialog-title"><h2>${icon('help')}地球色谱</h2>${button('closeGuide','close','关闭说明')}</div>
    <p>地球会缓慢自转。拖动地球调整视角，点击圆点或从「精选地点」选择一处地貌，地球会自动停下。点击重置视角可回到初始地球。</p>
    <p>点地名旁的放大镜，预演卫星过境预报、云影筛选和样片下载。时间尺标记主景的 UTC 日期，翻到更早的年份再搜索，可查看跨年提示。</p>
    <p>点击小图切换显色效果，点击大图查看细节。保存的是当前预览图。此版仅展示 12 处预选样片，暂未接入实时检索、在线处理和任意选点。</p>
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
  $('.timeline').hidden = !state.selected
  if(!state.selected) {
    $('#dateTag').hidden = true
    return
  }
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
  const site = current()
  $('.location').hidden = !state.selected
  if(!state.selected) {
    renderDate()
    return
  }
  $('#place').innerHTML = `<span>${icon('pin')}<strong>${site.name}</strong></span>
    <small>${country(site)}${terrain(site)}</small>`
  $('#promptTitle').textContent = site.name
  document.querySelectorAll('[data-site]').forEach((b,i) => b.setAttribute('aria-pressed',i===state.index))
  renderDate()
}

function renderStudies() {
  if(!state.hasResults) return
  $('#studies').innerHTML = studies.map((method,i) => `
    <button class="sample" data-study="${i}" aria-label="${method}" aria-pressed="${i===state.study}">
      <img src="${picture(current(),i,true)}" alt="" loading="lazy"/>
      <span class="sample-name">${method}</span>
      <i>${icon('check')}</i>
    </button>`).join('')
}

function refreshPhoto(small=false) {
  if(!state.selected) return
  const site = current()
  const label = studies[state.study]
  const photo = $('#photo')
  const url = picture(site,state.study,small)
  photo.alt = site.name+' · '+label
  $('#error').hidden=true
  if(photo.getAttribute('src')!==url) photo.src = url
  $('#caption').textContent = site.name
  $('#meta').textContent = label + '  /  '+site.date.replaceAll('-','.')
  $('#save').href = picture(site,state.study)
  $('#save').download = site.name+'_'+label+'.webp'
  document.querySelectorAll('[data-study]').forEach((b,i)=>b.setAttribute('aria-pressed',i===state.study))
  if($('#lightbox').open) showLarge()
}

function chooseStudy(index) {
  if(state.searching || !state.hasResults) return
  state.study = (index+studies.length)%studies.length
  refreshPhoto()
}
function chooseSite(index) {
  stopSearch()
  state.index = index
  state.selected = true
  state.hasResults = false
  state.year = Number(current().date.slice(0,4))
  state.study = 0
  $('#photo').removeAttribute('src')
  $('#caption').textContent = ''
  $('#meta').textContent = ''
  $('#save').removeAttribute('href')
  $('#studies').replaceChildren()
  planet.focus(index)
  renderPlace()
  syncViewer()
}

function syncViewer() {
  const viewer = $('.viewer')
  viewer.classList.toggle('selected',state.selected)
  viewer.classList.toggle('has-results',state.hasResults)
  viewer.classList.toggle('searching',state.searching)
  $('.print-box').hidden = !state.hasResults
  $('#rail').hidden = !state.hasResults
  $('#fold').hidden = !state.hasResults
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

// 切换点位或取消时递增搜索序号，让旧定时器和未完成的图像解码回调失效。
let sequence = 0
let pending
function stopSearch() {
  sequence++
  clearTimeout(pending)
  state.searching = false
  $('#progress').hidden=true
  $('#search').innerHTML = icon('search')
  $('#search').setAttribute('aria-label','搜索卫星影像')
  $('#search').title = '搜索卫星影像（演示）'
  $('#developing').hidden=true
  $('#studies').hidden=false
  $('.viewer').classList.remove('working','refreshing','arrived')
  $('.photo').disabled=false
  $('#save').removeAttribute('aria-disabled')
  $('#fold').disabled=false
  if(!state.hasResults) {
    $('#photo').removeAttribute('src')
    $('#save').removeAttribute('href')
  }
  syncViewer()
}
function runSearch() {
  if(!state.selected) return
  if(state.searching) {
    stopSearch()
    if(state.hasResults) refreshPhoto()
    return
  }
  const id = ++sequence
  const site = current()
  const year = Number(site.date.slice(0,4))
  const earlier = state.year < year
  const anotherYear = state.year !== year
  const wait = (ms, callback) => {
    if(id!==sequence) return
    pending=setTimeout(()=>{ if(id===sequence) callback() },ms)
  }
  function phase(title, info, percent) {
    $('#progress strong').textContent = title
    $('#progress small').textContent = info
    $('#progress i').style.width = percent+'%'
  }
  const viewer = $('.viewer')
  state.searching = true
  state.study = 0
  planet.focus(state.index)
  fold(false)
  $('#progress').hidden=false
  $('#search').innerHTML = icon('close')
  $('#search').setAttribute('aria-label','取消搜索')
  $('#search').title = '取消搜索'
  $('#studies').hidden=true
  $('#fold').disabled=true
  $('.photo').disabled=true
  $('#save').setAttribute('aria-disabled','true')
  viewer.classList.remove('arrived')
  viewer.classList.add('working')
  syncViewer()
  phase('01  卫星过境预报',state.year+' 年 · 演示',14)
  wait(950, () => {
    phase('02  筛选无云影像','第 1 轮 · 一年',36)
    wait(1000, () => {
      if(anotherYear) {
        phase('超过一年，开始第 2 轮',(state.year+(earlier?1:-1))+' 年',50)
        wait(1450,downloadPreview)
      } else downloadPreview()
    })
  })
  async function downloadPreview() {
    if(Math.abs(state.year-year)>1) {
      stopSearch()
      if(state.hasResults) refreshPhoto()
      notify('两轮内没有样片，当前地点的主景在 '+year+' 年')
      return
    }
    phase('03  下载预览图','云量 '+site.cloud,65)
    refreshPhoto(true)
    try {
      await $('#photo').decode()
      if(id!==sequence) return
      state.hasResults = true
      renderStudies()
      $('#developing').hidden=false
      syncViewer()
      wait(850, async () => {
        state.year=year
        renderDate()
        planet.focus(state.index,1.35)
        phase('高清原图加载中','预览图已就绪',78)
        const full = new Image()
        full.src = picture(site)
        try {
          await full.decode()
        } catch { fail(); return }
        wait(850, () => {
          refreshPhoto()
          viewer.classList.add('refreshing')
          phase('原图已更新','正在显色…',92)
          wait(1500, () => {
            stopSearch()
            viewer.classList.add('arrived')
            notify(site.name+' · 9 张显色样片已就绪')
          })
        })
      })
    } catch { fail() }
  }
  function fail() {
    if(id!==sequence) return
    stopSearch()
    if(state.hasResults) refreshPhoto()
    notify('样片加载失败，请重新搜索')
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
$('#home').onclick = () => {
  stopSearch()
  state.index = -1
  state.selected = false
  state.hasResults = false
  state.study = 0
  state.year = 2024
  $('#photo').removeAttribute('src')
  $('#studies').replaceChildren()
  $('#caption').textContent = ''
  $('#meta').textContent = ''
  $('#save').removeAttribute('href')
  planet.reset()
  renderPlace()
  syncViewer()
  fold(false)
  setFrame(0)
}
$('#place').onclick = () => { if(state.selected && !state.searching) planet.focus(state.index) }
$('#search').onclick = runSearch
$('#photo').onerror = () => { $('#error').hidden=false }
$('.photo').onclick = () => {
  if(!state.hasResults) return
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
function setFrame(index) {
  state.frame=index
  $('#print').style.backgroundColor = frameColors[index][1]
  document.querySelectorAll('[data-frame]').forEach((b,i)=>b.setAttribute('aria-pressed',index===i))
}
$('.frame-colors').onclick = e => {
  const swatch = e.target.closest('[data-frame]')
  if(swatch) setFrame(+swatch.dataset.frame)
}
function changeYear(year) {
  if(state.searching) return
  state.year=year
  renderDate()
  if($('#dateTag').hidden) notify(year+' 年暂无该地点的主景，点击年份可返回')
}
$('#prev').onclick = () => changeYear(state.year-1)
$('#next').onclick = () => changeYear(state.year+1)
$('#year').onclick = () => changeYear(Number(current().date.slice(0,4)))
$('#dateTag').onclick = () => { if(!state.searching && state.hasResults) showLarge() }
renderPlace()
syncViewer()
