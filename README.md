# 像素风饮食作息看板 · Pixel Diet Dashboard

> A pixel-art, game-style dashboard for daily meals and sleep. Pure HTML/CSS/JS, reads two CSV files, runs on GitHub Pages.

一个像素游戏风格的饮食和睡眠看板。没有后端、不用构建，数据就是 `data/` 里的两张 CSV 表：吃了什么、几点睡。把表填上，页面就会算出热量、三大营养素、睡眠，再配上等级、成就和每周结算。

**在线预览：** https://micheal7355608.github.io/pixel-diet-dashboard/ （示例数据，全部是编的）

![看板截图](docs/screenshot.png)

## 有什么

- **能量槽**：当天热量，25 格像素血条，超出目标的格子变红。
- **属性面板**：蛋白质、脂肪、碳水，各自对着目标。
- **存档点 · 回血**：睡了多久、几点睡几点起，半小时一格的睡眠时间轴。
- **道具栏**：当天每一餐吃了什么、各多少千卡。
- **今日任务**：喝水、走路之类的小任务，自己点勾，全完成放烟花（只存在本机浏览器里）。
- **等级 / 成就 / 结算画面**：记录、控卡、早睡都会加经验；12 个成就；本周、本月给出 S 到 D 的评级和一条改进建议。
- **战绩回放**：最近两周的热量柱状图和睡眠图，点哪天就切到哪天。
- **背景**：一整个像素世界，天空按本地时间分清晨、白天、黄昏、夜晚；往下滚，探险家会顺着绳子下到土里、鼹鼠窝、水晶洞和岩浆层。
- **小螃蟹**：左上角的吉祥物，心情跟着当天数据变（超标会流汗、熬夜会打瞌睡），戳它会说话。
- **喂螃蟹**：把当天的饭菜拖到螃蟹身上（点一下也行），吃得刚好它会开心，超了会撑得冒汗，蛋白质够了会举钳子。
- **挖宝藏 + 收藏柜**：每有一天热量达标，地底就多埋一件宝物。点绳子上的小人或收藏柜里的按钮，把它挖出来放进柜子，越往后埋得越深。
- **睡觉模式**：到了放手机的时间，页面变暗，螃蟹戴上睡帽，标题下面出现熄灯倒计时。时间在 `js/config.js` 的 `bed`/`wake` 里改，也可以用 `window.PX_SLEEP_PLAN` 按日期排一个渐进的早睡计划。
- **喝水打卡**：8 个像素水杯，点一下加一杯，喝满自动勾上今日任务的喝水。
- **每日小挑战**：每天按日期抽一张健康小任务卡，完成了经验 +15。
- **回看某一天**：点周历上的某一天，螃蟹用一两句话复盘那天的饮食和睡眠。

## 设计

- 配色用 PICO-8 风格的 16 色调色板，面板是奶油色“窗口”，加黑色像素描边和硬阴影。
- 像素字体只用在标题和大数字上，正文用系统无衬线字体，保证小字也看得清。
- 背景和所有图表都是代码画出来的 SVG 方块，没有图片文件。
- 系统设置了“减少动态效果”时，动画会停掉。

## 目录

```text
index.html            页面结构，每个面板是一个 data-draw="名字" 的元素
css/style.css         全部样式
css/play.css          互动玩法的样式
js/config.js          你的目标（热量、蛋白质、理想睡眠时间……）← 一般只改这个
js/dash.js            小运行时：读 CSV，把数据交给各个面板去画
js/app.js             各个面板的画法
js/scene.js           像素背景世界
js/play.js            六个互动玩法（喂螃蟹、挖宝藏、睡觉模式、喝水、挑战卡、回看），进度存在本机浏览器里
data/daily.csv        每天一行：总热量、营养素、睡眠
data/meals.csv        每餐一行
tools/rebuild_daily.py 按 meals.csv 重新汇总 daily.csv 的每日总数
docs/ai-prompt.md     让 AI 看照片帮你记账的提示词
fonts/                Fusion Pixel 像素字体（OFL 授权）
vendor/               d3.js
```

## 数据格式

**data/meals.csv**：每餐一行

