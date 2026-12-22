# 本地素材清单

下列本地文件集中存放在 `local-only/`，该目录已加入 `.gitignore`。

- `local-only/地球色谱_Sentinel2_完整作品.zip` — 原始素材压缩包
- `local-only/source/` — 解压后的完整源图、对比长图和影像档案
- `local-only/elevation/` — 用于生成地球地形预览的本地高程源文件
- `local-only/windows/` — Windows 隧道启动脚本及压缩包，含本机密钥路径和服务器地址，不包含私钥
- `local-only/run/`、`local-only/qa/` — 运行记录、截图和验证文件
- `local-only/tools/`、`local-only/fonts/` — 测试工具、字体原件与处理脚本
- `local-only/cache/`、`local-only/dist/`、`local-only/initial-build/` — 缓存和构建产物

网页所需的压缩预览图和生成后的地形纹理存放在 `public/`，供本地演示及站点构建使用。
