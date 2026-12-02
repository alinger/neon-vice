# NEON VICE · 霓虹罪恶城

一款用 Three.js 制作的第三人称霓虹城市动作沙盒。1987 年的海岸线、粉紫落日、棕榈与霓虹招牌，你要接管六座街区终端，把城市从巡逻无人机手里拿回来。

![NEON VICE 标题页](docs/screenshots/01-title.png)

## 直接开始玩

双击 `dist/index.html` 即可，无需安装、无需本地服务器。这是构建后的单文件版本（约 50.7 MB，角色、街边人群、三层行人 LOD、2K 人物图集与近景道具 GLB 已内联），已在 `file://` 下用 Chromium 实测进入游戏。

推荐使用桌面版 Chrome / Edge，键鼠操作，支持指针锁定。

| 按键 | 步行 | 驾驶 |
| --- | --- | --- |
| `W A S D` | 移动 | 油门 / 转向 / 倒车 |
| `Shift` | 冲刺 | 手刹 |
| `Space` | 跳跃 | 刹车 |
| `C` | 蹲伏 / 起身 | — |
| `E` | 进入附近载具 | 下车 |
| `V` | 切换视角 | 切换视角 |
| `Q / R / F` | 装填脉冲波 / 静电域 / 离子刃 | — |
| 鼠标左键 | 未装填技能时射击；装填后释放技能 | — |
| `X` | 换弹（18 发弹匣） | — |
| 长按 `H` | 破解附近终端 | — |
| `Esc` | 暂停 / 返回 | 暂停 / 返回 |
| `M` | 静音 | 静音 |

## 核心玩法

