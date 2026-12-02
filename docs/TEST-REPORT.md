# NEON VICE · 完整功能测试报告

- 测试日期：2026-12-01
- 测试对象：`dist/index.html`（`file://` 单文件构建）
- 浏览器：Chromium（Playwright，无头）
- 渲染：SwiftShader 软件渲染，`--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`
- 视口：1280 × 720（窗口缩放项切至 1024 × 768）
- 结果：**33 通过 / 0 失败**，页面无 JS 错误；可破坏街景专项 **20 件**全部注册碰撞，脉冲/静电域/离子刃/手枪命中与重开复原流程通过；相机/手枪专项 **16 通过 / 0 失败**；第一人称稳定相机专项 **10 通过 / 0 失败**；准星样式与状态专项 **10 通过 / 0 失败**；街边人群专项 **28 通过 / 0 失败**（9 个真实骨骼 GLB、2K/1K/512 高位图集、32 个高位 skinned mesh + 32 个 LOD1 + 32 个 LOD2、1068 根高位骨骼、22 m / 68 m / 110 m 三层切档与剔除断言、三档姿态缓存与头部独立转动断言）。真实 GPU 基准、第九角色与人物资产层结果见第十一轮。

## 测试范围

| # | 项目 | 结果 | 关键观测 |
| --- | --- | --- | --- |
| 1 | 启动与资源就绪 | PASS | `status=title`，`__ready=true`，无致命错误 |
| 2 | 场景实体计数 | PASS | 6 终端 / 12 无人机 / 16 芯片 / 7 载具 |
| 3 | 标题页显示 | PASS | 标题、任务简报、操作说明可见 |
| 4 | 开始游戏 | PASS | 进入 `playing`，标题隐藏、HUD 显示 |
| 5 | `W` 前进 | PASS | 4 秒内沿主大道 dz ≈ 0.45 m（软件渲染下时间缩放） |
| 6 | `Space` 跳跃 | PASS | 落地后按住 Space，脚底 y 1.50 → 2.56，跳高约 1.06 m，落回 1.50 |
| 7 | `Q` 装填脉冲波 | PASS | 进入瞄准态，`valid=true`，瞄准距离 27.6 m，箭头可见 |
| 8 | 左键释放技能 | PASS | 冷却 4.35 s，能量 100 → 78.6，特效实例生成 |
| 9 | 能量不足拒绝施放 | PASS | 冷却未启动，能量未扣至负值，出现“能量不足”提示 |
| 10 | 静电域瘫痪无人机 | PASS | 目标 `state=disabled`，`dronesDown` +1 |
| 11 | 离子刃瘫痪无人机 | PASS | 目标 `state=disabled`，`dronesDown` 再 +1 |
| 12 | CHAIN 连击 | PASS | 连续击落后 `combo=2`，HUD 显示 `×2` |
| 13 | 霓虹芯片拾取 | PASS | `collected=true`，芯片 0 → 1，分数 +120 |
| 14 | 长按 `H` 破解终端 | PASS | 进度 0 → 1，`hacked=1`，分数 +1200 |
| 15 | 无人机 AI 战斗 | PASS | 锁定后发射射弹，玩家护盾 100 → 87（采样窗口内） |
| 16 | 护盾归零死亡 | PASS | `dead=true`，`SIGNAL LOST` 显示，扣除 250 分 |
| 17 | 重生 | PASS | 护盾恢复 100，死亡界面隐藏，恢复控制 |
| 18 | `E` 上车与相机 | PASS | `driving=true`，相机上限 14 m，实际距角色约 12.6 m |
| 19 | `W` 驾车沿车头方向 | PASS | 首位停车点车头 +Z，dz = 0.47 m，速度约 8 km/h（软件渲染下） |
| 20 | `E` 下车与相机恢复 | PASS | 相机上限回到 7.2 m |
| 21 | 驾车死亡强制下车 | PASS | `driving=false`，死亡界面显示 |
| 22 | `Esc` 暂停 | PASS | `status=paused`，暂停面板显示 |
| 23 | 继续游戏 | PASS | 恢复 `playing`，面板隐藏 |
| 24 | 暂停取消已装填技能 | PASS | `armed=null`，同时进入暂停 |
| 25 | 重新开始 | PASS | 分数/终端/无人机/芯片/载具/玩家位置全部重置 |
| 26 | 退出标题 | PASS | `status=title`，标题显示、HUD 隐藏 |
| 27 | 从标题再次开始 | PASS | 干净开局，无上一局残留 |
| 28 | 全终端通关 Rank A | PASS | 6/6，胜利界面显示，Rank A |
| 29 | 自由探索 | PASS | 从胜利界面返回 `playing`，HUD 恢复 |
| 30 | Rank S 条件 | PASS | 用时 < 400 s 且芯片 ≥ 10 → S |
| 31 | Rank B 条件 | PASS | 超时且无芯片 → B |
| 32 | 窗口缩放 | PASS | 1024 × 768 下渲染器与相机同步 |
| 33 | 页面错误 | PASS | 全程无未捕获异常 |

## 单文件构建验证

