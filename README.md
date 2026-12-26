# Terrart · 地球色谱

在三维地球上选一处地貌，翻看同一片地表的自然色影像和 9 种艺术化处理结果。地球点位清单现已扩展到 69 个地点；网页内已有 12 个地点的完整样片，其余新增点位先用于地球定位，影像素材后续补充。

## 启动网页

建议使用 Node.js 22.12 及以上版本。在仓库根目录运行以下命令。

```bash
npm ci
npm run dev
```

打开 [http://127.0.0.1:6001/GPT/](http://127.0.0.1:6001/GPT/)。如果在远端服务器运行，可通过 SSH 将本机的 `127.0.0.1:6001` 转发到服务器的 `127.0.0.1:6001`。路径中的 `GPT` 使用大写。

如需预览构建后的版本，先停止开发服务，再执行以下命令。两种模式使用同一个端口。

```bash
npm run build
npm run preview
```

## 使用说明

- **选地点**　拖动地球或使用方向键旋转，滚动鼠标滚轮或按加减键缩放。点击圆点或从「精选地点」选择地貌后，地球会停止自转。点位转到背面时，地名卡片与引线一起隐藏。点击左上角 Terrart 可返回首页。
- **预演搜索**　点击地名旁的放大镜，在右侧地名下查看过境预报、无云影像筛选和预览下载三项进度。点击卡片上的叉号可以取消。预览就绪后，高清原图会刷新，显色样片随后展开。
- **看影像**　样片栏包含自然色原图与 9 种艺术显色。点击小图切换效果，点击大图查看细节。可收起样片栏，或在图注处保存当前 WebP 图片。
- **翻年份**　查询完成后，时间尺标记主景的 UTC 拍摄日期。翻到相邻年份再搜索，可查看第二轮提示。点击年份数字可返回主景所在年份。

页面使用预先制作的图像。搜索、下载和显色过程为动画演示，尚未接入卫星检索服务、在线图像处理或任意坐标选点；新增点位在影像素材补齐前会显示待补状态。

## 素材与代码

| 路径 | 用途 |
| --- | --- |
| `src/sites.js` | 精选地点坐标、地貌、主景日期及显色名称 |
| `src/planet.js`、`src/mesh.js` | 地形浮雕、点位投影与视角控制，缺少 WebGL 时使用 Canvas |
| `src/main.js` | 选点、搜索预演、图像切换和时间尺交互 |
| `public/gallery/`、`public/thumbnails/` | 1080 像素方形预览与 216 像素缩略图 |
| `public/globe/` | 2048 × 1024 彩色地形图和 1024 × 512 高程纹理 |

运行网页所需的素材均已随仓库提供。左上角的 Terrart 标识使用从 `brush.woff2` 提取的字形子集 `terrart.woff2`。只有重新生成预览图或地形纹理时，才需要准备[本地素材清单](./NOT-TO-COMMIT.md)中的源文件。

- `node scripts/build-assets.mjs` 从 `local-only/source/地球色谱_Sentinel2/01_单图/` 读取自然色与显色作品，生成两组 WebP。
- `node scripts/build-globe.mjs` 从 `local-only/elevation/` 读取 [NOAA ETOPO1 基岩高程网格](https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO1/data/bedrock/grid_registered/georeferenced_tiff/ETOPO1_Bed_g_geotiff.zip) 解压得到的 `ETOPO1_Bed_g_geotiff.tif`。从 [Natural Earth 1:50m](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson) 获取 `ne_50m_land.geojson`、`ne_50m_lakes.geojson` 和 `ne_50m_rivers_lake_centerlines.geojson`，依次放到同一目录下的 `natural/land.json`、`natural/lakes.json` 和 `natural/rivers_lake_centerlines.json`。

## 数据署名与许可

Contains modified Copernicus Sentinel data (2024–2026). Source: [Microsoft Planetary Computer, Sentinel-2 L2A](https://planetarycomputer.microsoft.com/dataset/sentinel-2-l2a).

地形来自 NOAA ETOPO1 全球 1 弧分高程模型，海岸、湖泊和河流来自 Natural Earth。球面配色和地形起伏经过艺术化处理。

项目代码使用 [MIT 许可](./LICENSE)。网页字体使用 SIL Open Font License 1.1，许可文件随字体保存在 [public/fonts](./public/fonts/)。
