import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ============================================================
   DSH Director Canvas · 3D 白膜导演台 (Web 研究原型 v1.0)
   独立实现：无 DSH 主仓依赖、无构建工具、零第三方资产。
   ============================================================ */

const PRESETS = {
  1: {
    name: '双人转折推拉',
    subjects: [
      { id: 'A', name: '甲', x: -2.5, z: -1, yaw: Math.PI / 2, walkRange: 1.2 },
      { id: 'B', name: '乙', x: 2.5, z: -2, yaw: -Math.PI / 2, walkRange: 1.5 },
    ],
    cameraKeys: [
      { t: 0, x: -4.2, y: 1.7, z: 3.5, lx: -0.5, ly: 1.2, lz: -1.5 },
      { t: 0.45, x: -1.0, y: 1.6, z: 0.0, lx: 1.0, ly: 1.1, lz: -2.0 },
      { t: 0.75, x: 1.2, y: 1.5, z: -2.2, lx: 2.2, ly: 1.0, lz: -3.0 },
      { t: 1.0, x: 3.0, y: 1.4, z: -4.5, lx: 1.5, ly: 0.9, lz: -3.5 },
    ],
    shots: [
      { duration: 4, size: 'MS', move: 'static', subject: 'A' },
      { duration: 6, size: 'MCU', move: 'push', subject: 'B' },
      { duration: 5, size: 'WS', move: 'pull', subject: 'A+B' },
      { duration: 3, size: 'CU', move: 'static', subject: 'B' },
    ],
    note: '双人对峙：两人转身角度交替，摄影机由廊道前端推入再拉出。',
  },
  2: {
    name: '内外反向环绕对峙',
    subjects: [
      { id: 'A', name: '甲', x: -1.8, z: 0, yaw: Math.PI / 2, walkRange: 0.8 },
      { id: 'B', name: '乙', x: 1.8, z: 0, yaw: -Math.PI / 2, walkRange: 0.8 },
    ],
    cameraKeys: [
      { t: 0, x: -3.5, y: 2.0, z: 2.5, lx: 0, ly: 1.0, lz: 0 },
      { t: 0.33, x: 0, y: 2.2, z: 3.8, lx: 0, ly: 1.1, lz: 0 },
      { t: 0.66, x: 3.5, y: 1.9, z: -2.5, lx: 0, ly: 1.0, lz: 0 },
      { t: 1.0, x: 0, y: 2.1, z: -3.8, lx: 0, ly: 1.1, lz: 0 },
    ],
    shots: [
      { duration: 5, size: 'MS', move: 'orbit', subject: 'A' },
      { duration: 5, size: 'MS', move: 'orbit', subject: 'B' },
      { duration: 4, size: 'CU', move: 'static', subject: 'A' },
      { duration: 3, size: 'WS', move: 'static', subject: 'A+B' },
    ],
    note: '内外反向环绕：两人围绕中轴反向行走，摄影机同步环绕半周。',
  },
  3: {
    name: '门框穿透发现',
    subjects: [
      { id: 'A', name: '甲', x: 0, z: -3.2, yaw: 0, walkRange: 0.6 },
    ],
    cameraKeys: [
      { t: 0, x: -0.4, y: 1.6, z: 4.0, lx: 0, ly: 1.1, lz: -2.5 },
      { t: 0.6, x: -0.2, y: 1.55, z: 1.0, lx: 0, ly: 1.05, lz: -2.8 },
      { t: 1.0, x: 0, y: 1.5, z: -1.2, lx: 0, ly: 1.0, lz: -3.0 },
    ],
    shots: [
      { duration: 5, size: 'WS', move: 'dolly', subject: 'A' },
      { duration: 6, size: 'MCU', move: 'push', subject: 'A' },
      { duration: 4, size: 'CU', move: 'static', subject: 'A' },
    ],
    note: '门框发现：摄影机穿过门洞逼近，人物从门后转身现形。',
  },
  4: {
    name: '正侧面横移群戏',
    subjects: [
      { id: 'A', name: '甲', x: -3.0, z: 0, yaw: Math.PI / 2, walkRange: 0.5 },
      { id: 'B', name: '乙', x: 0, z: 0.4, yaw: -Math.PI / 2, walkRange: 0.5 },
      { id: 'C', name: '丙', x: 3.0, z: 0, yaw: Math.PI / 2, walkRange: 0.5 },
    ],
    cameraKeys: [
      { t: 0, x: -5.0, y: 1.7, z: 3.2, lx: -1.5, ly: 1.0, lz: 0 },
      { t: 0.5, x: 0, y: 1.7, z: 3.2, lx: 1.5, ly: 1.0, lz: 0 },
      { t: 1.0, x: 5.0, y: 1.7, z: 3.2, lx: 3.0, ly: 1.0, lz: 0 },
    ],
    shots: [
      { duration: 4, size: 'WS', move: 'truck', subject: 'A+B+C' },
      { duration: 5, size: 'MS', move: 'truck', subject: 'B' },
      { duration: 4, size: 'MS', move: 'truck', subject: 'C' },
      { duration: 3, size: 'WS', move: 'static', subject: 'A+B+C' },
    ],
    note: '正侧面横移：三人一字排开，摄影机横向横移过场。',
  },
};