- `npm run build`：Vite 7.3.8，126 个模块，构建成功。
- `dist/index.html`：50,747,349 字节（约 50.7 MB），gzip 29,340.54 kB；`dist/` 仅保留该文件。
- `file://` 直接打开：`__ready=true`，可进入标题页并开始游戏，7 辆车 / 12 架无人机 / 6 终端正常创建；GLB 主角加载为 `Scene`，5 个动画 clip 全部识别；`pedestrians` 加载 9 个 40k GLB + 9 个 8k LOD1 + 9 个 2k LOD2，32 个高位 skinned mesh + 32 个 LOD1 + 32 个 LOD2、1068 根高位骨骼，三层克隆各 32 份，无 `loadError`；`hero-block` 存在，`hero-prop-pack` 成功加载 `Bench / Hydrant / TrashCan / StreetLamp` 四类道具；页面错误与 `pageerror` 均为空。

## 本轮角色、道具与场景改造验证

1. **主角 GLB 接入**：1.8 m CC0 Cyborg 经 Blender 减面至约 42k 三角面，导出 5 个动画；游戏内实测 `modelName=Scene`、`modelChildren=1`、`scale≈1.0`、无页面错误，原控制器、跳跃、技能姿态与碰撞未受影响。
2. **起点写实街区**：新增 `HeroBlock.js`，出生点西侧四栋立面与街面道具随场景加载；PALMS / CAFE / ARCADE 招牌可读，店面灯、水洼、人行道伸缩缝与砖墙/灰泥材质在近景截图与 `file://` 构建中均正常。
3. **近景街具 GLB**：新增长椅、消防栓、垃圾桶、弯臂路灯四件 Blender 模型，导出为 `hero-props.glb`；同类零件在 Blender 中合并为单网格多材质，运行时按材质分组绘制，4 个根节点约 7.2k 三角面。`file://` 构建内四类道具均成功实例化，路灯带暖光 PointLight 与加性光晕；长椅/消防栓/垃圾桶加入静态碰撞盒。
4. **立面脏迹与湿地反光**：为四栋立面叠加程序化雨痕、墙根脏迹与转角 AO 脏迹；在人行道前增加粉/琥珀/青色霓虹湿地反光，增强霓虹夜街的层次。
5. **性能回落**：GLB 从 84k 面减到约 42k 面，阳光阴影从 2048 降到 1024，街区保留 3 盏立面暖光 + 路灯 1 盏局部暖光；花箱灌木和井盖等新增细节合并为少量 draw call。在 SwiftShader 下仍属慢速软件渲染，但完整 33 项测试在延长破解采样窗口后全部通过。

## 第二轮首屏与近景打磨

1. **出生点与相机**：出生点从主大道中线移到西侧路缘 `(-12.6, 2.2, -204)`，面向 +Z；步行相机 `minCamDistance 420 / maxCamDistance 720`（4.2–7.2 m），`camLookAtHeightRatio 0.56`，FOV 54°。首屏能同时看到主角、路缘、消防栓、花箱和样板街区店面灯。
2. **消除重复路灯**：`City.js` 在样板街区段（`z > -235 && z < -135`）跳过西侧 `x=-14.8` 的程序化大道灯，保留东侧；街区只使用自身 4.35 m 弯臂路灯，近景不再出现遮挡主角的巨大电杆。
3. **标题页清理**：标题状态隐藏主角模型与 `playerFill / playerRim`，开始任务/自由探索时恢复，退出标题再次隐藏；标题截图不再出现被 HUD 裁半截的角色和地面青色光斑。
4. **地面近景**：人行道混凝土 UV 改为 `(2,16)`；新增暗灰 `curbMat` 路缘，替换原来的亮色盒体；新增井盖与雨水篦，井盖用 `alphaTest` 圆盘与 `polygonOffset` 防 z-fight；路缘外侧补粉/琥珀/青/暖白四组 2.2 × 15 m 加性反光，并在空路面加入三块低亮度光池。
5. **立面深度**：二层以上窗口按独立随机序列加入窗式空调外机、格栅和支架；深色窗玻璃改为带冷色反射与微弱自发光，不再读成黑洞；CAFE 招牌补灯箱光晕与极细粉色霓虹边线。
6. **花箱灌木**：不再使用几十个 Icosahedron 球堆，改为 256 × 256 叶簇贴图 + 每盆 10 张交叉叶片 + 1 张顶片，并合并为一个 `hero-planter-foliage` 网格；内部加一个低模深绿核心保证远距离和侧视时轮廓不散，`alphaTest` 0.16、不投影。
7. **街具修正**：长椅翻转为面向道路，并单独降低 CastIron 金属度/提亮颜色，避免夜间只剩黑色线框；前景黄色护柱压暗，减少抢眼。

最终 `dist/index.html` 在 `file://` 下复测：`status=playing`、`heroChildren=92`、四类 GLB 街具全部加载、页面错误为空；完整回归 **33 通过 / 0 失败**。

## 第三轮：可破坏街景

