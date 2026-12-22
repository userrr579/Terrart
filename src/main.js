import './style.css'
import { sites, studies, picture, coordinates } from './sites.js'
import { icon, plane, satellite, star, postmark } from './art.js'
import { createPlanet } from './planet.js'

const $ = selector => document.querySelector(selector)
const pad = n => String(n).padStart(2, '0')
const button = (id, glyph, name) => `<button type="button" id="${id}" title="${name}" aria-label="${name}">${icon(glyph)}</button>`
const assets = import.meta.env.BASE_URL
const frameColors = [
  ['象牙白','#fffef5'], ['向日葵黄','#ffda72'], ['蜜桃粉','#ffaf9e'], ['薄荷绿','#a4debd'], ['晴空蓝','#a7d8ff']
]
const seasons = [['field','春'],['sun','夏'],['leaf','秋'],['ice','冬']]
const state = { index:0, study:0, frame:0, year:2024, folded:false, searching:false }
const current = () => sites[state.index]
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
    <div class="orbit"></div>
    <i class="spark s1">${star}</i><i class="spark s2">${star}</i><i class="spark s3">${star}</i>
    <div class="globe">
      <canvas tabindex="0" aria-label="拖动地球或按方向键旋转"></canvas>
      <div class="clouds" aria-hidden="true"></div>
      <div class="pins"></div>
    </div>
    <div class="map-tools">
      <div class="paper">${button('zoomIn','plus','放大地球')}${button('zoomOut','minus','缩小地球')}</div>
      ${button('spin','pause','暂停自转')}
      ${button('reset','reset','重置视角')}
    </div>
    <article class="location paper">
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
    <div class="print-box">
      <figure id="print" class="paper">
        <div class="tape"></div>
        <button class="photo" type="button" aria-label="放大查看影像">
          <img id="photo" src="${picture(sites[0])}" alt="" fetchpriority="high">
          <span class="enlarge">${icon('expand')}</span>
          <span id="error" hidden>加载失败，点击重试</span>
          <span class="flash">${star}${star}${star}</span>
        </button>
        <figcaption>
          <div><strong id="caption"></strong><span id="meta"></span></div>
          <div class="stamp">${postmark}</div>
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

  <h1 class="signature">
    <svg class="swipe" aria-hidden="true" viewBox="0 0 310 50" preserveAspectRatio="none"><path fill="#ffd14a" d="M4 26Q83 8 299 1L289 8l18 4-17 7 14 1-22 8Q100 29 8 47l18-10-22-1 15-4Z"/></svg>
    <img alt="地球色谱" src="${assets}fonts/title.svg">
    <span>Earth Palette</span>
    <i class="spark">${star}</i>
    <svg class="rays" viewBox="0 0 54 42" aria-hidden="true"><path d="M9 27 14 5m7 25L35 9M30 37l19-8" stroke="#22303c" stroke-width="4" stroke-linecap="round"/></svg>
  </h1>

  <dialog id="catalog">
    <div class="dialog-title"><h2>${icon('book')}精选地点</h2>${button('closeCatalog','close','关闭地点图鉴')}</div>
    <div class="index-list">${sites.map((site,i)=>`<button data-site="${i}">
      <img src="${picture(site,0,true)}" loading="lazy" alt="">
      <span><strong>${site.name}</strong><small>${country(site)} · ${site.date}</small>${terrain(site)}</span>
    </button>`).join('')}</div>
  </dialog>
  <dialog id="guide">
    <div class="dialog-title"><h2>${icon('help')}地球色谱</h2>${button('closeGuide','close','关闭说明')}</div>
    <p>拖动地球，点击图钉或从「精选地点」选择一处地貌。选中后地球和云层都会停下。按播放键可恢复自转。</p>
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
  $('#place').innerHTML = `<span>${icon('pin')}<strong>${site.name}</strong></span>
    <small>${country(site)}${terrain(site)}</small>`
  document.querySelectorAll('[data-site]').forEach((b,i) => b.setAttribute('aria-pressed',i===state.index))
  renderDate()
}

function renderStudies() {
  $('#studies').innerHTML = studies.map((method,i) => `
    <button class="sample" data-study="${i}" aria-label="${method}" aria-pressed="${i===state.study}">
      <img src="${picture(current(),i,true)}" alt=""/>
      <span class="sample-name">${method}</span>
      <i>${icon('check')}</i>
    </button>`).join('')
}

function refreshPhoto(small=false) {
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
  if(state.searching) return
  state.study = (index+studies.length)%studies.length
  refreshPhoto()
}
function chooseSite(index) {
  stopSearch()
  state.index = index
  state.year = Number(current().date.slice(0,4))
  state.study = 0
  planet.focus(index)
  renderPlace()
  renderStudies()
  refreshPhoto()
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
}
function runSearch() {
  if(state.searching) {
    stopSearch()
    refreshPhoto()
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
      refreshPhoto()
      notify('两轮内没有样片，当前地点的主景在 '+year+' 年')
      return
    }
    phase('03  下载预览图','云量 '+site.cloud,65)
    refreshPhoto(true)
    try {
      await $('#photo').decode()
      wait(850, async () => {
        state.year=year
        renderDate()
        planet.focus(state.index,2.15)
        phase('高清原图加载中','预览图已就绪',78)
        $('#developing').hidden=false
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
    refreshPhoto()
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
$('#random').onclick = () => chooseSite((state.index+1+Math.floor(Math.random()*(sites.length-1)))%sites.length)
$('#help').onclick = () => $('#guide').showModal()
$('#home').onclick = () => {
  chooseSite(0)
  planet.reset()
  fold(false)
  setFrame(0)
}
$('#place').onclick = () => { if(!state.searching) planet.focus(state.index) }
$('#search').onclick = runSearch
$('#photo').onerror = () => { $('#error').hidden=false }
$('.photo').onclick = () => {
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
$('#dateTag').onclick = () => { if(!state.searching) showLarge() }
renderPlace()
renderStudies()
refreshPhoto()