- **接管六座终端**：靠近广场中央的终端，长按 `H` 按街区 **2.4–4.2 秒**完成破解。每座 +1200 分，并让该街区切换为薄荷绿。
- **NEON-9 手枪**：开局自带一把程序化霓虹手枪，右手外侧可见枪身与青色能量滑套。左键在未装填技能时为即时命中射击：18 发弹匣、0.26 秒射速，命中无人机 -1 HP、可破坏物 -1 HP；带枪口闪光、曳光、命中光晕、轻微后坐力与 `gunShot` 音效；`X` 换弹（1.15 秒），空仓自动换弹；左下角 HUD 显示 `NEON-9 / 弹量 / READY-RELOAD-EMPTY`。选中 `Q/R/F` 技能后，左键优先释放技能。
- **第一/第三人称**：按 `V` 切换。第一人称相机固定在胶囊上的稳定眼位锚点，不再挂在会随 `run/idle` 动画上下摆动的 `Head` 骨骼上，因此前进时没有头部晃动；鼠标左右转、上下抬低头与第三人称一致，`V` 切回第三人称后追尾相机恢复约 7 m 距离。
- **高对比准星**：默认酸柠绿 `#d9ff3f`，中心 6 px 亮芯 + 16 px 对比环 + 四角 2 px 括号，外加深色描边与辉光，在粉紫路面、青色霓虹与暖色路灯前都能读清；装填技能后切为青色并扩大瞄准环，目标无效时切为红色；状态颜色即时切换，不靠缓慢淡入淡出。
- **街边人群**：主大道两侧有 **32 名真实骨骼行人**（16 男 / 16 女），来自 9 个 CC0 角色：休闲男、休闲女、商务男、连帽青年、建筑工、老妇人、女运动员、护士与少年。22 人沿人行道行走、10 人驻足；每名行人都是独立的 skinned mesh，拥有真实人体比例、**2K 基础色 + 1K 法线 + 512 金属粗糙度**衣物贴图与自己的 `walk` 循环。驻足者不是随机冻结，而是从 `walk` 循环的 40 帧里挑出双脚同时着地、间距自然的一帧，再用脚趾/脚掌骨骼做落地修正；随后叠加一层轻量生命动作：胸腔呼吸、重心微移、头部缓慢环视，交谈的两人还有前臂手势；行走者保留头部/脊柱的反向微动。出生点路缘有一对男女交谈，保证首屏就能看到人。行人不参与战斗与碰撞，纯环境角色。**行人 LOD**：22 m 内用 40k 高模；超过 22 m 切 8k LOD1，超过 68 m 切 2k LOD2，约 110 m 整人剔除（进入/退出分别带 3 / 4 / 8 m 滞回，实际 LOD1→LOD2 约 72 m、LOD2→剔除约 118 m）。LOD1 以 30 Hz、LOD2 以 20 Hz 更新骨骼，隐藏档位只同步 clip 时间；场景中始终只挂当前一档，避免额外 64 个隐藏 skinned mesh 参与每帧遍历。出生点实测 6–7 高模 / 12–13 LOD1 / 1 LOD2 / 12 剔除，人群 draw call 从 33 降到约 23。
- **躲避/瘫痪无人机**：六区共 12 架，按街区 3 / 2 / 2 / 1 / 2 / 2 编制。脉冲波、静电域、离子刃都能伤害它们；两发脉冲或一发离子刃可让无人机离线 13.5 秒。基础奖励 +180 分，4.5 秒内连续击落会进入 **CHAIN 连击**，奖励依次提升为 +240 / +300 / +360，并在准星下方显示倒计时。
- **打碎街景**：出生街区现有 **20 件**可破坏杂物——霓虹木箱 ×4、垃圾袋堆、A 字灯牌、木托盘、废油桶、霓虹广告牌、纸箱堆、旧轮胎、路锥，以及新增的 2 台工业垃圾箱、2 台霓虹贩卖机、1 个报刊箱、施工路障、堆叠货箱、金属垃圾桶。脉冲波每发 -1 HP，离子刃 -2 HP，静电域半径内直接清空；物体有 1–3 HP，碎裂后播放碎片、尘光、地面冲击环与 `smash` 音效，移除静态碰撞并加分（+30～+100），重开/重进时统一复原。建筑与任务终端保持不可破坏，避免影响主线可读性。
- **EMP 电箱**：六个街区各 1 台金属电箱（HP 2），打碎后 10 米内的非休眠无人机离线 4 秒，播放火花并熄灭眼灯，但不造成伤害、不加分、不计击杀、不触发 CHAIN。电箱本身 0 分；碎裂时出现 10 米青色冲击环/边界环，toast 与 HUD `#emp-status` 显示 `10m`、剩余秒数和“X 架离线”。六台都放在对应终端 5–12 米内，每台初始至少 1 架无人机在范围内，重开后复原。它把“先拆电箱再进场”变成清场之外的路线选择。
- **威胁归因 HUD**：被投射物命中时，屏幕边缘按来源方向显示 0.4 秒红色弧——0° 正前、+90° 右侧、-90° 左侧、180° 背后，低护盾晕影在弧下方。14 米内有 alert 无人机时，护盾条上方显示 `⚠ N 架无人机锁定` 并红色脉冲，离开 0.5 秒后淡出；破解被干扰时同一位置显示 `⚠ 破解被干扰`。破解交互条用 blocked（琥珀）/ channel（青）/ interrupted（品红）/ overload（红）四态文案与颜色；S 线仍在任务区单行显示，不新增面板，1280×720 与 1920×1080 都不遮准星。
- **动作与当前任务目标**：`Shift` 在已有 6.4 m/s 冲刺上追加 62° FOV；`Space` 沿用控制器的 8.2 m/s 起跳与 `jump` 动画，腾空时 HUD 读“腾空”；`C` 切换蹲伏，速度降到 1.2 m/s，相机 `lookAtHeightRatio` 从 0.56 降到 0.40，FOV 平滑收到 50°。GLB 只有 `cast / idle / jump / run / walk`，没有 crouch clip，因此蹲姿用运行时骨骼覆盖：缓存 `Hips / Spine / Spine01 / LeftUpLeg / RightUpLeg / LeftLeg / RightLeg / Head` 的 rest 四元数与位置，每帧在 `controller.update()` 后把 Hips 下移 14 cm、大腿 X +0.82 rad、小腿 X −0.35 rad、Spine/Spine01 X +0.32 rad、Head X −0.10 rad；起身恢复 rest pose 后交回动画系统。蹲下时 HUD 左下读“蹲伏”，`C` 再按、`Space`、载具、死亡与复活都会强制解除。左上任务区新增 `#mission-objective`：靠近节点显示 `前往金融区 · 76m`，终端旁显示 `长按 H · 破解码头区`，破解中显示百分比，受干扰显示 `清除 2 架无人机 · 再破解`，受击中断显示剩余 0.7 秒，过载提示松手；目标行按 lead / warn / hot / done 四色显示，并把 `mission-block` 加深色渐变承托，避免霓虹路面与泛光把 13px 目标行冲掉。
- **收集霓虹芯片**：全城 16 枚，每枚 +120 分、回复 15 能量，并为下一座终端累计减少 0.15 秒破解时间；最多累计 1.5 秒，完成一座节点后清零。芯片数量仍计入 S 条件。
- **驾驶**：7 辆程序化 80 年代跑车停在主大道与俱乐部外，按 `E` 上车。车有悬挂、抓地、手刹与车头灯。
- **死亡与重生**：护盾归零后扣除 250 分，显示 `SIGNAL LOST`，约 2.2 秒后在主大道出生点重生；驾车死亡会先强制下车。护盾低于 35 时画面边缘出现红色心跳警示。
- **胜利评级**：接管全部六座终端即通关。**S** = 用时 ≤ 240 秒、芯片 ≥ 10、死亡 = 0；**A** = 用时 ≤ 360 秒（未满足 S）；**B** = 其余。任务区常驻 S 线，结算逐项列出时间 / 芯片 / 死亡条件。

<p>
  <img src="docs/screenshots/08-hero-character.png" width="49%" alt="新的 GLB 主角与出生点" />
  <img src="docs/screenshots/09-hero-block.png" width="49%" alt="起点写实街区" />
</p>

![CAFE 店面与霓虹招牌](docs/screenshots/10-hero-cafe.png)