1. **系统**：新增 `src/world/Destructibles.js`，12 件街边道具各自带 `group / hp / maxHp / colliderHandle / debrisColor / altColor`；`query()` 过滤已碎物体，`damage()` 扣 HP、生成受击碎片，`breakProp()` 隐藏本体、移除碰撞并触发 `onBreak`，`reset()` 恢复全部 12 件与碰撞盒。
2. **技能接线**：`AbilitySystem` 新增 `onPropHit`；脉冲波按路径（`width/2 + 1.0`）命中，离子刃按直线（`width/2 + 0.8`）命中，静电域按 `radius + 0.3` 半径命中。`Game.handleAbilityEvent` 新增 `queryDestructibles`，`Game.handlePropBreak` 负责 +分数、`audio.smash()`、HUD toast 与轻微震屏。
3. **数值**：脉冲波 -1 HP，离子刃 -2 HP，静电域 -99 HP；木箱/灯牌/油桶/轮胎/广告牌 2 HP，木托盘 3 HP，垃圾袋/纸箱/路锥 1 HP；分值 +30～+75。建筑、终端、载具不进入可破坏列表。
4. **视觉**：碎裂时生成 16 个受重力影响的方块碎片（霓虹色 + 深色本体两套材质）、加性光晕、地面冲击环和 HUD 提示；碎片生命周期约 1.1 s，破碎后碰撞句柄置空。
5. **专项验证**：12 件道具初始全部注册碰撞（12/12）；两发脉冲将 2 HP 木箱从 2→1→0，碎裂后 `visible=false`、`colliderHandle=null`、+60 分、`propsBroken=1`；一次静电域从中心连锁打碎 3 件（木箱 + 垃圾袋 + 木托盘），分数 +165、`propsBroken=4`；一发离子刃打碎 2 HP 废油桶，+60 分、`propsBroken=5`；`beginRun()` 重开后 `broken=0 / hidden=0 / handles=12 / debris=0 / score=0 / propsBroken=0`，状态回到 `playing`。
6. **回归**：上述改动后完整 33 项仍全部通过；单文件构建与 `file://` 快照无页面错误。SwiftShader 下脉冲特效的“游戏时间”推进很慢，专项测试用 16 次 `AbilitySystem.update(0.05)` 手动步进到命中帧；真实 60 FPS 下自然播放约 0.4 s。

## 第四轮：视角修复、NEON-9 与第二批街景道具

1. **根因**：`Game.initialize()` 在 `player.init()` 之后调用了 `this.controls.dispose()`。该 `MapControls` 实例被传给 `PlayerSystem`，同时是 `three-player-controller` 的相机 rig 与 pointer-lock 目标；`dispose()` 移除了它的相机事件，导致指针锁定后 `mousemove` 无法再转成相机旋转。
2. **修复**：删除 `controls.dispose()`；在 `PlayerSystem.init()` 末尾把 `controller.controls.enabled=false`，保留相机 rig 但关闭 MapControls 自己的指针处理；`Game.bindInput()` 增加 capture 阶段 `pointerdown`：pointer-locked 时先走 `onMouseDown`，再 `preventDefault()` + `stopImmediatePropagation()`，既补上锁定态可能丢失的 mousedown 射击路径，也阻止 MapControls 的 `setPointerCapture` 抛 `InvalidStateError`。
3. **视角验证**：`file://` 构建中点击画布后 `document.pointerLockElement.id === 'viewport'`；`page.mouse.move(900,380)` 后，以相机位置与 `controls.target` 反算方位角，由 `3.141592653589793` 变为 `2.7312926535897986`（Δ≈-0.4103 rad）；`controls.enableRotate=true`；指针锁定下点击不再出现 `setPointerCapture` 或 `InvalidStateError`。
4. **NEON-9**：新增 `src/game/WeaponSystem.js`，程序化枪身挂在胶囊右手外侧，随角色朝向；相机中心 85 m hitscan，18 发、0.26 s 射速、1.15 s 换弹；射击生成曳光、枪口闪光、命中光晕、后坐力与枪声。`Game.onMouseDown` 未装填技能时调用 `weapon.fire()`；`KeyX` 换弹；HUD 新增 `NEON-9 / 弹量 / READY-RELOAD-EMPTY`。
5. **武器验证**：开局 18/18；连续两发将出生点 2 HP 木箱打至 0，`broken=true`、`colliderHandle=null`、+60 分、弹量 16；对巡逻无人机一发命中使 HP 2→1（`lastShotHit.type='drone'`）；`X` 后在测试中手动步进 `weapon.update(1.2)`，弹量回到 18、HUD 回到 `READY`；指针锁定后真实左键路径使弹量 18→17；`beginRun()` 后弹量 18、20 件道具全部恢复、20 个碰撞盒重新挂载。
6. **第二批街景道具**：`Destructibles.js` 从 12 件扩到 20 件，新增工业垃圾箱 ×2、霓虹贩卖机 ×2、报刊箱、施工路障、堆叠货箱、金属垃圾桶；新增 `addDumpster / addVending / addNewsBox / addBarricade / addCrateStack / addTrashBin`，全部沿用同一 HP、碎片、碰撞与 `reset()` 管线。可破坏分值扩展到 +30～+100。
7. **回归**：最终单文件构建复跑完整 33 项 **33/0**；武器/道具专项 **16/0**；页面 `pageerror` 与控制台 error 均为空。SwiftShader 下 rAF 约 1–3 FPS，换弹计时需在测试中手动步进，真实 60 FPS 下按 1.15 s 自然完成。