/* ---- 基础场景 ---- */
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth > 760 ? window.innerWidth - 374 : window.innerWidth, window.innerHeight - 148);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x161619);
scene.fog = new THREE.Fog(0x161619, 20, 60);

const ambient = new THREE.AmbientLight(0xffffff, 0.55);
scene.add(ambient);
const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
keyLight.position.set(8, 12, 8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 40;
keyLight.shadow.camera.left = -12;
keyLight.shadow.camera.right = 12;
keyLight.shadow.camera.top = 12;
keyLight.shadow.camera.bottom = -12;
scene.add(keyLight);
const fill = new THREE.DirectionalLight(0xb8c4ff, 0.4);
fill.position.set(-6, 6, -6);
scene.add(fill);

/* 舞台：地面 + 网格 + 半透明墙 */
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 18),
  new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 0.85 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(24, 48, 0x3a3a42, 0x2a2a30);
grid.position.y = 0.005;
scene.add(grid);

function makeWall(w, h, x, y, z, ry) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ color: 0x2e2e34, roughness: 0.9, side: THREE.DoubleSide })
  );
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.receiveShadow = true;
  scene.add(m);
}
makeWall(24, 4, 0, 2, -9.2, 0);
makeWall(24, 4, 0, 2, 9.2, 0);
makeWall(18.4, 4, -11.9, 2, 0, Math.PI / 2);
makeWall(18.4, 4, 11.9, 2, 0, Math.PI / 2);

/* 道具：桌子、椅子、门框 */
function makeProp3D() {
  const g = new THREE.Group();
  g.name = 'prop';
  const mat = new THREE.MeshStandardMaterial({ color: 0xe8e8ec, roughness: 0.5 });
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.2), mat);
  tableTop.position.y = 0.78;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  g.add(tableTop);
  for (const [dx, dz] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.78), mat);
    leg.position.set(dx, 0.39, dz);
    leg.castShadow = true;
    g.add(leg);
  }
  return g;
}
function makeChair3D() {
  const g = new THREE.Group();
  g.name = 'chair';
  const mat = new THREE.MeshStandardMaterial({ color: 0xd8d8e0, roughness: 0.6 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.44), mat);
  seat.position.y = 0.45;
  seat.castShadow = true;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.06), mat);
  back.position.set(0, 0.72, -0.19);
  back.castShadow = true;
  g.add(back);
  for (const [dx, dz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45), mat);
    leg.position.set(dx, 0.22, dz);
    g.add(leg);
  }
  return g;
}
function makeDoorFrame3D() {
  const g = new THREE.Group();
  g.name = 'doorframe';
  const mat = new THREE.MeshStandardMaterial({ color: 0xd4d4dc, roughness: 0.7 });
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.35), mat);
  sideL.position.set(-0.56, 1.2, 0);
  sideL.castShadow = true;
  const sideR = sideL.clone();
  sideR.position.x = 0.56;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 0.35), mat);
  top.position.set(0, 2.4, 0);
  top.castShadow = true;
  g.add(sideL, sideR, top);
  return g;
}
const table = makeProp3D();
table.position.set(1.2, 0, -1.2);
scene.add(table);
for (let i = 0; i < 2; i++) {
  const chair = makeChair3D();
  chair.position.set(0.5 + i * 1.4, 0, 0.6);
  chair.rotation.y = Math.PI;
  scene.add(chair);
}
const door = makeDoorFrame3D();
door.position.set(0, 0, -6.5);
scene.add(door);

