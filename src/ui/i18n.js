const STORAGE_KEY = 'neon-vice-lang';
const SUPPORTED = ['en', 'zh'];

const dict = {
  en: {
    'doc.title': 'NEON VICE',
    'brand.sub': 'NEON VICE CITY · 1987',
    'mission.kicker': 'LIVE OBJECTIVE',
    'mission.line': 'Capture nodes',
    'mission.default': 'Head to the nearest access node',
    'rank.needChips': 'S needs {n} more chips · {time} left',
    'rank.ready': 'S · {time} left · chips {chips}/10 · deaths 0',
    'rank.timeOut': 'S timed out · A until 06:00',
    'rank.deaths': 'S failed · A until 06:00',
    'rank.abFailed': 'S/A failed · B',
    'chip.bonus': 'Next node -{s}s',
    'threat.lock': '{n} drones locking on',
    'threat.jam': 'Hack jammed',
    'threat.lockAndJam': '{n} drones locking on · hack jammed',
    'hint.foot': '<span class="key">SHIFT</span> sprint <span class="key">SPACE</span> jump <span class="key">C</span> crouch <span class="key">V</span> camera <span class="key">E</span> vehicle',
    'driver.hint': '<span class="key">E</span> exit · <span class="key">SPACE</span> brake · <span class="key">SHIFT</span> handbrake',
    'interaction.hack': 'Hold H to hack node',
    'interaction.enterVehicle': 'Enter vehicle',
    'interaction.enterVehicleSub': 'NEON RUNNER · press E',
    'emp.offline': '{n} offline',
    'controls.tip': 'Mouse look · Q / R / F abilities · LMB shoot / cast · X reload · RMB cancel · M mute · ESC pause',
    'title.cn': 'NEON VICE CITY',
    'title.tagline': 'The 1987 coastline never really sleeps.<br>Capture six access nodes and cut the patrol net.',
    'btn.start': 'Start Mission',
    'btn.start.sub': 'ENTER THE CITY',
    'btn.soundOn': 'Sound: On',
    'btn.soundOff': 'Sound: Off',
    'btn.lang': '中文',
    'btn.resume': 'Continue',
    'btn.resume.sub': 'RESUME',
    'btn.restart': 'Restart',
    'btn.quit': 'Back to Title',
    'btn.roam': 'Free Roam',
    'btn.roam.sub': 'FREE ROAM',
    'btn.again': 'Play Again',
    'best.none': 'No record yet · your first takeover',
    'best.record': 'Best · {rank} · {time} · chips {chips}/{total} · {hacked}/6 nodes',
    'ctrl.move': 'move / drive',
    'ctrl.sprint': 'sprint / handbrake',
    'ctrl.jump': 'jump / brake',
    'ctrl.crouch': 'crouch / stand',
    'ctrl.vehicle': 'enter / exit vehicle',
    'ctrl.ability': 'select ability',
    'ctrl.fire': 'shoot / cast',
    'ctrl.reload': 'reload',
    'ctrl.hack': 'hold to hack node',
    'ctrl.view': 'camera / pause',
    'ctrl.lmb': 'LMB',
    'footnote': 'Built with three-player-controller & LinearAbiltyCastingThreeJS · procedural city, characters & vehicles · no stock packs',
    'brief.title': 'Six nodes. One coastline.',
    'brief.body': 'Patrol drones still sweep the streets. Find the access terminal in each plaza and hold <b>H</b> to hack it. Drones will jam you — knock them offline with Pulse Wave, Static Field, and Ion Blade.',
    'brief.1': 'Capture <b>6</b> access nodes',
    'brief.2': 'Collect scattered neon chips',
    'brief.3': 'Clear all six nodes without going dark',
    'brief.tip': 'TIP · Press <b>E</b> to jack a roadside coupe — much faster than sprinting.',
    'pause.title': 'Paused',
    'pause.sub': 'The city is still waiting.',
    'pause.hacked': 'Captured',
    'pause.score': 'Score',
    'pause.time': 'Time',
    'pause.controls': 'WASD move · SHIFT sprint · SPACE jump · C crouch · E vehicle · Q / R / F abilities · LMB cast · H hack',
    'win.title': 'Six nodes.<br><span>Link cut.</span>',
    'win.sub': 'Patrol net offline. The coastline is yours.',
    'win.time': 'Time',
    'win.score': 'Score',
    'win.chips': 'Chips',
    'win.drones': 'Drones down',
    'win.sHead': 'S conditions · breakdown',
    'win.cond.time': 'Time',
    'win.cond.chips': 'Chips',
    'win.cond.deaths': 'Deaths',
    'win.met': 'Met',
    'win.miss': 'Miss',
    'load.boot': 'Lighting the coastline…',
    'load.city': 'Building a 600×600 m grid…',
    'load.roads': 'Laying roads & neon signs…',
    'load.models': 'Loading street models & walk cycles…',
    'load.crowd': 'Placing the sidewalk crowd…',
    'load.player': 'Linking the player controller…',
    'load.drones': 'Deploying patrol drones…',
    'load.chips': 'Scattering neon chips & street lights…',
    'load.vehicles': 'Booting vehicle physics…',
    'load.audio': 'Synthesizing the synthwave bed…',
    'load.ready': 'Ready',
    'death.sub': 'Coastline signal lost · resyncing…',
    'nodes.done': 'All nodes captured',
    'move.idle': 'Idle',
    'move.move': 'Moving',
    'move.sprint': 'Sprint',
    'move.crouch': 'Crouch',
    'move.air': 'Airborne',
    'move.drive': 'Driving',
    'move.down': 'Signal lost',
    'ability.pulse': 'Pulse Wave',
    'ability.field': 'Static Field',
    'ability.lance': 'Ion Blade',
    'ability.pulse.en': 'PULSE',
    'ability.field.en': 'FIELD',
    'ability.lance.en': 'ION BLADE',
    'district.docks': 'Docks',
    'district.finance': 'Finance',
    'district.harbor': 'South Harbor',
    'district.oldtown': 'Old Town',
    'district.neon': 'Neon Plaza',
    'district.club': 'Club District',
    'security.docks': 'Open · High pressure',
    'security.finance': 'Hardened · Cover',
    'security.harbor': 'Open · Long approach',
    'security.oldtown': 'Dense cover · Buffer',
    'security.neon': 'Fast orbit · High mobility',
    'security.club': 'Narrow street · Burst',
    'security.default': 'Standard · 2 drones',
    'prop.neon_crate': 'Neon crate',
    'prop.traffic_cone': 'Traffic cone',
    'prop.trash_bags': 'Trash bags',
    'prop.a_sign': 'A-frame sign',
    'prop.wood_pallet': 'Wood pallet',
    'prop.oil_barrel': 'Oil barrel',
    'prop.neon_billboard': 'Neon billboard',
    'prop.cardboard': 'Cardboard stack',
    'prop.tires': 'Tire stack',
    'prop.trash_bin': 'Metal bin',
    'prop.dumpster': 'Dumpster',
    'prop.news_box': 'News box',
    'prop.vending': 'Neon vending machine',
    'prop.barricade': 'Barricade',
    'prop.crate_stack': 'Crate stack',
    'prop.emp_box': 'EMP junction box',
    'toast.noCrouchDrive': 'Cannot crouch in a vehicle',
    'toast.noAbilityDrive': 'Cannot cast while driving',
    'toast.intro1': 'Coastline linked. Six access nodes await capture.',
    'toast.intro2': 'Q / R / F select ability · LMB shoots; with an ability armed, LMB casts',
    'toast.intro3': 'Hold H near a terminal to hack. Watch for patrol drones.',
    'toast.intro4': 'NEON-9 locked and loaded · smash street crates, bins & machines',
    'toast.freeRoam': 'Free roam on · the city is yours',
    'toast.vehicleIn': 'Vehicle linked · cruise the boulevard',
    'toast.vehicleOut': 'Left the vehicle',
    'toast.armed': 'Armed {name}',
    'toast.cooldown': '{name} cooling down',
    'toast.noEnergy': 'Not enough energy',
    'toast.blocked': 'Target blocked · change angle',
    'toast.badRange': 'Target out of range',
    'toast.shieldLow': 'Shield critical · find cover',
    'toast.overload': 'Signal overload · release H and retry',
    'toast.channelHit': 'Channel hit · integrity {n}',
    'toast.droneDown': 'Drone offline · {label}+{bonus}',
    'toast.emp': 'EMP pulse · {radius} m · {duration}s window · {targets}',
    'toast.empNone': 'no targets in range',
    'toast.empHit': '{n} offline',
    'toast.propBreak': '{name} smashed · +{points}',
    'toast.chip': 'Neon chip +120 · {chips}/{total} · next node -{bonus}s',
    'toast.nodeDone': '{name} captured · {dormant} drones dormant · +1200',
    'toast.dead': 'Signal lost · −250 score',
    'toast.respawn': 'Link restored · back on the coastline',
    'obj.default': 'Head to the nearest access node',
    'obj.won': 'Link cut · all six nodes are yours',
    'obj.dead': 'Signal lost · waiting to reconnect',
    'obj.driveTo': 'Drive to {name} · {dist}m',
    'obj.returnCoast': 'Return to the coastline · awaiting results',
    'obj.clearDrones': 'Clear {n} drones · then hack',
    'obj.hacking': 'Hacking {name} · {pct}%',
    'obj.hold': 'Hold position · resume in {s}s',
    'obj.releaseH': 'Release H · wait for channel recovery',
    'obj.overloadWait': 'Channel overload · waiting',
    'obj.continueHack': 'Keep hacking {name} · {pct}%',
    'obj.holdH': 'Hold H · hack {name}',
    'obj.goTo': 'Go to {name} · {dist}m',
    'obj.settling': 'Grid powering down · awaiting results',
    'ix.holdHack': 'Hold H to hack access node',
    'ix.jam': 'Signal jam · clear {n} drones',
    'ix.jamSub': '{name} · safe radius {r}m',
    'ix.channel': 'Hacking access node… {pct}%',
    'ix.channelSub': '{name} · keep holding H',
    'ix.hit': 'Channel hit · integrity {n}',
    'ix.hitSub': 'Locked for {s}s',
    'ix.overloadRelease': 'Signal overload · release H and retry',
    'ix.overloadWait': 'Signal overload · recovers in {s}s',
    'ix.overloadSub': '{name} · integrity 0',
    'ix.continue': 'Hold H to continue hacking',
    'ix.continueSub': '{name} · held at {pct}%',
    'ix.termSub': '{name} · {tag}',
    'boot.failTitle': 'BOOT FAILED',
    'boot.failBody': 'The browser could not start the WebGL scene. Enable GPU acceleration and open with the latest Chrome / Edge.',
  },
  zh: {
    'doc.title': 'NEON VICE · 霓虹罪恶城',
    'brand.sub': '霓虹罪恶城 · 1987',
    'mission.kicker': '当前任务目标 / LIVE OBJECTIVE',
    'mission.line': '接管接入节点',
    'mission.default': '前往最近的接入节点',
    'rank.needChips': 'S 还差 {n} 枚芯片 · 剩余 {time}',
    'rank.ready': 'S 剩余 {time} · 芯片 {chips}/10 · 死亡 0',
    'rank.timeOut': 'S 已超时 · A 06:00',
    'rank.deaths': 'S 已失效 · A 06:00',
    'rank.abFailed': 'S/A 已失效 · B',
    'chip.bonus': '下一节点 -{s}s',
    'threat.lock': '{n} 架无人机锁定',
    'threat.jam': '破解被干扰',
    'threat.lockAndJam': '{n} 架无人机锁定 · 破解被干扰',
    'hint.foot': '<span class="key">SHIFT</span> 冲刺 <span class="key">SPACE</span> 跳跃 <span class="key">C</span> 蹲伏 <span class="key">V</span> 切换视角 <span class="key">E</span> 载具',
    'driver.hint': '<span class="key">E</span> 下车 · <span class="key">SPACE</span> 刹车 · <span class="key">SHIFT</span> 手刹',
    'interaction.hack': '长按破解终端',
    'interaction.enterVehicle': '进入载具',
    'interaction.enterVehicleSub': 'NEON RUNNER · 按 E 上车',
    'emp.offline': '{n} 架离线',
    'controls.tip': '鼠标移动视角 · Q / R / F 技能 · 左键射击 / 释放 · X 换弹 · 右键取消 · M 静音 · ESC 暂停',
    'title.cn': '霓 虹 罪 恶 城',
    'title.tagline': '1987 年的海岸线从未真正入睡。<br>接管六座接入节点，切断巡逻链路。',
    'btn.start': '开始任务',
    'btn.start.sub': 'ENTER THE CITY',
    'btn.soundOn': '声音：开',
    'btn.soundOff': '声音：关',
    'btn.lang': 'EN',
    'btn.resume': '继续',
    'btn.resume.sub': 'RESUME',
    'btn.restart': '重新开始',
    'btn.quit': '返回标题',
    'btn.roam': '自由探索',
    'btn.roam.sub': 'FREE ROAM',
    'btn.again': '再来一次',
    'best.none': '尚无记录 · 你的第一次接管',
    'best.record': '最佳记录 · {rank} · {time} · 芯片 {chips}/{total} · {hacked}/6 节点',
    'ctrl.move': '移动 / 驾驶',
    'ctrl.sprint': '冲刺 / 手刹',
    'ctrl.jump': '跳跃 / 刹车',
    'ctrl.crouch': '蹲伏 / 起身',
    'ctrl.vehicle': '上车 / 下车',
    'ctrl.ability': '选择技能',
    'ctrl.fire': '射击 / 释放技能',
    'ctrl.reload': '换弹',
    'ctrl.hack': '长按破解终端',
    'ctrl.view': '视角 / 暂停',
    'ctrl.lmb': '左键',
    'footnote': '基于开源项目 three-player-controller 与 LinearAbiltyCastingThreeJS 构建 · 城市、角色与载具全部程序化生成 · 无外部素材',
    'brief.title': '六座节点，一条海岸线。',
    'brief.body': '巡逻无人机仍在扫描街道。找到每座广场中央的接入终端，长按 <b>H</b> 破解它。无人机会阻止你——用脉冲波、静电域和离子切割让它们离线。',
    'brief.1': '接管 <b>6</b> 座接入节点',
    'brief.2': '收集散落的霓虹芯片',
    'brief.3': '活着走完六座节点，让巡逻网络离线',
    'brief.tip': 'TIP · 按 <b>E</b> 可以劫走路边的跑车，速度比跑步快得多。',
    'pause.title': '暂停',
    'pause.sub': '城市还在等你。',
    'pause.hacked': '已接管',
    'pause.score': '得分',
    'pause.time': '用时',
    'pause.controls': 'W A S D 移动 · SHIFT 冲刺 · SPACE 跳跃 · C 蹲伏 · E 载具 · Q / R / F 技能 · 左键释放 · H 破解',
    'win.title': '六座节点，<br><span>链路切断。</span>',
    'win.sub': '巡逻网络已离线。海岸线归你了。',
    'win.time': '总用时',
    'win.score': '得分',
    'win.chips': '芯片',
    'win.drones': '无人机瘫痪',
    'win.sHead': 'S 条件 · 逐项结算',
    'win.cond.time': '时间',
    'win.cond.chips': '芯片',
    'win.cond.deaths': '死亡',
    'win.met': '已达成',
    'win.miss': '未达成',
    'load.boot': '正在点亮海岸线…',
    'load.city': '生成 600×600 米街区…',
    'load.roads': '铺装道路与霓虹招牌…',
    'load.models': '载入街坊模型与行走姿态…',
    'load.crowd': '布置街角人群…',
    'load.player': '接入角色控制器…',
    'load.drones': '部署巡逻无人机…',
    'load.chips': '布置霓虹芯片与街灯…',
    'load.vehicles': '启动载具物理…',
    'load.audio': '合成 Synthwave 音轨…',
    'load.ready': '准备就绪',
    'death.sub': '沿岸信号中断 · 正在重新同步…',
    'nodes.done': '所有节点已接管',
    'move.idle': '待机',
    'move.move': '移动',
    'move.sprint': '冲刺',
    'move.crouch': '蹲伏',
    'move.air': '腾空',
    'move.drive': '驾驶',
    'move.down': '信号中断',
    'ability.pulse': '脉冲波',
    'ability.field': '静电域',
    'ability.lance': '离子切割',
    'ability.pulse.en': 'PULSE',
    'ability.field.en': 'FIELD',
    'ability.lance.en': 'ION BLADE',
    'district.docks': '码头区',
    'district.finance': '金融区',
    'district.harbor': '南港',
    'district.oldtown': '旧城区',
    'district.neon': '霓虹广场',
    'district.club': '俱乐部区',
    'security.docks': '开阔 · 高压力',
    'security.finance': '加固 · 掩体',
    'security.harbor': '空旷 · 长接近',
    'security.oldtown': '密集掩体 · 缓冲',
    'security.neon': '快速盘旋 · 高机动',
    'security.club': '窄街 · 爆发',
    'security.default': '标准 · 2 架',
    'prop.neon_crate': '霓虹木箱',
    'prop.traffic_cone': '路锥',
    'prop.trash_bags': '垃圾袋堆',
    'prop.a_sign': 'A 字灯牌',
    'prop.wood_pallet': '木托盘',
    'prop.oil_barrel': '废油桶',
    'prop.neon_billboard': '霓虹广告牌',
    'prop.cardboard': '纸箱堆',
    'prop.tires': '旧轮胎',
    'prop.trash_bin': '金属垃圾桶',
    'prop.dumpster': '工业垃圾箱',
    'prop.news_box': '报刊箱',
    'prop.vending': '霓虹贩卖机',
    'prop.barricade': '施工路障',
    'prop.crate_stack': '堆叠货箱',
    'prop.emp_box': 'EMP 电箱',
    'toast.noCrouchDrive': '载具中无法蹲伏',
    'toast.noAbilityDrive': '载具中无法施放技能',
    'toast.intro1': '海岸线已接入。六座接入节点等待接管。',
    'toast.intro2': 'Q / R / F 选择技能 · 左键射击，选中技能后左键释放',
    'toast.intro3': '靠近终端后长按 H 破解，小心巡逻无人机。',
    'toast.intro4': 'NEON-9 已上膛 · 街边木箱、垃圾桶、贩卖机都能打碎',
    'toast.freeRoam': '自由探索已开启 · 城市归你',
    'toast.vehicleIn': '载具已接入 · 沿主大道兜风',
    'toast.vehicleOut': '已离开载具',
    'toast.armed': '已装填 {name}',
    'toast.cooldown': '{name} 冷却中',
    'toast.noEnergy': '能量不足',
    'toast.blocked': '目标被遮挡 · 换个角度',
    'toast.badRange': '目标距离不合法',
    'toast.shieldLow': '护盾临界 · 寻找掩体',
    'toast.overload': '信号过载 · 松开 H 重试',
    'toast.channelHit': '信道受击 · 完整度 {n}',
    'toast.droneDown': '无人机离线 · {label}+{bonus}',
    'toast.emp': 'EMP 放电 · {radius} 米 · {duration} 秒窗口 · {targets}',
    'toast.empNone': '范围内无目标',
    'toast.empHit': '{n} 架离线',
    'toast.propBreak': '{name} 碎裂 · +{points}',
    'toast.chip': '霓虹芯片 +120 · {chips}/{total} · 下一节点 -{bonus}s',
    'toast.nodeDone': '{name} 已接管 · {dormant} 架无人机休眠 · +1200',
    'toast.dead': '信号中断 · 扣除 250 分',
    'toast.respawn': '连接已恢复 · 回到海岸线',
    'obj.default': '前往最近的接入节点',
    'obj.won': '链路已切断 · 六座节点归你',
    'obj.dead': '信号中断 · 等待重连',
    'obj.driveTo': '驾驶至{name} · {dist}m',
    'obj.returnCoast': '返回海岸线 · 等待结算',
    'obj.clearDrones': '清除 {n} 架无人机 · 再破解',
    'obj.hacking': '破解{name} · {pct}%',
    'obj.hold': '保持位置 · {s}s 后继续',
    'obj.releaseH': '松开 H · 等待信道恢复',
    'obj.overloadWait': '信道过载 · 等待恢复',
    'obj.continueHack': '继续破解{name} · {pct}%',
    'obj.holdH': '长按 H · 破解{name}',
    'obj.goTo': '前往{name} · {dist}m',
    'obj.settling': '链路断电中 · 等待结算',
    'ix.holdHack': '长按 H 破解接入节点',
    'ix.jam': '信号干扰 · 清除 {n} 架无人机',
    'ix.jamSub': '{name} · 安全半径 {r}m',
    'ix.channel': '正在破解接入节点… {pct}%',
    'ix.channelSub': '{name} · 保持按住 H',
    'ix.hit': '信道受击 · 完整度 {n}',
    'ix.hitSub': '锁 {s} 秒后可继续',
    'ix.overloadRelease': '信号过载 · 松开 H 重试',
    'ix.overloadWait': '信号过载 · {s} 秒后恢复',
    'ix.overloadSub': '{name} · 完整度 0',
    'ix.continue': '长按 H 继续破解接入节点',
    'ix.continueSub': '{name} · 已保持 {pct}%',
    'ix.termSub': '{name} · {tag}',
    'boot.failTitle': '启动失败',
    'boot.failBody': '浏览器没能启动 WebGL 场景。请确认显卡加速已开启，并使用最新版 Chrome / Edge 打开。',
  },
};