| 列 | 含义 | 例子 |
|---|---|---|
| date | 日期 | 2026-12-01 |
| meal | breakfast / lunch / dinner / snack | lunch |
| foods | 吃了什么，英文逗号分隔；可写成 `店名:食物1,食物2` | "米饭1碗,西兰花炒虾仁" |
| kcal | 热量（千卡） | 640 |
| protein_g / carb_g / fat_g | 蛋白质 / 碳水 / 脂肪（克） | 34 / 85 / 16 |
| note | 备注，可空 | |

**data/daily.csv**：每天一行

| 列 | 含义 | 例子 |
|---|---|---|
| date | 日期 | 2026-12-01 |
| kcal, protein_g, carb_g, fat_g | 当天总数（可以用脚本从 meals.csv 算） | 1720, 72, 225, 56 |
| bedtime | 前一晚几点睡（24 小时制） | 23:30 或 00:45 |
| wake | 当天几点起 | 07:00 |
| sleep_h | 睡了几小时 | 7.5 |
| note | 备注，可空 | |

某天只记了睡眠、没记饮食也可以，热量那几列留空即可。一天算“结算完”的条件是：已经过去了，或者已经记了晚餐。

## 在电脑上运行

浏览器不允许直接双击打开的网页读取 CSV，所以要开一个本地服务器：

```bash
git clone https://github.com/micheal7355608/pixel-diet-dashboard.git
cd pixel-diet-dashboard
python3 -m http.server 8000
```

然后打开 http://localhost:8000 。

## 更新数据

**手动：** 用 Excel、WPS 或任意文本编辑器打开 `data/meals.csv`，加一行；睡眠写进 `data/daily.csv`。然后运行

```bash
python3 tools/rebuild_daily.py
```

它会按 meals.csv 重新算每天的热量和营养素总数，睡眠列不动；如果填了 bedtime 和 wake 但没填 sleep_h，也会顺手算上。

**交给 AI（推荐）：** 拍下每一餐发给能看图的 AI 助手，让它估算并给你一行 CSV，粘进 `meals.csv` 就行。提示词和例子见 [docs/ai-prompt.md](docs/ai-prompt.md)。如果你用的 AI 工具能直接改文件，也可以让它直接追加行并运行上面的脚本。

> AI 看照片估热量的误差通常不小，看一周的趋势比纠结单日数字更有用。这个看板只是记录工具，不是医疗或营养建议。

## 改成你自己的目标

打开 `js/config.js`：

```js
window.PX_T = { kcalLo: 1800, kcalHi: 2000, protein: 90, fat: 60, carb: 250, sleep: 7, bed: 23.5, wake: 7 };
```

`bed: 23.5` 表示 23:30 前入睡算“准时”。成就、评级、睡眠时间轴上的黄线都会跟着变。标题和副标题直接改 `index.html`。

## 发布到 GitHub Pages

1. Fork 这个仓库（或者新建仓库把文件传上去）。
2. 仓库 Settings → Pages → Source 选 “Deploy from a branch”，分支选 `main`，目录选 `/ (root)`。
3. 一两分钟后打开 `https://你的用户名.github.io/仓库名/`。

之后每次改完 CSV 推上去，页面会自动更新。注意：**公开仓库里的数据谁都能看到**，不想公开自己的饮食记录的话，就只在本地运行，或者用私有仓库（GitHub 免费账号只能给公开仓库开 Pages，私有仓库开 Pages 要付费账号）。

改了 `js/` 或 `css/` 里的文件后，把 `index.html` 里引用它们的 `?v=` 后面的数字加一，不然浏览器可能还在用旧的缓存。CSV 每次都会重新读，不用管。

## 自定义面板

每个面板都是 `index.html` 里一个带 `data-draw="名字"` 的元素，画法在 `js/app.js` 里用 `dash.draw('名字', el => { ... })` 注册。读数据用 `dash.data('daily')` / `dash.data('meals')`，返回 `{ status: 'ok', data: [每行一个对象] }`。想加新面板：在 HTML 里放一个元素，在 app.js 里注册一个同名的画法，再把名字加进 `PX_ALL` 让它在切换日期时重画。

## 授权 · License

- 代码和示例数据：MIT，见 [LICENSE](LICENSE)。
- 像素字体：[Fusion Pixel Font](https://github.com/TakWolf/fusion-pixel-font) by TakWolf，SIL Open Font License 1.1，见 [fonts/OFL.txt](fonts/OFL.txt)。
- [D3.js](https://d3js.org)：ISC License，见 [vendor/d3-LICENSE.txt](vendor/d3-LICENSE.txt)。