## 第五轮：第一人称行走相机稳定

1. **现象**：第一人称下按住 `W` 前进，相机世界坐标出现明显的周期性上下与左右晃动，读数约 y ±0.02 m、x ±0.07 m；这是相机挂在 `Head` 骨骼后继承了 `run/idle` 动画的头部步态。
2. **修复**：`PlayerSystem.init()` 在控制器初始化后创建 `fp-camera-anchor`（位于 `playerCapsule` 局部 `(0, -0.05, 0.22)`），将 `controller.playerModelHead` 指向该锚点，并把 `firstPersonCameraOffset` 设为 `[0,0,0]`。第一人称相机因此只继承胶囊的位置与 yaw，不再跟随 Head 动画；相机局部坐标恒为 `(0,0,0)`。
3. **专项验证**：`V` 后 `isFirstPerson=true`、相机父节点 `fp-camera-anchor`；按住 `W` 连续采样 22 帧，相机世界 y 振幅 **0**、x 振幅 **0**（修复前 y 约 0.042、x 约 0.079），前进 dz≈2.41 m；鼠标左右移动仍通过胶囊 yaw 旋转（-0.2453 → -0.4103 rad）；再按 `V` 回第三人称，相机重新挂回 `Scene`，距离玩家约 7.06 m，追尾视角正常。
4. **回归**：第一人称专项 **10/0**；全套 **33/0**；武器/道具 **16/0**；页面无 error。第一人称截图见 `docs/screenshots/19-first-person.png`。

## 第六轮：高对比准星

1. **现象**：原准星为 4 px、55% 白点配 8 px、35% 白色括号，1 px 细线；在粉紫路面、青色霓虹和暖色路灯前对比度过低，瞄准时几乎融进背景。
2. **改造**：默认态改为酸柠绿 `--reticle: #d9ff3f`，中心 6 px 近白亮芯 + 16 px 对比环 + 四角 2 px 括号；整个准星加近黑 `drop-shadow` 描边和同色辉光，保证亮/暗背景下都有分离度。
3. **状态**：保留原有反馈语义——装填技能后 `.aiming` 切为青色 `#2ce7ff`，对比环 16 → 20 px；无效目标 `.invalid` 切为红色 `#ff3f5e`；去掉 0.2 s 过渡，颜色/环径即时切换，避免射击反馈延迟。
4. **专项验证**：1280 × 720 下准星容器中心精确为 `(640,360)`；默认亮芯 6×6 px、括号 `rgb(217,255,63)` / 2 px、环 16 px 且带辉光；`Q` 后括号 `rgb(44,231,255)`、环 20 px；手动置 `.invalid` 后括号与环均为 `rgb(255,63,94)`；全程无页面错误。结果 **10/0**，截图见 `docs/screenshots/20-crosshair.png`、`21-crosshair-aim.png`。
5. **回归**：完整 33/0、武器/道具 16/0、第一人称 10/0 均保持通过；本轮阶段构建 8,525,708 字节。

## 第七轮：街边男女行人（程序化低模，已被第八轮真实骨骼资产取代）

1. **人群**：新增 `src/world/Pedestrians.js`，沿主大道两侧人行道布置 **32 名**行人，男女各 **16 名**；其中 22 名沿四个街段行走，10 名驻足（出生点路缘新增一对交谈中的男女，保证首屏就能看到人）。所有行人 x 坐标保持在 -20.7～17.6，不进入车道或建筑。
2. **男女轮廓**：男性为短发布肩夹克、长裤、短靴；女性为波波头、收腰外套、单肩包、短靴，并带霓虹腰线。头部、眼睛、肤色、发色、衣服、裤子、鞋、包均为程序化低模，按实例颜色区分；眼睛和腰线使用不受光材质，夜里仍可读。
3. **动画**：每个行人有一个隐藏的轻量层级（髋/肩 pivot）。行走时髋关节前后摆腿、肩关节反相摆臂、身体轻微起伏并随路径反向；驻足者呼吸摆动、交谈者抬手；部分驻足者会缓慢转头看向玩家。`reset()` 在重开/自由探索时把所有人送回起始桩位。
4. **渲染成本**：所有零件合并为 12 个 `InstancedMesh`（男性/女性躯干、头、男女头发、腿、手臂、鞋、眼睛、腰线、包、假阴影），每帧只更新实例矩阵；行人 castShadow=false，脚下使用实例化渐变假阴影。实测额外 draw call 从 793 → 805，仅 +12；32 人的矩阵更新对帧率影响可忽略。
5. **专项验证**：32/16/16 计数、12 个实例网格、22 行走/10 驻足、男女躯干/头发分离、全员在人行道范围内、行走者 z 推进、摆腿角度变化、驻足者不动、`reset()` 全部复位、draw call +12、无页面错误，共 **12/0**。截图见 `docs/screenshots/22-street-crowd.png`、`23-pedestrian-closeup.png`。
6. **回归**：完整 33/0、武器/道具 16/0、第一人称 10/0、准星 10/0 全部保持通过；最终单文件 8,538,332 字节。