![file:// 单文件实机出生点](docs/screenshots/11-singlefile.png)

<p>
  <img src="docs/screenshots/12-hero-closeup.png" width="49%" alt="角色近景与街角" />
  <img src="docs/screenshots/13-hero-props.png" width="49%" alt="近景长椅、消防栓与弯臂路灯" />
</p>

![技能击碎霓虹木箱，碎片散落与 +60 分](docs/screenshots/14-breakables.png)

![NEON-9 手枪与第三人称近景](docs/screenshots/15-pistol.png)

<p>
  <img src="docs/screenshots/16-street-props.png" width="49%" alt="霓虹贩卖机" />
  <img src="docs/screenshots/17-heavy-props.png" width="49%" alt="垃圾箱、路障、垃圾桶与货箱" />
</p>

![NEON-9 开火，HUD 弹量 17/18](docs/screenshots/18-pistol-fire.png)

![第一人称稳定相机：行走时无头部上下晃动](docs/screenshots/19-first-person.png)

![高对比酸柠绿准星，在霓虹街景中保持清晰](docs/screenshots/20-crosshair.png)

![装填技能时准星切为青色并扩大瞄准环](docs/screenshots/21-crosshair-aim.png)

![主大道两侧的街边人群，近处为出生点交谈中的男女行人](docs/screenshots/22-street-crowd.png)

![真实骨骼行人近景：独立 walk 循环、2K 衣物图集、呼吸/转头/手势生命层与脚趾落地修正](docs/screenshots/23-pedestrian-closeup.png)

![三层行人 LOD 同屏对比：同一人物归一化到约 300 px 身高，LOD0 40k / LOD1 8k / LOD2 2k；用于检查轮廓、脚底与换档，不代表实际 80 m 屏幕尺寸](docs/screenshots/24-lod-comparison.png)

![80 m 处 LOD2 实景：人物约 35 px 高，轮廓完整、脚底贴地](docs/screenshots/25-lod2-street-80m.png)

![第九套街边角色 Teen Boy：蓝色 T 恤、工装短裤与板鞋，独立 walk 循环与 2K 图集](docs/screenshots/26-teen-boy.png)

## 技术实现

- **渲染**：Three.js `0.186.0`，ACES 色调映射、PCF 阴影、UnrealBloom 后处理、程序化天空与海面。
- **角色与载具**：`three-player-controller@0.6.3`（MIT）。主角换成 1.8 m 的 CC0 赛博格 GLB（Grab3D · Cyborg），经 Blender 优化到约 42k 三角面，保留 `idle / walk / run / jump / cast` 五个动画，接入胶囊碰撞、地面探测与第三人称弹簧相机；载具继续使用其 raycast 悬挂与底盘物理。`CharacterFactory.js` 仅作为模型加载失败时的程序化回退。
- **场景**：600 × 600 m 网格城市，主大道 26 m 宽、横街 18 m；出生点西侧新增一个手工写实样板街区（`HeroBlock.js`）：四栋沿街立面、砖墙/灰泥 PBR、带窗框和窗帘的分层窗户、独立条纹遮阳棚、消防梯、屋顶水箱、店面灯箱、可读招牌、井盖/雨水篦、空调外机、叶片灌木花箱、人行道伸缩缝、水洼与店面暖光。近景长椅、消防栓、垃圾桶和弯臂路灯是 Blender 建模的独立 GLB 道具（单件约 1.5–2k 三角面），异步实例化并带碰撞；建筑立面叠加污渍/AO 脏迹，深色窗玻璃带冷色反射，路缘与路面补了霓虹湿地反光和低亮度光池，CAFE 招牌带灯箱光晕与极细霓虹边线。其余城市仍为程序化生成，保证性能与可玩范围。
- **技能**：参考 [LinearAbiltyCastingThreeJS](https://github.com/achrefelouafi/LinearAbiltyCastingThreeJS)（MIT）的“装填 → 地面瞄准 → 释放”思路，自行实现 SDF 箭头/区域指示器与三种技能特效；未整体拷贝其材质或设置代码。
- **手枪与输入**：`WeaponSystem.js` 用程序化几何建出 NEON-9（滑套、枪管、握把、弹匣、青色发光条），挂在胶囊右手外侧，跟随角色朝向；射击从相机中心做 85 m hitscan，按最近命中的无人机球形包围盒或可破坏物 AABB 判定，生成曳光、枪口闪光、命中光晕、后坐力与 Web Audio 枪声。`Game.onMouseDown` 在未装填技能时转入 `weapon.fire()`；指针锁定状态下由 capture 阶段 `pointerdown` 处理，避免 `mousedown` 在锁定态丢失，同时拦截 `MapControls` 的 `setPointerCapture`。
- **相机修复**：`MapControls` 只作为 `three-player-controller` 的相机 rig，不再调用 `dispose()`（那会移除 pointer-lock 的相机事件），并在 `PlayerSystem.init()` 后将其 `enabled=false`；`Game.bindInput()` 在 pointer-locked 时以 capture 监听拦截 `pointerdown` 的 `stopImmediatePropagation()`，既保留 controller 的指针锁定视角，也消除 `InvalidStateError`。第一人称则把相机挂到胶囊上的 `fp-camera-anchor`（眼位 `(0,-0.05,0.22)`），不再使用动画 `Head` 骨骼作为父节点，彻底移除步态头部晃动。
- **准星可读性**：`#crosshair` 用酸柠绿 `--reticle` 变量统一默认态，中心亮芯/对比环/四角括号分别给出瞄准点、目标框与中心定位；`#crosshair.aiming` 与 `.invalid` 分别切换青色、红色，并改变环径。准星整体使用两层 `drop-shadow`（近黑描边 + 同色辉光）压住高亮霓虹和路面反光；状态样式不使用过渡，保证切枪/切技能时反馈即时。
- **街边人群**：`Pedestrians.js` 异步加载 **9 个 CC0 骨骼 GLB**（Grab3D：Casual Man / Casual Woman / Businessman / Hoodie Teen / Construction Worker / Elderly Woman / Female Athlete / Nurse / Teen Boy）。前 8 个资产先在 Blender 中用 `remove_doubles(0.0002)` 焊接 UV/法线接缝处的重合顶点，再减面到约 40k 三角面；第九个 Teen Boy 走同一套焊接 + 40k 减面流程。高位图集提升到 **2K base + 1K normal + 512 metal/roughness**，并保留原 UV 与骨骼；仅保留 `walk` clip。运行时用 `SkeletonUtils.clone` 克隆出 32 份（16 男 / 16 女，22 行走 / 10 驻足），每个行走者独立一个 `AnimationMixer`，到人行道尽头后 0.35–0.75 s 转身；驻足者用 40 帧采样选双支撑帧冻结，随后临时求值一次骨骼，用 `LeftToeBase` / `RightToeBase` / `Foot` 对齐地面。**生命层**：驻足者每帧先恢复冻结姿态，再叠加胸腔呼吸、脊柱重心微移、颈部/头部缓慢环视；交谈的两人有前臂手势；行走者在 mixer 求值后叠加头部/脊柱反向微动。Grab3D 骨架没有 jaw、eye 或 finger 骨，所以生命层只做头/颈/躯干/前臂，不伪造表情。材质关闭 mipmap、改用 `LinearFilter` 与 anisotropy 8，避免 UV 图集在远处把白 T 恤混到夹克上；脚下用一张实例化渐变假阴影，无碰撞体。**三层 LOD**：同一套骨骼和 `walk` clip 另导出 9 个 8k 三角面 LOD1 与 9 个 2k 三角面 LOD2（均无贴图，复用高位 2K/1K/512 材质与 UV）；LOD1 + LOD2 共 18 个文件、约 6.5 MB。每名行人只把当前档位的 skinned mesh 挂进场景，切档时移除旧档、挂入新档；22 m 内 40k，22–68 m 8k，68 m 外 2k，110 m 整人剔除，带 3 / 4 / 8 m 滞回。LOD1 以 30 Hz、LOD2 以 20 Hz 更新 mixer，隐藏档仅同步 action time；从剔除恢复或换档时立即求值一次，避免姿态跳变。
- **可破坏街景与 EMP 电箱**：`Destructibles.js` 用 20 个街景 prop 加 6 个街区电箱管理可破坏层，每个物体带视觉组、HP、静态碰撞盒和碎片调色；电箱额外带 `emp` 半径/时长/街区字段，`resolveJunctionSpot()` 先用 1.2 米净空检查 `city.colliders`，再按 7.5–11.5 米半径回退，保证不放进建筑且离终端不超过 12 米。`AbilitySystem` 的脉冲波/静电域/离子刃分别通过路径、半径和直线查询命中，手枪通过 hitscan 查询；破坏时隐藏本体、`removeCollider` 移除碰撞、生成受重力影响的碎片和加性冲击环，并把 `onBreak` 回调接到 `Game.handlePropBreak`。普通 prop 走计分与 toast，电箱改走 `DroneSystem.emp()`：10 米内非休眠无人机进入 `disabled`、`disabledTimer=4`、`disabledBy='emp'`，清掉在飞投射物并播放火花/熄灭眼灯，不调用 `onDisable`；`reset()` 在重开/自由探索时重新显示并挂回全部碰撞盒。
- **威胁归因 HUD**：`Game.damageDirection()` 把相机前向与投射物命中位置投到 XZ 平面，用 `atan2(right·toSrc, forward·toSrc)` 得到 0° 正面 / +90° 右侧的屏幕角度；`HUD.damage(angle)` 设置 `#damage-arc` 的 `--damage-angle`，CSS 用 `100vw × 100vh` 椭圆环 + `conic-gradient` 54° 红色弧段 + 径向遮罩把弧放到屏幕边缘，`z-index 6` 高于低护盾晕影的 `z-index 4`。`Game.updateHud()` 每帧用 `alertCountNear(player.position, 14)` 统计 alert 无人机，配合 `hackTerminal.hackState === JAMMED` 写入 `threatHold=0.5`；HUD 的 `#drone-threat` 位于护盾条上方，显示 `N 架无人机锁定` / `破解被干扰`。破解交互条的 `data-state` 由 `JAMMED` 映射为小写 `blocked`，其余状态小写化，修复了 W1 中大写 `data-state` 与 CSS 小写选择器不匹配、状态色从未生效的问题。
- **单位约定**：世界单位为米；`playerModelConfig.scale = 0.01`，胶囊高 1.8，步行/冲刺/蹲伏约 2.3 / 6.4 / 1.2 m/s；相机 `minCamDistance 420 / maxCamDistance 720` 会在初始化时乘 0.01，得到 4.2–7.2 m，基础 FOV 54°，冲刺/腾空/蹲伏/驾驶平滑到 62 / 60 / 50 / 58°；驾驶时上限提升到 14 m。
- **音频**：Web Audio 程序化 Synthwave 音轨与技能、破解、引擎、受击音效，无音频素材文件。
- **单文件构建**：`vite-plugin-singlefile` 内联 JS/CSS；构建后由 `scripts/strip-worker.mjs` 删除未被使用的 `three-mesh-bvh` worker，`dist/` 只保留 `index.html`。

## 开发与构建

```bash
cd neon-vice
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # 生成单文件 dist/index.html
npm run preview  # 预览构建产物
```

> 注意：`dist/index.html` 已是完整可玩版本。仓库里的 `docs/screenshots` 仅用于文档展示，不参与运行。

## 目录

```text
neon-vice/
├─ index.html
├─ src/
│  ├─ main.js
│  ├─ core/Game.js              # 渲染、状态机、输入、系统接线
│  ├─ game/
│  │  ├─ CharacterFactory.js    # 程序化角色与动画
│  │  ├─ PlayerSystem.js        # 控制器封装、护盾/复活
│  │  ├─ AbilitySystem.js       # 三技能、SDF 指示器、特效
│  │  ├─ WeaponSystem.js        # NEON-9 手枪、hitscan、曳光与弹药
│  │  ├─ TerminalSystem.js      # 六终端、破解、完成特效
│  │  ├─ DroneSystem.js         # 巡逻/射击/瘫痪/复活
│  │  ├─ PickupSystem.js        # 霓虹芯片
│  │  └─ WorldVehicles.js       # 可驾驶跑车与环境交通
│  ├─ world/
│  │  ├─ City.js                # 城市、道路、建筑、灯光、地标
│  │  ├─ HeroBlock.js           # 出生点四栋写实样板街区与街面道具
│  │  ├─ Destructibles.js       # 可破坏街景、HP、碎片、碰撞挂载/移除
│  │  ├─ Pedestrians.js         # 32 名真实骨骼男女街边人群、2K 图集、生命层与三层 LOD
│  │  └─ Neon.js                # 程序化纹理、色板、霓虹材质
│  ├─ audio/Audio.js            # 程序化音乐与 SFX
│  └─ ui/                       # HUD、标题/暂停/胜利/死亡、样式
├─ assets/models/
│  ├─ cyborg-rigged.glb         # CC0 原始角色（300k 三角面）
│  ├─ cyborg-neon.glb           # 优化版（约 42k 三角面、5 动画）
│  ├─ hero-props.glb            # Blender 街具：长椅/消防栓/垃圾桶/路灯
│  └─ pedestrians/              # 9 个 CC0 骨骼角色（2K/1K/512 图集）、9 个 8k LOD1、9 个 2k LOD2 与 LICENSE.txt
├─ scripts/
│  ├─ build_cyborg.py           # Blender 减面、补动画、导出
│  ├─ build_street_props.py     # Blender 街具建模与 GLB 导出
│  ├─ build_teen_pedestrian.py  # 第九角色 Teen Boy 的焊接、40k 减面与导出
│  ├─ build_pedestrian_lods.py  # 9 个 8k LOD1 / 9 个 2k LOD2 生成
│  ├─ upgrade_pedestrian_textures.py # 用原始 2K 图集替换高位 GLB 内嵌贴图
│  └─ strip-worker.mjs
├─ dist/index.html              # 最终单文件成品
└─ docs/screenshots/
```

## 已验证

2026-12-01 完成十一轮迭代：首屏/近景视觉、可破坏街景、相机视角修复、NEON-9 手枪/第二批街景道具、第一人称稳定相机、高对比准星、街边人群从程序化低模升级为 **32 名真实骨骼 GLB 行人**、真实 GPU 基准 + 三层行人 LOD / 剔除，以及 **人物资产层优化**（2K 图集、第九套 Teen Boy、呼吸/转头/手势生命层）。最终单文件构建上完整回归 **33 通过 / 0 失败**；武器/道具专项 **16 通过 / 0 失败**；第一人称专项 **10 通过 / 0 失败**（行走时相机 y/x 振幅均为 0）；准星样式专项 **10 通过 / 0 失败**；街边人群专项 **28 通过 / 0 失败**（含 9 个角色、三层 LOD 切档、8k / 2k 三角形预算、110 m 剔除、“只挂当前档”、三档姿态缓存与头部独立转动断言）。详细结果见 [`docs/TEST-REPORT.md`](docs/TEST-REPORT.md)。

- `npm run build` 成功，`dist/index.html` 单文件 **50,785,709 字节**（约 50.79 MB，gzip 29,350.28 kB，128 个模块），SHA256 `841CDE509683AF26F509B9DCFB440F8A141CB6A24861C6BCEB36798CCE8E86A1`；9 个高位角色、9 个 LOD1、9 个 LOD2 与道具 GLB 以 base64 内联，`dist/` 仅保留该文件。
- `file://` 直接打开可进入标题页并开始游戏；鼠标点击画布后 `document.pointerLockElement === viewport`，在 1280 × 720 下把鼠标从 `(0,0)` 移到 `(900,380)`，相机方位角从 `Math.PI` 变为约 `2.7313`（Δ≈-0.4103 rad）；点击过程中无 `setPointerCapture` / `InvalidStateError`。
- **真实 GPU 基准**：NVIDIA GeForce RTX 3070 / ANGLE D3D11 / 1280 × 720 锁定帧率 6.0 s 采样 **60.16 FPS / 平均 16.67 ms / p95 16.8 ms**；解锁 rAF 后 1920 × 1080 为 **122.2 FPS / 8.20 ms / p95 9.9 ms**。基线（pre-LOD 29.7 MB）同条件 720p 为 56.5 FPS、1080p 解锁为 117.0 FPS。当前出生点可见 6 个 40k + 13 个 8k + 1 个 2k（约 346k 三角面），12 人整人剔除；2K 图集 + 9 个角色后 wall-clock 仍保持浏览器锁定 60 FPS，1080p 解锁反而略高于上一轮。 
- **第一人称专项**：`V` 后相机父节点为 `fp-camera-anchor`，相机局部坐标固定为 `(0,0,0)`；按住 `W` 连续采样 22 帧，相机世界坐标 y 振幅 `0`、x 振幅 `0`（旧版挂在 `Head` 骨骼时 y 抖动约 4 cm、x 摆动约 7 cm），前进位移约 2.41 m；鼠标转视角仍由胶囊 yaw 驱动（-0.2453 → -0.4103）；再按 `V` 回到第三人称，相机重新挂回 `Scene`，距玩家约 7.06 m。
- **准星专项**：1280 × 720 下准星中心恰好 `(640,360)`；默认 6×6 px 亮芯、2 px 酸柠绿括号、16 px 对比环与双层阴影；`Q` 装填后括号变青色、环径 16 → 20 px；无效目标态括号与环变红色；无页面错误。截图见 `docs/screenshots/20-crosshair.png` 与 `21-crosshair-aim.png`。
- **街边人群专项**：32 名行人 / 16 男 / 16 女；22 名行走、10 名驻足；**9 个真实角色 GLB**、32 个高位 skinned mesh + 32 个 LOD1 + 32 个 LOD2、1068 根高位骨骼；9 个 `walk` clip 在三个档位同名；高位图集为 2K base / 1K normal / 512 MR；LOD1 实测 7999–8000 三角面，LOD2 实测约 2000 三角面；近距 8 m 保持 40k、30 m 切 LOD1、80 m 切 LOD2、120 m 整人剔除；三档计数合计 32，且任意时刻每人只有当前档挂在场景中；站立者鞋底距地面约 0.010–0.023 m；贴图关闭 mipmap；行走者沿人行道推进、驻足者位置不变；三档姿态缓存全部存在，驻足者头部 yaw 可从 0.004 独立转到 0.043；`reset()` 全部回到起始桩位；所有行人 x 保持在主大道两侧人行道（-20.7 ～ 17.5）；人群 draw call 793 → 816（+23，12 人已剔除）。截图见 `docs/screenshots/22-street-crowd.png`、`23-pedestrian-closeup.png`、`24-lod-comparison.png`、`25-lod2-street-80m.png` 与 `26-teen-boy.png`。
- 起点西侧写实街区随场景加载，含 4 栋沿街建筑；PALMS / CAFE / ARCADE 招牌可读；`hero-prop-pack` 成功实例化 Bench / Hydrant / TrashCan / StreetLamp 四类道具，路灯带局部暖光和光晕；井盖、雨水篦、空调外机、湿路霓虹光池与叶片灌木在最终构建中均正常。
- **W7 EMP 电箱专项**：2026-12-02，6 区各 1 台电箱，均落在终端 5–12 米内且与 `city.colliders` 保持 ≥1.2 米净空；每台初始至少 1 架无人机在 10 米内。码头区碎裂实测 2 架 10 米内无人机 `disabledBy='emp'`、定时 4.00 秒、HP 不变，11.60 米外的第 3 架不受影响，分数/击杀/CHAIN 均不变；10 米青色冲击环/边界环与 `#emp-status` 同步显示 `10m / 4.0s / 2 架离线`；6 秒后离线机恢复巡逻、眼灯与射击节奏（`fireTimer` 重置为 2.0 秒），`beginRun()` 后电箱与无人机全部复原；六台电箱随后逐一打碎全部生效、0 分、0 击杀。W7 自动化 **12/12 PASS、0 error**；W6 8/8、W5 13/13、W4 13/13、W3 22/22、W2 18/18、W1 9/9 与 6/6 通关回归全部通过。详见 [`docs/P0-W7-验收.md`](docs/P0-W7-验收.md)。截图见 `docs/screenshots/p0-w7-junction-box.png` 与 `p0-w7-emp.png`。
- **W8 HUD 威胁专项**：2026-12-02，受击方向按相机前向与投射物命中位置计算，正面 0°、右侧 +90°、左侧 -90°、背后 180°，屏幕边缘红色弧持续 0.4 秒；14 米内 2 架 alert 无人机显示 `⚠ 2 架无人机锁定`，14 米边界 13.8 米计入、14.4 米排除，离开 0.5 秒后淡出；仅破解被干扰时显示 `⚠ 破解被干扰`；blocked / channel / interrupted / overload 四态文案与按键色分别为琥珀 / 青 / 品红 / 红；S 线在 1920×1080 与 1280×720 均为单行且不与准星矩形相交；方向弧 z-index 6 高于低护盾晕影 z-index 4，全屏红闪仅保留 `rgba(255, 30, 70, 0.24)` 环境底色。W8 自动化 **13/13 PASS、0 error**；W1–W7 与 6/6 通关回归全部通过。详见 [`docs/P0-W8-验收.md`](docs/P0-W8-验收.md)。截图见 `docs/screenshots/p0-w8-threat.png`、`p0-w8-blocked.png`、`p0-w8-damage.png` 与 `p0-w8-threat-1280.png`。
- **W9 玩家动作与当前任务目标专项**：2026-12-02，`C` 蹲下后 `moveState=crouch`、HUD 读“蹲伏”、Hips 下移 14 cm、左大腿四元数明显变化、速度 1.2 / 1.2、相机 0.40；再按 `C` 恢复 2.3 / 6.4 与 0.56；`Shift + W` 实测 `curPlayerSpeed=6.4`、FOV 61.97；`Space` 起跳初速度 8.2、0.05 秒后 y 1.6→1.961、HUD 读“腾空”、FOV 59.98；蹲下后按 `Space` 先起身再起跳，`crouching=false`、`onGround=false`、`velocityY=8.2`；任务目标四态（IDLE / JAMMED / CHANNEL / INTERRUPTED / OVERLOAD）文案与 lead / warn / hot / done 四色正确；1920×1080 与 1280×720 下目标行均在 `.mission-block` 内、不压 stats、不碰准星。W9 自动化 **26/26 PASS、0 error**；W1 9/9、W2 18/18、W3 22/22、W4 13/13、W5 13/13、W6 8/8、W7 12/12、W8 13/13 与 6/6 通关回归全部通过，通关 `winAt=24.21s`、Rank A、`deaths=0`、`dormant=12`。详见 [`docs/P0-W9-验收.md`](docs/P0-W9-验收.md)。截图见 `docs/screenshots/p0-w9-objective.png`、`p0-w9-crouch.png`、`p0-w9-jump.png`、`p0-w9-sprint.png` 与 `p0-w9-crouch-side.png`。
- `W` 前进、`Space` 跳跃（约 1.2 m 跳高，落回原高度）、`Q` 装填/左键释放/冷却/能量消耗均正常。
- **NEON-9 专项**：开局弹匣 18/18，右手可见枪身；两发左键将 2 HP 木箱打碎（HP 2→1→0、`visible=false`、碰撞句柄置空、+60 分）；一发命中巡逻无人机使其 2→1 HP；`X` 换弹回到 18 发，HUD 从 `RELOAD` 回到 `READY`；指针锁定后真实左键路径使弹量 18→17；`beginRun()` 复原弹匣与全部可破坏物。
- **可破坏街景专项**：20 件道具全部注册静态碰撞；两发脉冲打碎 2 HP 木箱（+60 分）；一次静电域连锁打碎 3 件（+165 分）；一发离子刃打碎 2 HP 废油桶（+60 分）；新增工业垃圾箱、霓虹贩卖机、报刊箱、施工路障、堆叠货箱、金属垃圾桶均可命中、碎裂与复位；重开后 20 件全部恢复、碰撞盒恢复 20 个、碎片清空。
- 完整长按 `H` 破解一个终端：进度 0 → 1，得分 +1200。
- 静电域与离子刃可瘫痪无人机；连续击落触发 CHAIN 连击并更新 HUD。
- 载具 `E` 进入/下车、驾驶相机上限 14 m（实测约 12.6 m）、按 `W` 沿车头方向行驶、手刹与车灯正常。
- 无人机 AI 会锁定、开火并命中玩家，护盾下降；`SIGNAL LOST`、扣分、重生、驾车死亡强制下车均正常。
- `Esc` 暂停/恢复/取消装填、重新开始、退出标题、通关后自由探索均可用。
- 通关结算 Rank **S / A / B** 逻辑、任务区 S 线、逐项条件与胜利界面可用；最佳记录按 S > A > B 比较，旧记录缺少 `hacked` 时回退 6/6；窗口缩放后渲染器同步。

## 说明与限制

- 当前只适配桌面键鼠与指针锁定，未做移动端触控。
- 街边人群是 Grab3D 的 CC0 **风格化写实**骨骼角色，不是照片级扫描真人；近景仍能看到插画化的皮肤与布料质感。9 个 40k 模板 + 9 个 8k LOD1 + 9 个 2k LOD2，2K 图集让单文件增至约 50.7 MB；首次 `file://` 打开会先解码内联 GLB，标题页出现前有一个短暂加载阶段。LOD2 在 68 m 外才出现，不用于出生点近景；把 2k 模型放大到 300 px 检查时仍能看出低模轮廓。Grab3D 骨架没有 jaw / eye / finger 骨，当前只能做头部、颈部和前臂的次级动作，不能做眨眼、口型或手指表情。
- 32 名行人不参与战斗、不会被子弹命中，也没有碰撞体；他们只走人行道，行走范围限定在主大道四个街段。
- 可破坏层中，街边杂物仍只覆盖起点街区的 20 件；另有六区各 1 台 EMP 电箱（共 6 台）。建筑、任务终端和载具仍保持不可破坏，以保证主线可读性与碰撞稳定。EMP 电箱每台初始至少 1 架无人机在 10 米内，但无人机沿轨道移动，拆箱瞬间仍可能错过目标；旧城区已把电箱从 `(-187,55)` 收到 `(-186,56)`，初始最近目标 9.35 米。
- **威胁 HUD 不是真人验证的“可读性”**：受击弧按 XZ 方向、命中瞬间相机与投射物位置计算，不区分高度与音效方向；14 米锁定按 alert 状态与 XZ 距离计数，不检查 LOS；0.5 秒淡出按 30 Hz HUD 节流；S 线只测 1280×720 与 1920×1080 矩形不相交，不保证复杂画面下玩家能一眼读到。W4/W5/W6/W7/W8 的真人样本仍未执行。
- **W9 蹲伏是运行时骨骼姿态，不是独立 crouch clip**：当前 GLB 只有 `cast / idle / jump / run / walk`，蹲姿在 `controller.update()` 之后覆盖 Hips、双腿、脊柱与头部的 rest 变换，起身再恢复；因此蹲着移动时腿部不会播新的蹲行循环，脚底也没有单独的 IK 落地修正。碰撞胶囊没有缩小，蹲下不能钻过低矮障碍，也不会改变受击体积。`C` 是唯一蹲伏键；没有 Ctrl / 右键兼容。W9 的 26/26 自动化只证明状态、数值、骨骼变换、HUD 文案与两种分辨率的布局，不证明真人在默认背后视角能一眼读出蹲姿；`p0-w9-crouch-side.png` 是验收侧视，不是默认追尾视角。W9 真人样本同样未执行。
- 手枪为即时命中（hitscan），没有弹道下坠、穿透或部位伤害；射击视觉从相机中心判定，第三人称枪口与准星在同一条射线上做近似对齐。
- 第一人称刻意不模拟头部步态晃动，以舒适度优先；如需轻微呼吸感，可在 `PlayerSystem.js` 的 `fp-camera-anchor` 上叠加低频偏移，而不是重新挂回 `Head` 骨骼。
- 无头软件渲染（SwiftShader）下约 1 FPS（32 名骨骼行人在软件光栅化下开销较大），游戏内 `dt` 上限 0.05 s，因此自动化测试里的“游戏时间”会明显慢于真实时间。真实硬件 RTX 3070 / D3D11 / 1280 × 720 实测 **60.16 FPS**（浏览器锁定帧率），1080p 解锁 **122.2 FPS**；32 人全程 40k 的基线为 56.5 / 117.0 FPS。当前出生点可见 6×40k + 13×8k + 1×2k（约 346k 三角面），12 人剔除；9 个角色的 2K 图集与 2K LOD 资产把单文件带到约 50.7 MB，但场景中同时只挂一档，CPU 遍历与 96 个隐藏 skinned mesh 的方案相比明显更低。LOD2→剔除仍是硬切，实际阈值约 118 m；在该距离下正常 54° FOV 中人物只有几个像素，不再出现旧版 68 m 处的明显消失。
- 城市视觉走“深夜霓虹 + 强反差”路线，路面与背光面偏暗；如果觉得太黑，可调整 `src/world/City.js` 中的 `toneMappingExposure`、半球光强度与路灯池透明度。
- 本项目是致敬 80 年代开放城市动作游戏氛围的原创程序化作品，不含任何 GTA 素材、商标或角色。

## 参考与许可

- [three-player-controller](https://github.com/hh-hang/three-player-controller) — MIT，角色控制器与载具物理。
- [LinearAbiltyCastingThreeJS](https://github.com/achrefelouafi/LinearAbiltyCastingThreeJS) — MIT，技能瞄准与地面指示器设计参考。
- Grab3D · Cyborg — CC0 1.8 m 赛博格角色，原始文件保留在 `assets/models/cyborg-rigged.glb`；已用 Blender 减面、补 idle/jump/cast 动画并导出为 `cyborg-neon.glb`。
- Grab3D · 9 个街边行人角色 — CC0 1.0：Casual Man、Casual Woman、Businessman、Hoodie Teen、Construction Worker、Elderly Woman、Female Athlete、Nurse、Teen Boy；原始下载页见 `assets/models/pedestrians/LICENSE.txt`，本项目对重合顶点焊接、40k 高位 / 8k LOD1 / 2k LOD2 减面、2K/1K/512 贴图缩放与动画裁剪的说明也记录在该文件。
- 长椅、消防栓、垃圾桶和弯臂路灯由本项目在 Blender 中建模并导出为 `hero-props.glb`，随项目按 MIT License 使用。
- 本项目代码、场景、载具、纹理、音频均为程序化生成或原创，采用 MIT License；角色资产按其 CC0 许可使用。

