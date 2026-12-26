# 新增遥感样片（localonly）

这里保存本次为 Terrart 选取的 57 个新地点（编号 **13–70**，按要求移除了编号20）。网页源码和
`public/` 未作任何修改；这些文件只是供审阅、下载和后续人工挑选的本地素材。

## 目录

- `manifest/sites.json`：地点名、国家、坐标、地貌、景观说明，以及 Sentinel-2
  L2A 的 scene ID、UTC 日期、整景云量和 MGRS tile。
- `sets/site-XX/`：每个地点的 `original.webp`（B04/B03/B02 自然色）、
  `percent-gamma.webp`（逐通道百分比拉伸 + 伽马校正）、`recommended.webp`（为该地貌
  推荐的波段组合）和 `metadata.json`。
- `grids/`：每三个地点一张 3×3 九宫格。列是地点，行依次为原图、百分比拉伸+伽马校正、
  推荐显色；图片内已有编号和英文景观名标签。
- `batch-XX-YY.json`：每次十景生成的批次记录。
- `tools/`：只用于重复生成的本地脚本，不属于网站运行代码。

## 数据与处理说明

影像来自 [Microsoft Planetary Computer Sentinel-2 L2A](https://planetarycomputer.microsoft.com/dataset/sentinel-2-l2a)。先以景点中心点检索
2024–2026 年低云场景，再按建议月份优先选择；`eo:cloud_cover` 是整景估计，
不是裁切窗口的云量，所以仍应结合九宫格目视复核。原图与推荐显色通过 MPC Data
API 的 WebMercator 地理瓦片拼接后按中心坐标裁切，范围记录在 `metadata.json`。

编号 41 已改为图尔卡纳湖，编号 67 已改为伦索伊斯马拉年塞斯国家公园；编号20
继续删除。编号27采用干季盐沼场景，编号31、53使用新的完整过境场景，编号42
改用雨季湖盆场景。

第二种处理在自然色裁片上逐通道执行 2–98 百分位拉伸，再进行 gamma=0.90
校正。这是为了展开每个波段的显示动态范围，不替代定量反射率产品。

推荐组合按地貌选择：冰雪偏向 `B11/B08/B04`，沙漠与熔岩偏向 `B12/B11/B04`，
水域和湿地偏向 `B08/B04/B03`，城市/农田和森林则按纹理与植被可见度选择。所有
文件均由 `localonly/tools/build_images.mjs` 生成。