## 第八轮：真实骨骼街边人群

1. **问题**：第七轮的程序化低模在近景仍像由圆柱和球体拼成的人偶，用户明确反馈“生成的人物不逼真”。仅继续加眼睛、手指、膝肘和发型无法跨过写实门槛，因此改为真实蒙皮资产。
2. **资产**：从 Grab3D 下载 8 个 CC0 rigged GLB：Casual Man、Casual Woman、Businessman、Hoodie Teen、Construction Worker、Elderly Woman、Female Athlete、Nurse；每个原始模型 12–14 MB、20–30 万三角面，均带 `walk` 与 `run` 动画。
3. **Blender 处理管线**：源网格在 UV/法线接缝处高度分裂，直接 decimate 会在衣服层间产生微孔；`gltfpack` 简化也会生成黑碎片。最终流程改为：导入 → 删除无权重辅助 Icosphere → `remove_doubles(threshold=0.0002)` 焊接接缝 → decimate 到 40k 三角面 → 基础色贴图 1K、法线/金属粗糙度 512 → 删除 `run`、保留 `walk` → 导出单材质 GLB。8 个成品各约 1.8–2.1 MB，全部为单材质、单 `walk` clip，最终场景计数 1068 根骨骼。
4. **运行时**：`Pedestrians.js` 改为异步 `init()`；`Game.js` 在 0.44 进度显示“载入街坊模型与行走姿态…”，0.52 显示“布置街角人群…”，载入失败只 `console.warn`，不阻断游戏。用 `SkeletonUtils.clone` 克隆 32 份（16 男 / 16 女），22 名沿主大道四个街段往返行走、10 名驻足。
5. **行走与驻足**：每个行走者一个独立 `AnimationMixer`，速度与 clip 时间同步；到人行道端点后等待 0.35–0.75 s 再反向。驻足姿态不是随便暂停：`findIdleTime()` 在 `walk` clip 上采样 40 帧，按“脚抬高 + 双脚间距 + 两脚高度差”打分，选双支撑、双脚落地的一帧（出生点 couple 的 idleTime 约 0.073 s）；冻结后再临时 `paused=false` 求值一次骨骼，用 `LeftToeBase / RightToeBase / Foot` 做二次落地修正，最后恢复暂停。实测站立者脚趾 y 约 0.013–0.041 m；`curious` 行人会用 Head 骨骼小角度看玩家，root 有 ±0.004 m 呼吸起伏。
6. **白点修复**：1K 图集里夹克、白 T 恤、牛仔裤在 UV 上相邻，远处 mipmap 混合会把白衬衫采样到夹克上。模型载入时为 `map / normalMap / roughnessMap / metalnessMap / aoMap` 关闭 `generateMipmaps`，改用 `LinearFilter` 与 anisotropy 8；白点大幅减少，衣料纹理也更清晰。测试同时断言 32 个 skinned mesh 的所有贴图均无 mipmap。
7. **落地与阴影**：居民模型 root y 约 0.016–0.020 m；脚下用 `InstancedMesh` 渐变假阴影，半径 0.44 m、opacity 0.46，统一放在 y=0.025。实测人群 draw call 793 → 826，仅 +33；无碰撞体，不参与战斗。
8. **专项验证**：32 名 / 16 男 / 16 女、8 个 GLB、32 skinned mesh、1068 根骨骼、8 套服装、22 行走 / 10 驻足、全员在人行道 x=-20.6～17.6、站立者鞋底 0.013–0.041 m、全部贴图无 mip、行走者 z 推进、驻足者固定、`reset()` 复位、draw +33、无页面错误，共 **15/0**。截图见 `docs/screenshots/22-street-crowd.png`、`23-pedestrian-closeup.png`。
9. **回归与构建**：完整 33/0、武器/道具 16/0、第一人称 10/0、准星 10/0；`dist/index.html` 29,699,983 字节（gzip 15,745.88 kB，107 个模块），`file://` 下 `__ready=true`、`status=playing`、人群 `loaded=true`、无 `loadError`。
10. **仍存在的限制**：Grab3D 资产属于风格化写实，不是照片级扫描真人；近景皮肤、毛发和布料仍带插画感。40k 焊接后衣料轮廓完整，但在极近景个别夹克接缝仍可能看到细小针点，这是几何接缝而非 UV 串色。32 名行人不参与战斗、没有碰撞。

## 第九轮：真实 GPU 基准 + 行人 LOD / 剔除