let lang = 'en';
const listeners = new Set();

function detectLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (SUPPORTED.includes(saved)) return saved;
  } catch { /* ignore */ }
  // English is the default for Poki / international players.
  // Players can switch to 中文 from the title or pause screen.
  return 'en';
}

export function initI18n(force) {
  lang = SUPPORTED.includes(force) ? force : detectLang();
  applyDocumentTitle();
  return lang;
}

export function getLang() {
  return lang;
}

export function setLang(next) {
  if (!SUPPORTED.includes(next) || next === lang) return lang;
  lang = next;
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  listeners.forEach((fn) => {
    try { fn(lang); } catch { /* ignore */ }
  });
  return lang;
}

export function toggleLang() {
  return setLang(lang === 'en' ? 'zh' : 'en');
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key, params = {}) {
  const table = dict[lang] || dict.en;
  let s = table[key] ?? dict.en[key] ?? key;
  return String(s).replace(/\{(\w+)\}/g, (_, k) => (
    params[k] === undefined || params[k] === null ? `{${k}}` : String(params[k])
  ));
}

export function districtName(id) {
  return t(`district.${id}`);
}

export function abilityName(id) {
  return t(`ability.${id}`);
}

export function propName(key) {
  return t(`prop.${key}`);
}

export function securityLabel(id) {
  return t(`security.${id}`);
}

export function applyDocumentTitle() {
  if (typeof document === 'undefined') return;
  document.title = t('doc.title');
}

export function applyStatic(root = document) {
  applyDocumentTitle();
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (!key) return;
    el.textContent = t(key);
  });
  root.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const key = el.getAttribute('data-i18n-html');
    if (!key) return;
    el.innerHTML = t(key);
  });
}

export { SUPPORTED };
