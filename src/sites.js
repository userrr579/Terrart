export const sites = [
  { id: '01', name: '埃克苏马群岛', roman: 'Exuma Cays', country: '巴哈马 · The Bahamas', icon: 'water', terrain: '浅海沙洲', color: '#4eabb4', lat: 24.220017, lon: -76.619948, date: '2024-12-07', tile: '18QUM', cloud: '0.02%', caption: '浅滩向西伸入海里，像一笔一笔浅青的羽毛。' },
  { id: '02', name: '苏丝斯黎', roman: 'Sossusvlei', country: '纳米比亚 · Namibia', icon: 'sand', terrain: '红色沙丘 · 干湖盆', color: '#d77345', lat: -24.746004, lon: 15.314093, date: '2026-06-02', tile: '33JWN', cloud: '0.00%', caption: '橙红沙丘围住浅色干湖盆，风把光与阴影折成细纹。' },
  { id: '03', name: '大阿莱奇冰川', roman: 'Great Aletsch Glacier', country: '瑞士 · Switzerland', icon: 'ice', terrain: '高山冰川', color: '#75a9bd', lat: 46.482047, lon: 8.035918, date: '2026-09-27', tile: '32TMS', cloud: '0.00%', caption: '冰川支流汇成一条缓慢的蓝白河流，岩脊压在两侧。' },
  { id: '04', name: '堪萨斯大平原', roman: 'Kansas Plains', country: '美国 · United States', icon: 'field', terrain: '草原 · 灌溉农田', color: '#d2a455', lat: 37.664611, lon: -101.266173, date: '2026-07-03', tile: '14SKG', cloud: '0.00%', caption: '方形田地与圆形灌溉田在平原上拼出一张几何地图。' },
  { id: '05', name: '科罗拉达湖', roman: 'Laguna Colorada', country: '玻利维亚 · Bolivia', icon: 'water', terrain: '高原咸水湖', color: '#cb8071', lat: -22.215985, lon: -67.780045, date: '2026-04-12', tile: '19KFR', cloud: '0.05%', caption: '浅色沉积物横穿湖面，柔和水色映着高原的风。' },
  { id: '06', name: '威尼斯潟湖', roman: 'Venice Lagoon', country: '意大利 · Italy', icon: 'water', terrain: '潟湖 · 潮汐水道', color: '#6aa9a3', lat: 45.400067, lon: 12.326931, date: '2026-05-02', tile: '32TQR', cloud: '0.00%', caption: '暖色岛城落在蓝绿色潮汐水道间，细小航线向外展开。' },
  { id: '07', name: '富士山', roman: 'Mount Fuji', country: '日本 · Japan', icon: 'volcano', terrain: '层状火山', color: '#bd7971', lat: 35.360916, lon: 138.72698, date: '2026-11-27', tile: '54STE', cloud: '<0.01%', caption: '火山锥从平原升起，山顶的浅色环带落在云线之上。' },
  { id: '08', name: '黄河三角洲', roman: 'Yellow River Delta', country: '中国 · China', icon: 'field', terrain: '河口湿地 · 滩涂', color: '#c58b50', lat: 37.779999, lon: 118.929978, date: '2024-09-07', tile: '50SPG', cloud: '0.04%', caption: '河道在浅色滩涂中弯转，陆地和海岸彼此交叠。' },
  { id: '09', name: '理查特构造', roman: 'Richat Structure', country: '毛里塔尼亚 · Mauritania', icon: 'sand', terrain: '沙漠 · 环形地貌', color: '#c59455', lat: 21.122932, lon: -11.403092, date: '2026-11-11', tile: '29QKD', cloud: '<0.01%', caption: '沙地里的同心弧线层层铺开，像一枚安静的石纹唱片。' },
  { id: '10', name: '冰岛南部河原', roman: 'South Iceland Sandur', country: '冰岛 · Iceland', icon: 'ice', terrain: '冰川融水 · 冲积平原', color: '#729e9a', lat: 63.77507, lon: -18.062798, date: '2026-07-17', tile: '27VXL', cloud: '0.04%', caption: '灰蓝色的融水在黑色沙原上散开，织成细密的枝脉。' },
  { id: '11', name: '格伦峡谷', roman: 'Glen Canyon', country: '美国 · United States', icon: 'mountain', terrain: '高原峡谷', color: '#c78058', lat: 36.92895, lon: -111.483948, date: '2026-03-12', tile: '12SVF', cloud: '0.05%', caption: '赭色岩层被河流切开，弯曲的谷线留住了时间的方向。' },
  { id: '12', name: '旧金山湾南岸', roman: 'South San Francisco Bay', country: '美国 · United States', icon: 'water', terrain: '海湾 · 盐沼湿地', color: '#65aaa1', lat: 37.496061, lon: -122.082082, date: '2026-09-12', tile: '10SEG', cloud: '0.01%', caption: '城市边缘与蓝色海湾相遇，盐田被分成一格格淡彩色。' },
];

export const studies = [
  '自然色原图', '百分位拉伸与伽马', '假彩色合成', '三时相 NDVI', 'PCA 主成分',
  '去相关拉伸', 'CLAHE 局部增强', '光谱指数混合', 'K-means 色彩量化', '超像素彩窗',
]

export function picture(site, study = 0, small = false) {
  const folder = small ? 'thumbnails' : 'gallery'
  return import.meta.env.BASE_URL + folder + '/site-' + site.id + '-0' + study + '.webp'
}
export function coordinates({lat, lon}) {
  return Math.abs(lat).toFixed(2) + '°' + (lat < 0 ? 'S' : 'N') + '  ' +
    Math.abs(lon).toFixed(2) + '°' + (lon < 0 ? 'W' : 'E')
}