1. **真实 GPU 基线**：用 Playwright 打开本机 Chromium（headful、`--use-angle=d3d11`，非 SwiftShader），NVIDIA RTX 3070 / Direct3D11 / 1280 × 720 锁定帧率采样 6.0007 s、339 帧，**56.49 FPS / 平均 17.77 ms / p95 18.3 ms**；场景 64 programs、593 geometries、136 textures、32 名行人均 loaded。该基线保存为 `C:\Users\aling\AppData\Local\Temp\gc-test\baseline-no-lod.html`，用于同条件对比。
2. **LOD1 资产**：新增 `scripts/build_pedestrian_lods.py`，从最终 40k GLB 导入 Blender，删除无权重辅助网格、保留 armature/skin/`walk` clip，用 `DECIMATE COLLAPSE` 减到 8,000 三角面，导出 `export_image_format='NONE'` 的无贴图 LOD1；8 个文件 0.51–0.57 MB，合计约 4.3 MB。LOD1 保留 `POSITION / NORMAL / TEXCOORD_0 / JOINTS_0 / WEIGHTS_0`，骨骼名称/顺序与高位模型一致；UV 保留，运行时复用高位 1K/512 材质，避免再打包一份贴图。
3. **运行时**：`Pedestrians.js` 为每人同时克隆高位和 LOD1，两个 `AnimationMixer` 共享同一 `walk` clip；22 m 内 `modelObject.visible=true / lodObject.visible=false`，22–68 m 反转，68 m 外 `root.visible=false`；切档与剔除各带 3 m / 6 m 滞回，避免站在边界时逐帧高/低模抖动；`shareCharacterMaterial()` 把高位材质挂到 LOD1 并释放 LOD1 默认材质；`configureCharacterScene()` 给每个 SkinnedMesh 设置 `frustumCulled=true`、填充 boundingSphere，并关闭 mipmap。
4. **防跳帧**：切换档位时只更新当前可见的 mixer，同时把隐藏一方的 action time 同步到当前时间；从高模切到 LOD1 或反向时，同一骨骼、同一 clip、同一时间点，截图中未见姿态跳变。被剔除者连 mixer 一起停算，重新进入 68 m 后从同步时间继续。
5. **专项验证**：32 名 / 16 男 / 16 女、8 个高模 + 8 个 LOD1、32 个高/低克隆、8 个同名 `walk` clip、LOD1 7999–8000 tris；出生点 6–7 高 / 12–13 低 / 13 剔除；近距探针 8 m → 高模、30 m → LOD1、80 m → root 隐藏；draw call 793 → 816（+23，较预 LOD 的 +33 少 10）；行走/驻足/复位/无 mip/无页面错误全部通过。结果 **22/0**。
6. **真实 GPU 复测**：LOD 版 1280×720 锁定帧率多次采样 **56.2–56.9 FPS / 17.6–17.8 ms，p95 18.1–18.2 ms**；1920×1080 解锁 rAF **117–119 FPS / 8.4–8.6 ms**，2560×1440 约 **120 FPS**。pre-LOD 基线同条件 720p 56.5 FPS、1080p 解锁 117.0 FPS。可见行人三角形从约 1.28M 降到约 344k（6×40k + 13×8k），13 人整人剔除；由于该场景在高帧率下受 CPU/后处理限制，wall-clock 基本持平，但几何、贴图与弱 GPU 余量明显下降。
7. **回归**：完整 33/0；武器/道具 16/0；第一人称 10/0；准星 10/0；人群 22/0；`npm run build` 成功，单文件 35,623,768 字节（gzip 19,222.66 kB，115 modules）。
8. **第九轮当时限制**：22 m 阈值是当时实测折中，LOD1 在 22–30 m 近看仍能看出低模轮廓；用户若希望更晚切档，可把 `LOD_HIGH_DISTANCE` 调到 28–32 m，代价是更多 40k 网格。68 m 外整人消失，在远景街面属于可接受但并非无缝；第九轮曾建议改为 90–110 m 剔除并保留 8k，本轮已用 LOD2 + 110 m 参数落实。LOD 不解决面部/表情、避让碰撞、步态变体、8 套衣服重复等资产层问题。

## 第十轮：三层 LOD、LOD2 与更远可见距离

