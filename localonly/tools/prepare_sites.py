#!/usr/bin/env python3
"""Select low-cloud Sentinel-2 L2A scenes for the next Terrart samples.

This file intentionally lives below localonly/: it is an acquisition note/tool,
not part of the web application.  It only talks to the public MPC STAC API and
writes a small manifest with the scene identifiers and provenance fields needed
by the image builder.
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import requests


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "manifest"
OUT.mkdir(parents=True, exist_ok=True)
STAC_SEARCH = "https://planetarycomputer.microsoft.com/api/stac/v1/search"


def s(
    id: int,
    name: str,
    roman: str,
    country: str,
    terrain: str,
    lat: float,
    lon: float,
    months: list[int],
    process: str,
    assets: list[str],
    span_km: int = 18,
    caption: str = "",
) -> dict:
    return {
        "id": f"{id:02d}",
        "name": name,
        "roman": roman,
        "country": country,
        "terrain": terrain,
        "lat": lat,
        "lon": lon,
        "preferred_months": months,
        "process": process,
        "recommended_assets": assets,
        "span_km": span_km,
        "caption": caption,
    }


# 57 retained additional locations.  The original 12 locations in src/sites.js
# are not repeated here; ids continue at 13 and end at 70, with id 20 removed
# at the user's request.
SITES = [
    s(13, "瓦特纳冰川—斯卡夫塔山", "Vatnajökull–Skaftafell", "冰岛 · Iceland", "冰帽舌 · 黑沙冲积平原", 63.98, -16.90, [6, 7, 8, 9], "ice", ["B11", "B08", "B04"], 18, "冰舌从黑色冲积平原边缘伸向海岸。"),
    s(14, "昆布冰川—珠峰", "Khumbu Glacier–Everest", "尼泊尔 · Nepal", "高山冰川 · 雪峰", 27.99, 86.92, [10, 11], "ice", ["B11", "B08", "B04"], 16, "锯齿状雪峰和冰川脊线交错成高海拔纹理。"),
    s(15, "巴尔托洛冰川", "Baltoro Glacier", "巴基斯坦 · Pakistan", "喀喇昆仑长冰川", 35.72, 76.53, [7, 8, 9], "ice", ["B11", "B08", "B04"], 18, "冰碛脊把长冰川切成蓝白相间的河流。"),
    s(16, "佩里托莫雷诺冰川", "Perito Moreno Glacier", "阿根廷 · Argentina", "冰川前缘 · 湖面", -50.48, -73.03, [1, 2, 3], "ice", ["B11", "B08", "B04"], 16, "冰川前缘与乳蓝色湖水相接，裂隙清晰可见。"),
    s(17, "伊卢利萨特冰峡湾", "Ilulissat Icefjord", "格陵兰 · Greenland", "漂浮冰山 · 峡湾海岸", 69.20, -49.80, [6, 7, 8], "ice", ["B11", "B08", "B04"], 18, "密集冰山在深蓝峡湾出口铺成白色群岛。"),
    s(18, "德纳里山冰川群", "Denali Glaciers", "美国 · United States", "高山冰川 · 宽谷", 63.07, -151.00, [6, 7, 8], "ice", ["B11", "B08", "B04"], 20, "阿拉斯加山谷里的冰川像银色羽脉分叉。"),
    s(19, "阿空加瓜山", "Aconcagua", "阿根廷 · Argentina", "干旱高山 · 季节积雪", -32.65, -70.01, [12, 1, 2], "ice", ["B11", "B08", "B04"], 20, "赭色安第斯山脊托起一片季节性雪冠。"),
    s(20, "伊内尔切克冰川", "Inylchek Glacier", "吉尔吉斯斯坦 · Kyrgyzstan", "天山山谷冰川", 42.20, 80.20, [7, 8, 9], "ice", ["B11", "B08", "B04"], 18, "天山尖峰两侧的冰碛带形成弯曲的灰白纹路。"),
    s(21, "梅尔祖卡—尔格切比", "Merzouga–Erg Chebbi", "摩洛哥 · Morocco", "撒哈拉沙丘", 31.12, -4.01, [10, 11, 12, 1, 2, 3], "dry", ["B12", "B11", "B04"], 20, "橙色沙丘的阴影把风纹刻成一排排波浪。"),
    s(22, "瓦迪拉姆", "Wadi Rum", "约旦 · Jordan", "红色砂岩孤峰 · 沙地", 29.58, 35.42, [10, 11, 12, 1, 2, 3, 4], "dry", ["B12", "B11", "B04"], 18, "孤立的砂岩山体从红色沙海中拔地而起。"),
    s(23, "阿塔卡马月亮谷", "Valle de la Luna", "智利 · Chile", "盐壳 · 风蚀裸岩", -22.94, -68.25, [4, 5, 6, 7, 8, 9, 10, 11], "dry", ["B12", "B11", "B04"], 18, "盐壳、褶皱山脊和风蚀丘组成一幅赭红地貌图。"),
    s(24, "乌鲁鲁—卡塔丘塔", "Uluru–Kata Tjuta", "澳大利亚 · Australia", "红色巨岩 · 干旱平原", -25.34, 131.04, [5, 6, 7, 8], "dry", ["B12", "B11", "B04"], 20, "孤立红岩和环形山群落在赭色荒原上。"),
    s(25, "卢特沙漠卡卢特", "Kaluts, Lut Desert", "伊朗 · Iran", "风蚀雅丹 · 裸地褶皱", 30.59, 58.06, [10, 11, 12, 1, 2, 3], "dry", ["B12", "B11", "B04"], 20, "雅丹脊线像被风雕刻的褶皱布面。"),
    s(26, "巴丹吉林沙漠", "Badain Jaran Desert", "中国 · China", "高大沙丘 · 沙丘湖", 39.80, 102.40, [4, 5, 9, 10], "dry", ["B12", "B11", "B04"], 22, "金色沙丘之间嵌着一串深蓝色沙丘湖。"),
    s(27, "乌尤尼盐沼", "Salar de Uyuni", "玻利维亚 · Bolivia", "盐壳多边形 · 高原", -20.13, -67.49, [5, 6, 7, 8, 9, 10], "dry", ["B12", "B11", "B04"], 22, "巨大的盐壳以细密多边形铺满高原。"),
    s(28, "圣灵群岛—大堡礁", "Whitsundays–Great Barrier Reef", "澳大利亚 · Australia", "珊瑚礁 · 浅海沙洲", -20.27, 149.03, [5, 6, 7, 8, 9, 10], "water", ["B08", "B04", "B03"], 16, "青蓝浅滩、珊瑚礁和岛链像水中的羽毛。"),
    s(29, "下龙湾", "Ha Long Bay", "越南 · Vietnam", "喀斯特海岛 · 海湾", 20.91, 107.08, [10, 11], "water", ["B04", "B03", "B02"], 16, "石灰岩海岛密集地落在弯曲的海湾水道里。"),
    s(30, "罗弗敦群岛雷讷峡湾", "Reinefjord, Lofoten", "挪威 · Norway", "冰蚀尖峰 · 峡湾", 67.93, 13.10, [6, 7, 8], "water", ["B04", "B03", "B02"], 16, "尖峰、深蓝峡湾和小岛组成北极海岸的折线。"),
    s(31, "圣托里尼火山口海岸", "Santorini Caldera Coast", "希腊 · Greece", "火山岛 · 深水海湾", 36.39, 25.46, [5, 6, 9, 10], "water", ["B04", "B03", "B02"], 14, "弧形火山岛围住一枚浓蓝色海湾。"),
    s(32, "宁加洛礁—开普山脉", "Ningaloo Reef–Cape Range", "澳大利亚 · Australia", "贴岸珊瑚礁 · 干旱海岸", -22.10, 113.90, [4, 5, 6, 7, 8, 9, 10], "water", ["B08", "B04", "B03"], 16, "浅海珊瑚礁贴着干旱海岸延展成蓝绿条带。"),
    s(33, "索科特拉岛", "Socotra", "也门 · Yemen", "孤立岛屿 · 崎岖海岸", 12.50, 53.90, [11, 12, 1, 2, 3], "water", ["B04", "B03", "B02"], 20, "孤岛海岸、裸岩和稀疏植被形成独特斑块。"),
    s(34, "桑给巴尔东岸礁湖", "Zanzibar East Coast", "坦桑尼亚 · Tanzania", "珊瑚礁 · 潮间带", -6.15, 39.20, [1, 2], "water", ["B04", "B03", "B02"], 16, "潮间带沙洲和珊瑚浅礁把海水分成多种青绿色。"),
    s(35, "芬迪湾潮滩", "Bay of Fundy Tidal Flats", "加拿大 · Canada", "潮间带 · 河口沙洲", 45.10, -64.40, [7, 8], "water", ["B08", "B04", "B03"], 20, "宽阔潮滩和河口水道绘出柔软的棕蓝色纹理。"),
    s(36, "奥卡万戈三角洲", "Okavango Delta", "博茨瓦纳 · Botswana", "内流三角洲 · 洪泛草地", -19.30, 22.85, [6, 7, 8, 9], "wet", ["B08", "B04", "B03"], 20, "分汊水道在洪泛草地中织出蓝绿色迷宫。"),
    s(37, "潘塔纳尔湿地", "Pantanal Wetlands", "巴西 · Brazil", "季节湿地 · 河汊", -17.80, -56.60, [7, 8, 9], "wet", ["B08", "B04", "B03"], 22, "河汊、湿地和草地像一张不断变化的水网。"),
    s(38, "亚马孙河会水", "Meeting of Waters, Amazon", "巴西 · Brazil", "双色河流 · 洪泛林", -3.13, -59.90, [8, 9, 10], "wet", ["B08", "B04", "B03"], 18, "两种颜色的巨河在城市边缘并行而流。"),
    s(39, "多瑙河三角洲", "Danube Delta", "罗马尼亚 · Romania", "分汊水网 · 芦苇湿地", 45.16, 29.52, [5, 6, 7, 8, 9], "wet", ["B08", "B04", "B03"], 20, "分汊河流、湖泊和芦苇岛拼成细密水网。"),
    s(40, "贝加尔湖奥利洪岛", "Olkhon–Maloye More", "俄罗斯 · Russia", "深水湖 · 岛屿岸线", 53.15, 107.40, [8, 9], "water", ["B04", "B03", "B02"], 20, "深蓝湖面、半岛和草原岸线形成强烈的色块对比。"),
    s(41, "图尔卡纳湖", "Lake Turkana", "肯尼亚 · Kenya", "沙漠湖 · 火山岛", 3.50, 36.00, [6, 7, 8, 9], "wet", ["B08", "B04", "B03"], 16, "沙漠高原环抱碧绿色湖面，火山岛点缀在湖中。"),
    s(42, "卡蒂坦达—艾尔湖", "Kati Thanda–Lake Eyre", "澳大利亚 · Australia", "内陆盐湖 · 盐壳", -28.40, 137.40, [5, 6, 7, 8], "wet", ["B12", "B11", "B04"], 24, "同心盐壳和干涸湖盆构成一枚巨大的浅色眼睛。"),
    s(43, "密西西比河鸟足状河口", "Mississippi Bird’s Foot Delta", "美国 · United States", "分汊河口 · 海岸沼泽", 29.20, -89.40, [10, 11, 12, 1, 2], "wet", ["B08", "B04", "B03"], 20, "河道像手指一样伸入海岸沉积和湿地。"),
    s(44, "孙德尔本斯三角洲", "Sundarbans Delta", "孟加拉国 · Bangladesh", "红树林潮汐河网", 21.90, 89.10, [12, 1, 2], "wet", ["B08", "B04", "B03"], 20, "红树林和潮汐河道组成一幅墨绿色的网格。"),
    s(45, "霍卢赫劳恩熔岩原", "Holuhraun Lava Field", "冰岛 · Iceland", "新生熔岩流 · 冰川河", 64.87, -16.83, [6, 7, 8, 9], "volcano", ["B12", "B11", "B04"], 18, "黑色熔岩、灰色荒原和冰川河流形成冷暖对照。"),
    s(46, "达洛尔—达纳基勒洼地", "Dallol–Danakil Depression", "埃塞俄比亚 · Ethiopia", "盐丘 · 热液色斑", 14.24, 40.30, [11, 12, 1, 2], "volcano", ["B12", "B11", "B04"], 18, "盐丘与热液沉积在沙漠里留下柠檬黄和铜绿斑块。"),
    s(47, "基拉韦厄火山", "Kīlauea", "美国 · United States", "火山口 · 熔岩原", 19.42, -155.27, [6, 7, 8, 9], "volcano", ["B12", "B11", "B04"], 16, "火山口和黑色熔岩原在热带植被中形成深色环带。"),
    s(48, "埃特纳火山", "Mount Etna", "意大利 · Italy", "层状火山 · 农田边缘", 37.75, 14.99, [6, 7, 8, 9], "volcano", ["B12", "B11", "B04"], 18, "熔岩流、火山锥和山脚农田组成清晰的同心层。"),
    s(49, "布罗莫—腾格尔火山口", "Bromo–Tengger Caldera", "印度尼西亚 · Indonesia", "火山口 · 火山灰海", -7.94, 112.95, [7, 8, 9], "volcano", ["B12", "B11", "B04"], 16, "灰色火山灰海中升起数枚黑色火山锥。"),
    s(50, "兰萨罗特蒂曼法亚", "Timanfaya, Lanzarote", "西班牙 · Spain", "黑色熔岩地 · 火山锥", 29.00, -13.75, [4, 5, 6, 7, 8, 9, 10], "volcano", ["B12", "B11", "B04"], 18, "黑色熔岩、赭红火山锥和干旱海岸紧密相邻。"),
    s(51, "樱岛火山—鹿儿岛湾", "Sakurajima–Kagoshima Bay", "日本 · Japan", "活火山半岛 · 城市海湾", 31.58, 130.66, [1, 2, 3], "volcano", ["B12", "B11", "B04"], 16, "活火山半岛伸进深蓝海湾，灰白火山灰纹理可见。"),
    s(52, "利瑟郁金香田", "Lisse Tulip Fields", "荷兰 · Netherlands", "花田条带 · 圩田渠系", 52.25, 4.55, [4], "urban", ["B08", "B04", "B03"], 14, "春季花田的彩色长条与笔直水渠构成几何画面。"),
    s(53, "安达卢西亚橄榄园", "Andalusian Olive Groves", "西班牙 · Spain", "规则橄榄林 · 丘陵", 37.18, -4.50, [6, 7, 8, 9], "urban", ["B08", "B04", "B03"], 20, "规则排列的橄榄林覆盖起伏丘陵，像密集的点阵。"),
    s(54, "湄公河三角洲农田", "Mekong Delta Farmland", "越南 · Vietnam", "稻田 · 河渠聚落", 10.03, 105.79, [2, 3, 4], "urban", ["B08", "B04", "B03"], 18, "密集河渠把水稻田和聚落切成细小的绿色单元。"),
    s(55, "加州中央谷地", "California Central Valley", "美国 · United States", "大型灌溉农田", 36.55, -120.20, [5, 6], "urban", ["B08", "B04", "B03"], 22, "圆形灌溉田和矩形农田铺开成一张几何地图。"),
    s(56, "爱荷华玉米带", "Iowa Corn Belt", "美国 · United States", "矩形农田 · 作物纹理", 42.03, -93.62, [8, 9], "urban", ["B08", "B04", "B03"], 22, "盛夏作物把大尺度田块染成有节奏的绿色方格。"),
    s(57, "开罗—吉萨城市边缘", "Cairo–Giza Urban Edge", "埃及 · Egypt", "城市 · 尼罗河绿带 · 沙漠", 29.98, 31.13, [10, 11, 12, 1, 2, 3], "urban", ["B12", "B11", "B04"], 18, "密集城市纹理在尼罗河绿带和沙漠之间突然收束。"),
    s(58, "迪拜棕榈岛", "Palm Jumeirah, Dubai", "阿联酋 · UAE", "人工填海岛 · 城市海岸", 25.11, 55.14, [11, 12, 1, 2, 3], "urban", ["B04", "B03", "B02"], 14, "人工棕榈形岛屿和城市海岸线呈现清晰的人造几何。"),
    s(59, "巴西利亚规划城市", "Brasília", "巴西 · Brazil", "放射状道路 · 湖岸绿地", -15.79, -47.88, [5, 6, 7, 8, 9], "urban", ["B12", "B11", "B04"], 18, "放射道路、湖岸和绿地拼出一枚现代城市徽章。"),
    s(60, "卡拉雅斯雨林—铁矿地貌", "Carajás Forest–Iron Range", "巴西 · Brazil", "雨林 · 铁矿山脊", -6.10, -50.20, [8, 9, 10], "forest", ["B08", "B04", "B03"], 20, "浓密雨林中露出铁红色山脊和采矿裸地。"),
    s(61, "刚果盆地桑加森林", "Sangha Forest", "刚果共和国 · Republic of the Congo", "赤道密林 · 河流林", 2.00, 16.00, [12, 1, 2], "forest", ["B08", "B04", "B03"], 24, "连续深绿森林被银色河道和湿地轻轻切开。"),
    s(62, "京那巴当岸河森林", "Kinabatangan Forest", "马来西亚 · Malaysia", "低地雨林 · 河道", 5.50, 118.20, [3, 4], "forest", ["B08", "B04", "B03"], 20, "蜿蜒河道穿过低地雨林，林地边界十分鲜明。"),
    s(63, "西伯利亚针叶林", "Siberian Taiga", "俄罗斯 · Russia", "连续针叶林 · 河流", 61.50, 90.00, [6, 7, 8], "forest", ["B08", "B04", "B03"], 28, "针叶林、河流和烧迹地组成辽阔而细密的绿色纹理。"),
    s(64, "芬兰湖区森林", "Finnish Lakeland Forests", "芬兰 · Finland", "湖泊—岛屿—针叶林", 62.00, 28.50, [6, 7, 8], "forest", ["B04", "B03", "B02"], 22, "湖泊、岛屿和针叶林像一幅蓝绿棋盘。"),
    s(65, "北海道大雪山森林", "Daisetsuzan Forest", "日本 · Japan", "温带林 · 火山高地", 43.65, 142.90, [9, 10], "forest", ["B08", "B04", "B03"], 18, "温带森林围绕火山高地铺开，秋色形成暖色斑块。"),
    s(66, "加州红木国家公园林区", "Redwood National Park Forests", "美国 · United States", "常绿林 · 山谷河网", 41.40, -123.90, [7, 8, 9], "forest", ["B08", "B04", "B03"], 18, "沿海常绿林和山谷河网形成深绿的指状纹理。"),
    s(67, "伦索伊斯马拉年塞斯国家公园", "Lençóis Maranhenses", "巴西 · Brazil", "白色沙丘 · 季节潟湖", -2.55, -43.12, [7, 8, 9], "wet", ["B08", "B04", "B03"], 18, "白色沙丘间散布蓝绿季节潟湖，水与沙勾出细密弧线。"),
    s(68, "萨斯喀彻温针叶林—湖区", "Saskatchewan Boreal Forests", "加拿大 · Canada", "北方针叶林 · 湖泊湿地", 54.00, -105.50, [7, 8], "forest", ["B04", "B03", "B02"], 26, "针叶林、湖泊和湿地彼此镶嵌成北方蓝绿色拼图。"),
    s(69, "安第斯南洋杉林", "Araucaria Forests", "智利 · Chile", "南洋杉林 · 火山高地", -38.70, -71.70, [1, 2], "forest", ["B08", "B04", "B03"], 18, "南洋杉林镶嵌在火山高地和开阔草地之间。"),
    s(70, "张掖丹霞", "Zhangye Danxia", "中国 · China", "彩色丹霞 · 裸地山脊", 38.92, 100.12, [5, 6, 7, 8, 9], "dry", ["B12", "B11", "B04"], 16, "红黄相间的丹霞脊线像层层叠起的彩色布褶。"),
]

# Keep the acquisition tool aligned with the final reviewed manifest.  The
# deleted id is intentionally not reintroduced if this helper is run again.
SITES = [site for site in SITES if site["id"] != "20"]


def choose_scene(session: requests.Session, site: dict) -> dict:
    payload = {
        "collections": ["sentinel-2-l2a"],
        "intersects": {"type": "Point", "coordinates": [site["lon"], site["lat"]]},
        "datetime": "2024-01-01T00:00:00Z/2026-12-26T23:59:59Z",
        "limit": 100,
        "query": {"eo:cloud_cover": {"lt": 35}},
        "sortby": [{"field": "eo:cloud_cover", "direction": "asc"}],
    }
    response = session.post(STAC_SEARCH, json=payload, timeout=90)
    response.raise_for_status()
    features = response.json().get("features", [])
    preferred = [
        f for f in features
        if int(f.get("properties", {}).get("datetime", "0000-00")[5:7] or 0)
        in site["preferred_months"]
    ]
    candidates = preferred or features
    if not candidates:
        raise RuntimeError(f"No Sentinel-2 L2A scene found for {site['id']} {site['name']}")
    candidates.sort(key=lambda f: float(f.get("properties", {}).get("eo:cloud_cover", 999)))
    feature = candidates[0]
    props = feature.get("properties", {})
    site = dict(site)
    site.update(
        {
            "item_id": feature["id"],
            "date_utc": props.get("datetime"),
            "cloud_cover_pct": props.get("eo:cloud_cover"),
            "mgrs_tile": props.get("s2:mgrs_tile"),
            "item_bbox": feature.get("bbox"),
            "stac_item_url": f"https://planetarycomputer.microsoft.com/api/stac/v1/collections/sentinel-2-l2a/items/{feature['id']}",
            "data_api_base": "https://planetarycomputer.microsoft.com/api/data/v1/item/preview.png",
        }
    )
    return site


def main() -> int:
    session = requests.Session()
    session.headers.update({"User-Agent": "Terrart-localonly/1.0 (Sentinel-2 sample preparation)"})
    selected = []
    errors = []
    for index, site in enumerate(SITES, 1):
        try:
            result = choose_scene(session, site)
            selected.append(result)
            print(
                f"[{index:02d}/{len(SITES)}] {result['id']} {result['name']} -> "
                f"{result['date_utc'][:10]} {float(result['cloud_cover_pct']):.2f}% {result['mgrs_tile']}",
                flush=True,
            )
        except Exception as exc:  # keep the rest of the batch moving
            errors.append({"site": site, "error": repr(exc)})
            print(f"[{index:02d}/{len(SITES)}] ERROR {site['id']} {site['name']}: {exc}", file=sys.stderr, flush=True)
        time.sleep(0.15)

    (OUT / "sites.json").write_text(json.dumps(selected, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (OUT / "errors.json").write_text(json.dumps(errors, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (OUT / "selection-summary.json").write_text(
        json.dumps({"requested": len(SITES), "selected": len(selected), "errors": len(errors)}, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"selected={len(selected)} errors={len(errors)}")
    return 0 if not errors else 2


if __name__ == "__main__":
    raise SystemExit(main())