/* ---- 白色人物代理 ---- */
const characterMaterials = [];
function makeCharacter() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf4f4f8, roughness: 0.45, flatShading: true });
  characterMaterials.push(mat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), mat);
  head.position.y = 1.55;
  head.castShadow = true;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.55, 0.2), mat);
  torso.position.y = 1.02;
  torso.castShadow = true;
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.22), mat);
  hips.position.y = 0.72;
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.72), mat);
  legL.position.set(-0.09, 0.36, 0);
  const legR = legL.clone();
  legR.position.x = 0.09;
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.55), mat);
  armL.position.set(-0.24, 1.05, 0);
  armL.rotation.z = 0.18;
  const armR = armL.clone();
  armR.position.x = 0.24;
  armR.rotation.z = -0.18;
  g.add(head, torso, hips, legL, legR, armL, armR);
  return g;
}

const characters = [];
const characterGroups = [];
function buildCharacters(count) {
  for (const g of characterGroups) scene.remove(g);
  characterGroups.length = 0;
  for (let i = 0; i < count; i++) {
    const g = makeCharacter();
    scene.add(g);
    characterGroups.push(g);
  }
  characters.length = 0;
  for (const g of characterGroups) characters.push(g);
}
buildCharacters(2);

/* 人物路径游走逻辑：两两之间往返 */
function subjectPose(subject, globalTime) {
  // 在两点间往返，周期按步长决定
  const period = Math.max(1.5, subject.walkRange * 1.8);
  const p = (Math.sin((globalTime / period) * Math.PI * 2 + subject.id.charCodeAt(0)) + 1) / 2;
  const a = { x: subject.x - subject.walkRange, z: subject.z };
  const b = { x: subject.x + subject.walkRange, z: subject.z + subject.walkRange * 0.6 };
  const pos = {
    x: THREE.MathUtils.lerp(a.x, b.x, p),
    z: THREE.MathUtils.lerp(a.z, b.z, p),
  };
  const face = Math.atan2(b.z - a.z, b.x - a.x);
  pos.yaw = face + Math.PI / 2;
  return pos;
}

/* 摄影机曲线 */
function curveFromKeys(keys) {
  const pts = keys.map((k) => new THREE.Vector3(k.x, k.y, k.z));
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
}
const curve = curveFromKeys(PRESETS[1].cameraKeys);

/* 当前状态 */
let currentPreset = 1;
let totalDuration = 30;
let playProgress = 0; // 0..1 全局进度
let playing = false;
let moveSpeed = 1.0;
let fov = 45;
let viewMode = 'camera'; // 'camera' | 'top'
let characterCount = 2;
const shotData = [];
let shotBounds = []; // {start,end} in progress [0,1]
let activeShotIdx = 0;
let shotLocalT = 0;

/* ---- 镜头表文本解析（真实可用） ---- */
function parseShotLine(line, idx) {
  const parts = line.split('|').map((s) => s.trim());
  if (parts.length < 3) return null;
  const duration = parseFloat(parts[0]);
  if (!duration || duration <= 0) return null;
  const size = (parts[1] || 'MS').toUpperCase();
  const move = (parts[2] || 'static').toLowerCase();
  const validMoves = ['push', 'pull', 'truck', 'orbit', 'dolly', 'pedestal', 'crane', 'static'];
  const moveKey = validMoves.includes(move) ? move : 'static';
  const subject = parts[3] || 'all';
  return { index: idx, duration, size, move: moveKey, subject };
}
function parseShotTable(text) {
  const shots = [];
  let idx = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const s = parseShotLine(line, idx++);
    if (s) shots.push(s);
  }
  return shots;
}
function rebuildShotBounds() {
  const total = shotData.reduce((sum, s) => sum + s.duration, 0) || 1;
  shotBounds = [];
  let cum = 0;
  for (const s of shotData) {
    shotBounds.push({ start: cum / total, end: (cum + s.duration) / total, shot: s });
    cum += s.duration;
  }
}
function shotAtProgress(p) {
  for (const sb of shotBounds) if (p >= sb.start && p < sb.end) return sb.shot;
  const last = shotBounds[shotBounds.length - 1];
  return last ? last.shot : null;
}
function currentShot() {
  return shotAtProgress(playProgress) || (shotData[0] ? shotData[0] : null);
}