1. **问题**：第九轮采用 22 m 高模 / 22–68 m LOD1 / 68 m 外整人剔除。远处 8k 仍占可见三角形，且 68 m 硬消失明显；在 80 m 左右看街面时会突然少人。
2. **LOD2 资产**：`scripts/build_pedestrian_lods.py` 在原有 LOD1 流程上追加第二次 `DECIMATE COLLAPSE`，从 40k 成品再减到 **2,000 三角面**，导出 8 个无贴图 `*-lod2.glb`；保留 UV、骨骼、权重和 `walk` clip，运行时复用高位 1K base + 512 normal/MR 材质。8 个文件 188,180–231,276 字节，合计 **1,608,816 字节（1.53 MB）**；每个 LOD1 仍为 7,999–8,000 三角面。
3. **运行时三层**：`LOD_HIGH_DISTANCE=22 / 3 m` 滞回、`LOD_MID_DISTANCE=68 / 4 m` 滞回、`PEDESTRIAN_CULL_DISTANCE=110 / 8 m` 滞回。实际进入 LOD2 需要超过 72 m，退回 LOD1 需低于 64 m；进入剔除需超过 118 m，恢复需低于 102 m。LOD1 每 1/30 s、LOD2 每 1/20 s 更新 mixer，高模每帧；隐藏档只同步 `action.time`，换档或从剔除恢复时强制求值一次。`Pedestrians.js` 为每人保留三套克隆与 mixer，但**只把当前档的模型 `add()` 到场景 root**，另外两档保持 detached；这避免了 96 个 skinned mesh 同时参与矩阵/骨骼遍历。
4. **性能定位**：最初三层全部挂在场景 root 时，720p 锁定采样掉到 **52.2–55.2 FPS**（p95 最高 35.4 ms），低于第九轮 56.2–56.9。改为“只挂当前档”后，同样 RTX 3070 / D3D11 / 1280×720 锁定帧率 warmed 采样 **58.4 / 57.5 FPS，平均 17.14–17.44 ms，p95 16.8 ms**；1920×1080 解锁 **117.7 FPS / 8.52 ms / p95 10.5 ms**。pre-LOD 基线同条件 56.5 FPS / 117.0 FPS。出生点可见 6 个 40k + 13 个 8k + 1 个 2k（约 346k 三角面），12 人剔除。
5. **专项验证**：更新 `pedestrian-test.mjs` 后 **25 通过 / 0 失败**。覆盖 32 名 / 16 男 / 16 女、8 个高模 + 8 个 LOD1 + 8 个 LOD2、32×3 个克隆与 32×3 个 mixer、8 个 `walk` clip 同名、LOD1 7,999–8,000 tris、LOD2 2,000 tris、三档计数合计 32、每人只有当前档挂在场景 root；探针 8 m → LOD0、30 m → LOD1、80 m → LOD2、120 m → 剔除；站立者鞋底 0.018–0.037 m；行走/驻足/复位/无 mip/无页面错误均通过；人群 draw call 793 → 816（+23）。
6. **视觉验收**：新增 `docs/screenshots/24-lod-comparison.png`，把 8 m 高模、40 m LOD1、80 m LOD2 归一化到约 300 px 身高做同屏对比；LOD2 轮廓、衣物分区和双脚仍完整，脚底贴地，只有放大检查时能看出 2k 面片和面部块状。`25-lod2-street-80m.png` 是实际 80 m、FOV 30° 的街面视图，人物约 35 px。117 m LOD2 仍可见、119 m 已剔除；硬切发生在约 118 m，正常 54° FOV 下只有几个像素，不再有旧版 68 m 的明显硬消失。
7. **完整回归**：同一构建上完整功能 **33/0**、武器/道具 **16/0**、第一人称 **10/0**、准星 **10/0**；`npm run build` 成功，`dist/index.html` **37,771,208 字节（gzip 20,464.41 kB，123 modules）**，8 个 LOD2 GLB 已内联，`dist/` 仅保留该文件。
8. **仍存在的限制**：LOD2 是 2k 面片，放大到 300 px 检查时轮廓明显块状，不能用于近景；它只在 72 m 外出现。LOD2→剔除仍是硬切，118 m 处正常视角只有几个像素，但用长焦观察会看到消失。行人的面部表情、眨眼、口型、手势、避让碰撞、步态变体与 8 套衣服重复仍未处理；LOD 只解决几何/骨骼成本，不改变资产层表现。

## 第十一轮：人物资产层优化（2K 图集 / 第九角色 / 生命层）

1. **问题**：第十轮后行人的几何、LOD 与可见距离已稳定，但近景仍有三处明显短板：高位图集被压到 1K base / 512 normal，夹克与牛仔裤近看偏糊；8 套衣服在 32 人里重复；驻足者只有冻结的 walk 帧和整体 root 摆动，缺少呼吸、转头与交谈感。现有 8 个高质量资产在 `C:\Users\aling\AppData\Local\Temp\gc-test\characters` 保留了原始 2K 图集，可直接回填而不必重新减面。 
2. **2K 图集回填**：新增 `scripts/upgrade_pedestrian_textures.py`。脚本读取原始 rigged GLB 的 base / normal / metal-roughness 图，按 2048 / 1024 / 512 用 LANCZOS 重采样并以 JPEG q90 重新编码，再重建 40k GLB 的 `bufferViews` 与 `buffers[0].byteLength`；网格、骨骼、权重、UV、`walk` clip 与材质索引不变，输出 `*-hi.glb`。9 个高位文件 **24,822,048 字节（23.7 MB）**，单个 2,289,236–3,036,892 字节；LOD1/LOD2 仍复用高位材质，避免同一图集重复打包。第九角色也沿用同一图集规格。
3. **第九套角色 Teen Boy**：新增 `scripts/build_teen_pedestrian.py`，从 Grab3D `teen-character-rigged.glb` 导入；删除无权重辅助网格、`remove_doubles(0.0002)` 焊接（移除 27,417 个重合顶点）、`DECIMATE COLLAPSE` 从 300,000 减到 **40,000 三角面**，删除 run、仅保留 walk，导出 2K 图集 `teen-boy-hi.glb` **3,036,892 字节**；再用 `build_pedestrian_lods.py` 追加 `teen-boy-lod1.glb` 580,728 字节、`teen-boy-lod2.glb` 200,732 字节。`MODEL_DEFS` 从 8 个扩到 9 个，32 人仍为 16 男 / 16 女，新增一套蓝色 T 恤 + 工装短裤 + 板鞋的年轻轮廓，降低 8 套衣服的重复感。
4. **生命层**：`MODEL_DEFS` 之外新增 `captureLifePose()` / `applyStanderLife()` / `applyWalkerLife()`。驻足者建场完成后，对高位、LOD1、LOD2 分别缓存 9 根骨骼的静止四元数（Spine / Spine01 / Spine02 / neck / Head / 左右上臂 / 左右前臂）；每帧先把骨骼恢复到缓存姿态，再叠加胸腔呼吸 0.009 rad、Spine02 重心侧移 0.011 rad、颈部 0.007 rad、头部缓慢环视（15 m 内看向玩家，否则约 0.045 rad 的慢扫视）与交谈前臂手势。行走者则在 mixer 求值后叠加头部 yaw 与 Spine02 反向微动，且只在 mixer 实际更新时施加，避免低帧率 LOD 上累积漂移。Grab3D 骨架没有 jaw / eye / finger 骨，因此不伪造眨眼、口型或手指动作。 
5. **专项验证**：更新 `pedestrian-test.mjs` 后 **28 通过 / 0 失败**。新增/更新断言：9 个真实 GLB、9 套服装、三档姿态缓存全部存在、3 名驻足者带手势、驻足者头部 yaw 从 0.0043 独立转到 0.0431；原有 32 名 / 16 男 / 16 女、22 行走 / 10 驻足、9 个高位 + 9 个 LOD1 + 9 个 LOD2、32×3 个克隆与 mixer、9 个同名 `walk` clip、LOD1 7,999–8,000 tris、LOD2 2,000 tris、8 m→LOD0 / 30 m→LOD1 / 80 m→LOD2 / 120 m→剔除、只挂当前档、三档计数合计 32、贴图无 mip、行走推进、驻足位置不变、`reset()` 复位、draw call 793→816（+23）全部通过；站立者三枚采样脚 y 为 -0.003–0.023 m，均在 8 cm 落地带内；页面无 JS 错误。
6. **真实 GPU 复测**：NVIDIA RTX 3070 / ANGLE D3D11 / 1280×720 锁定帧率 6.0 s 采样 **60.16 FPS / 平均 16.67 ms / p95 16.8 ms**；1920×1080 解锁 rAF **122.2 FPS / 8.20 ms / p95 9.9 ms**。第十轮同条件为 57.5–58.4 / 117.7 FPS；2K 图集与第九角色没有拖慢 wall-clock，1080p 解锁略高。当前出生点仍为 6 个 40k + 13 个 8k + 1 个 2k（约 346k 可见三角面），12 人剔除。 
7. **构建与视觉验收**：`npm run build` 成功，`dist/index.html` **50,747,349 字节（gzip 29,340.54 kB，126 modules）**，9 个高位、9 个 LOD1、9 个 LOD2 全部 base64 内联，`dist/` 仅保留该文件。更新 `docs/screenshots/22-street-crowd.png`、`23-pedestrian-closeup.png`，新增 `26-teen-boy.png`；2K 图集在近景的夹克织物、牛仔裤纹理和面部肤色上比 1K 更干净，第九角色的蓝色 T 恤/短裤轮廓与原有 8 套明显区分。 
8. **仍存在的限制**：单文件从 37.8 MB 增至 50.7 MB，首次 `file://` 解码内联 GLB 的时间相应变长；Grab3D 仍是风格化写实，不是照片级扫描，近景皮肤、毛发与布料仍带插画感；骨架无 jaw / eye，眨眼、口型与面部表情没有资产基础；9 套衣服在 32 人中仍有重复；行人不参与战斗、没有碰撞体；LOD2 仍在约 118 m 硬切，放大到 300 px 时轮廓块状。 

## 本轮修复

1. **跳跃高度失效（真实 bug）**：`jumpHeight: 120` 在 `scale=0.01` 下变成 1.2 单位/秒的初速度，而重力为 -26 单位/秒²，理论跳高仅约 2.8 cm，采样时几乎不可见。调整为 `820` 后，跳高约 1.1 m，落地正常。
2. **CHAIN 连击缺失**：新增 4.5 秒连击窗口，连续击落无人机奖励 +180 / +240 / +300 / +360，HUD 准星下方显示倍率与倒计时。
3. **护盾临界反馈不足**：护盾 < 35 时新增红色心跳边缘警示，死亡时自动隐藏。
4. **测试脚本误判修正**：能量不足断言改为 `< 5`（回能已开始）；终端破解循环延长至进度跑满；无人机战斗改为短引信 + 窗口内最低护盾采样；跳跃测试改为落地后按住 Space。

## 已知限制

- 自动化环境为 SwiftShader 软件渲染，帧率显著低于真实 GPU；游戏内 `dt` 上限 0.05 s，因此测试中的游戏时间慢于真实时间。真实桌面 GPU 下按 60 FPS 运行。
- 当前仅适配桌面键鼠与指针锁定，未实现移动端触控。
- 无头 Chromium 下 pointer lock 可正常进入 `viewport`，鼠标移动与左键射击路径均已实测；但 SwiftShader 帧率远低于真实 GPU，依赖游戏时间的换弹/技能计时需手动 `update` 步进。
- SwiftShader 首轮复测中，Q 瞄准项曾出现 1 次 `aimDistance=0` 的时序 flake（`armed` 已生效但瞄准未刷新）；下一次复测稳定为 27.6 m，最终完整结果为 33/0。