/* ---- UI 与事件 ---- */
function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, 's')}`;
}
const $ = (id) => document.getElementById(id);
const setStatus = (s) => ($('status').textContent = s);

$('btnPlay').addEventListener('click', () => {
  playing = !playing;
  $('btnPlay').textContent = playing ? '暂停' : '播放';
});
$('seek').addEventListener('input', () => {
  playProgress = parseFloat($('seek').value) / 100;
  refresh();
});
$('rCount').addEventListener('input', () => {
  characterCount = parseInt($('rCount').value);
  $('vCount').textContent = characterCount;
  buildCharacters(characterCount);
});
$('rFov').addEventListener('input', () => {
  fov = parseInt($('rFov').value);
  $('vFov').textContent = fov + '°';
  camera.fov = THREE.MathUtils.degToRad(fov);
  camera.updateProjectionMatrix();
});
$('rDur').addEventListener('input', () => {
  totalDuration = parseInt($('rDur').value);
  $('vDur').textContent = totalDuration + 's';
  rebuildShotBounds();
});
$('rSpeed').addEventListener('input', () => {
  moveSpeed = parseFloat($('rSpeed').value);
  $('vSpeed').textContent = moveSpeed.toFixed(1) + 'x';
});
$('rStep').addEventListener('input', () => {
  const step = parseFloat($('rStep').value);
  $('vStep').textContent = step.toFixed(1) + 'm';
  for (let i = 0; i < characters.length && i < PRESETS[currentPreset].subjects.length; i++) {
    PRESETS[currentPreset].subjects[i].walkRange = step;
  }
});

/* 范式切换 */
document.querySelectorAll('[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = parseInt(btn.dataset.preset);
    loadPreset(id);
  });
});
function loadPreset(id) {
  const p = PRESETS[id];
  currentPreset = id;
  // 重建人物数量对应
  const count = Math.max(characterCount, p.subjects.length);
  buildCharacters(count);
  // 镜头表
  shotData.length = 0;
  for (const s of p.shots) shotData.push({ ...s });
  rebuildShotBounds();
  // 更新摄影机曲线
  curve.points = curveFromKeys(p.cameraKeys).points.map((v) => v.clone());
  // 更新文本区
  $('shotTable').value = shotData
    .map((s) => `${s.duration}|${s.size}|${s.move}|${s.subject}`)
    .join('\n');
  renderShotTable();
  setStatus(`范式 ${id}：${p.name} 已加载`);
}

/* 镜头表应用 */
$('btnApplyTable').addEventListener('click', () => {
  const newText = $('shotTable').value;
  const parsed = parseShotTable(newText);
  if (parsed.length === 0) {
    setStatus('镜头表解析为空，请检查格式：时长|景别|运镜|主体');
    return;
  }
  shotData.length = 0;
  for (const s of parsed) shotData.push({ ...s });
  rebuildShotBounds();
  renderShotTable();
  setStatus(`镜头表已应用：${parsed.length} 个镜头，总时长 ${parsed.reduce((a, b) => a + b.duration, 0)}s`);
});
$('btnReadTable').addEventListener('click', () => {
  const parsed = parseShotTable($('shotTable').value);
  if (parsed.length === 0) {
    setStatus('镜头表解析为空');
    return;
  }
  loadPreset(1); // 重置基础场景
  shotData.length = 0;
  for (const s of parsed) shotData.push({ ...s });
  rebuildShotBounds();
  renderShotTable();
  setStatus(`已读取为工程：${parsed.length} 个镜头`);
});

function renderShotTable() {
  const tbody = $('shotTbody');
  tbody.innerHTML = '';
  for (let i = 0; i < shotData.length; i++) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i + 1}</td><td>${shotData[i].duration}s</td><td>${shotData[i].size}</td><td>${shotData[i].move}</td><td>${shotData[i].subject}</td>`;
    tr.style.background = activeShotIdx === i ? 'rgba(79,140,255,0.12)' : '';
    tbody.appendChild(tr);
  }
}

/* 视角切换 */
$('btnViewCamera').addEventListener('click', () => {
  viewMode = 'camera';
  $('btnViewCamera').className = 'primary';
  $('btnViewTop').className = '';
});
$('btnViewTop').addEventListener('click', () => {
  viewMode = 'top';
  $('btnViewTop').className = 'primary';
  $('btnViewCamera').className = '';
  topCamera.position.set(0, 14, 0);
  topCamera.lookAt(0, 0, 0);
});

/* 截图 */
$('btnScreenshot').addEventListener('click', () => {
  renderer.render(scene, viewMode === 'top' ? topCamera : camera);
  canvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dsh-whitebox-screenshot-${Date.now()}.png`;
    a.click();
    URL.revokeObjectURL(url);
  }, 'image/png');
  setStatus('PNG 截图已生成');
});

/* JSON 导出 */
function exportJSON() {
  const data = {
    version: '1.0',
    preset: currentPreset,
    totalDuration,
    shotData,
    subjects: PRESETS[currentPreset].subjects.map((s) => ({ id: s.id, name: s.name, x: s.x, z: s.z, yaw: s.yaw, walkRange: s.walkRange })),
    cameraKeys: PRESETS[currentPreset].cameraKeys,
    params: { fov, moveSpeed, characterCount },
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dsh-whitebox-project-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  setStatus('工程 JSON 已导出');
}
$('btnExport').addEventListener('click', exportJSON);

/* WebM 录制（真实 Canvas 录制管线） */
let mediaRecorder = null;
let recordStream = null;
let recording = false;
$('btnRecord').addEventListener('click', toggleRecording);
function toggleRecording() {
  if (!recording) {
    // 尝试录制
    try {
      recordStream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : 'video/webm;codecs=vp8';
      mediaRecorder = new MediaRecorder(recordStream, { mimeType });
      const chunks = [];
      mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `dsh-whitebox-recording-${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setStatus('WebM 录制已导出');
      };
      mediaRecorder.start();
      recording = true;
      $('btnRecord').textContent = '停止录制';
      $('btnRecord').classList.add('primary');
      setStatus('正在录制 WebM（Canvas 实时流）');
    } catch (e) {
      setStatus('WebM 录制不可用：' + (e.message || '浏览器不支持 Canvas 捕获'));
    }
  } else {
    mediaRecorder.stop();
    recording = false;
    $('btnRecord').textContent = '录制 WebM';
    $('btnRecord').classList.remove('primary');
  }
}

/* ---- 主循环 ---- */
const camera = new THREE.PerspectiveCamera(THREE.MathUtils.degToRad(fov), 1, 0.1, 100);
camera.position.set(4, 2, 6);
camera.lookAt(0, 1, -1);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.95;

const topCamera = new THREE.OrthographicCamera(-12, 12, 9, -9, 0.1, 100);
topCamera.position.set(0, 14, 0);
topCamera.lookAt(0, 0, 0);

function resize() {
  const w = window.innerWidth > 760 ? window.innerWidth - 374 : window.innerWidth;
  const h = window.innerHeight - 148;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

function animateCharacter(g, globalTime, subject) {
  const phase = globalTime / subject.walkRange + subject.id.charCodeAt(0);
  const walk = Math.sin(phase * Math.PI * 2);
  const pose = subjectPose(subject, globalTime);
  g.position.set(pose.x, 0, pose.z);
  g.rotation.y = pose.yaw;
  const swing = walk * 0.35;
  const children = g.children;
  if (children[5]) children[5].rotation.z = 0.18 + swing;
  if (children[6]) children[6].rotation.z = -0.18 - swing;
  if (children[7]) children[7].rotation.x = swing * 0.5;
  if (children[8]) children[8].rotation.x = -swing * 0.5;
}

let lastFrame = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = (now - lastFrame) / 1000;
  lastFrame = now;

  if (playing) {
    playProgress += (dt * moveSpeed) / totalDuration;
    if (playProgress > 1) playProgress = 0; // 循环
  }

  const globalTime = playProgress * totalDuration;

  // 时间线 UI
  $('timeText').value = fmtTime(globalTime) + ' / ' + fmtTime(totalDuration);
  $('seek').value = (playProgress * 100).toFixed(1);

  // 摄影机沿曲线连续采样
  const p = Math.max(0, Math.min(1, playProgress));
  const camPos = curve.getPoint(p);

  // 当前镜头
  const shot = shotAtProgress(playProgress);
  let lookAt = new THREE.Vector3(0, 1.1, -1);
  if (shot) {
    const subj = PRESETS[currentPreset].subjects.find((s) => shot.subject.includes(s.id));
    if (subj) {
      const pose = subjectPose(subj, globalTime);
      lookAt.set(pose.x, 1.1, pose.z);
    }
  }

  if (viewMode === 'camera') {
    camera.position.copy(camPos);
    camera.lookAt(lookAt);
    controls.target.copy(lookAt);
    controls.update();
  } else {
    topCamera.position.set(0, 14, 0);
    topCamera.lookAt(lookAt);
  }

  // 人物走动用全局连续时间
  const subjects = PRESETS[currentPreset].subjects;
  for (let i = 0; i < characters.length; i++) {
    const subj = subjects[i % subjects.length];
    animateCharacter(characters[i], globalTime, subj);
  }

  renderShotTable();
  renderer.render(scene, viewMode === 'top' ? topCamera : camera);
}
loop(performance.now());

/* ---- 初始化 ---- */
loadPreset(1);
setStatus('就绪：双人转折推拉');
