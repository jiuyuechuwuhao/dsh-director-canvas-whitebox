const round3 = (v) => Number(Number(v || 0).toFixed(3));
export function solveCameraDistanceByOccupancy(heightRatio, realHeight = 1.76, fovV = 36) {
  const theta = (fovV * Math.PI) / 360;
  return round3(realHeight / (2 * Math.tan(theta) * Math.max(0.05, heightRatio)));
}

export function sampleSparseKeyframes(keyframes, frame, fields) {
  const sorted = [...keyframes].sort((a, b) => a.frame - b.frame);
  let k0 = sorted[0];
  let k1 = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) {
    if (frame >= sorted[i].frame && frame <= sorted[i + 1].frame) {
      k0 = sorted[i];
      k1 = sorted[i + 1];
      break;
    }
  }
  const span = k1.frame - k0.frame;
  const alpha = span > 0 ? (frame - k0.frame) / span : 0;
  const ease = alpha * alpha * (3 - 2 * alpha);
  const out = { frame };
  for (const field of fields) {
    const v0 = k0[field];
    const v1 = k1[field];
    if (typeof v0 === 'number' && typeof v1 === 'number') {
      out[field] = round3(v0 + (v1 - v0) * ease);
    }
  }
  return out;
}

const cameraShotPresetLibrary = ({ mmToFov }) => {
  const presets = Object.freeze([
    Object.freeze({ id: 'hero_follow', label: '英雄跟拍', detail: '中性追拍', mode: 'follow', params: Object.freeze({ distance: 18, height: 8, lookHeight: 3.4, fov: mmToFov(45), yawOffset: 0, pitchOffset: 0, lateralOffset: 0, targetLead: 0.8 }), motion: 'none' }),
    Object.freeze({ id: 'shoulder_ots', label: '过肩 OTS', detail: '肩后镜头', mode: 'static', params: Object.freeze({ distance: 9, height: 5.4, lookHeight: 4.2, fov: mmToFov(52), yawOffset: -0.18, pitchOffset: 0, lateralOffset: 1.45, targetLead: 1.5 }), motion: 'none' }),
    Object.freeze({ id: 'low_chase', label: '贴地追', detail: '地面追拍', mode: 'follow', params: Object.freeze({ distance: 13, height: 2.8, lookHeight: 3.2, fov: mmToFov(56), yawOffset: 0, pitchOffset: -0.06, lateralOffset: 0, targetLead: 1.7 }), motion: 'none' }),
    Object.freeze({ id: 'high_chase', label: '高空追', detail: '环境可读', mode: 'follow', params: Object.freeze({ distance: 28, height: 17, lookHeight: 4.8, fov: mmToFov(42), yawOffset: 0, pitchOffset: 0.18, lateralOffset: 0, targetLead: 0.6 }), motion: 'none' }),
    Object.freeze({ id: 'side_profile', label: '侧面 profiles', detail: '侧身跟随', mode: 'follow', params: Object.freeze({ distance: 22, height: 7, lookHeight: 3.4, fov: mmToFov(46), yawOffset: Math.PI * 0.5, pitchOffset: 0, lateralOffset: 0, targetLead: 1.4 }), motion: 'none' }),
    Object.freeze({ id: 'orbit_reveal', label: '环绕揭示', detail: '圆形运动', mode: 'orbit', params: Object.freeze({ distance: 21, height: 9, lookHeight: 3.8, fov: mmToFov(45), targetLead: 0.5 }), motion: 'orbit' }),
    Object.freeze({ id: 'dolly_push_slow', label: '缓推强调', detail: '慢推', mode: 'dolly', params: Object.freeze({ distance: 20, height: 8, lookHeight: 3.6, fov: mmToFov(43), amplitude: 6, targetLead: 0.8 }), motion: 'push_in' }),
    Object.freeze({ id: 'crane_drift_up', label: ' crane 漂移升', detail: '垂直弧', mode: 'crane', params: Object.freeze({ distance: 24, height: 12, lookHeight: 3.8, fov: mmToFov(42), amplitude: 6.5, targetLead: 0.4, compositionY: 0.35 }), motion: 'crane_lift' }),
    Object.freeze({ id: 'handheld_wobble', label: '手持晃动', detail: '人感抖动', mode: 'handheld', params: Object.freeze({ distance: 14, height: 5.8, lookHeight: 3.7, fov: mmToFov(50), amplitude: 0.48, speed: 1.7, lateralOffset: 0.4, targetLead: 1.1, seedPhase: 0 }), motion: 'handheld' }),
    Object.freeze({ id: 'vertigo_pull_long', label: '眩晕拉', detail: 'Dolly zoom out', mode: 'vertigo', params: Object.freeze({ distance: 18, height: 5.65, lookHeight: 5.65, fovStart: mmToFov(48), fovEnd: mmToFov(24), amplitude: -12, speed: 0.22, loop: false, targetLead: 0 }), motion: 'vertigo_dolly_zoom' }),
    Object.freeze({ id: 'vertigo_push_reverse', label: '眩晕推进', detail: '反向', mode: 'vertigo', params: Object.freeze({ distance: 24, height: 5.65, lookHeight: 5.65, fovStart: mmToFov(38), fovEnd: mmToFov(60), amplitude: 12, speed: 0.22, loop: false, targetLead: 0 }), motion: 'vertigo_dolly_zoom' }),
    Object.freeze({ id: 'dutch_tension', label: '倾斜张力', detail: '不安构图', mode: 'dutch', params: Object.freeze({ distance: 15, height: 5.2, lookHeight: 3.8, fov: mmToFov(54), rollDrift: -0.32, amplitude: 0.42, speed: 0.62, targetLead: 1.1 }), motion: 'roll_dutch' }),
    Object.freeze({ id: 'push_in_emphasis', label: '强调推入', detail: 'Emphasis push', mode: 'dolly', params: Object.freeze({ distance: 22, height: 7.8, lookHeight: 4, fov: mmToFov(42), fovSwing: -12, amplitude: 10.5, targetLead: 0.65 }), motion: 'push_in' }),
    Object.freeze({ id: 'pull_out_reveal', label: '拉出揭示', detail: 'Reveal scale', mode: 'dolly', params: Object.freeze({ distance: 8, height: 6, lookHeight: 3.7, fov: mmToFov(50), fovSwing: 12, amplitude: 3.5, targetLead: 0.4 }), motion: 'dolly_out' }),
    Object.freeze({ id: 'truck_left', label: '左轨滑移', detail: 'Side travel', mode: 'truck', params: Object.freeze({ distance: 18, height: 7, lookHeight: 3.5, fov: mmToFov(45), amplitude: 8, compositionX: 0.4, targetLead: 0.8 }), motion: 'truck_track' }),
    Object.freeze({ id: 'parallax_arc', label: '视差弧线', detail: '前景扫场', mode: 'arc', params: Object.freeze({ distance: 7, height: 8.2, lookHeight: 3.8, fov: mmToFov(44), amplitude: 0.5, compositionX: -0.68, speed: 0.95, targetLead: 0.6 }), motion: 'arc_parallax' }),
    Object.freeze({ id: 'boom_up_reveal', label: '上升揭示', detail: 'Rise reveal', mode: 'boom', params: Object.freeze({ distance: 18, height: 5.5, lookHeight: 3.2, fov: mmToFov(45), amplitude: 12, compositionY: 0.45, targetLead: 0.4 }), motion: 'boom_crane' }),
    Object.freeze({ id: 'whip_pan_fast', label: '快甩重取', detail: 'Fast reframe', mode: 'pan', params: Object.freeze({ distance: 16, height: 6.2, lookHeight: 3.7, fov: mmToFov(52), amplitude: 2.4, speed: 1.35, fovSwing: 4, targetLead: 1.2 }), motion: 'whip_pan' }),
    Object.freeze({ id: 'slow_pan_reframe', label: '慢摇重取景', detail: 'Settle & reframe', mode: 'pan', params: Object.freeze({ distance: 17, height: 6.0, lookHeight: 3.6, fov: mmToFov(48), amplitude: 2.0, speed: 0.35, pitchOffset: 0.08, targetLead: 1.0 }), motion: 'pan_tilt' }),
    Object.freeze({ id: 'surveillance_long', label: '长焦监看', detail: '长焦距离感', mode: 'third_person', params: Object.freeze({ distance: 44, height: 18, lookHeight: 4.2, fov: mmToFov(28), amplitude: 0.2, speed: 1.1, compositionX: -0.55, targetLead: 0.2, seedPhase: 0.35 }), motion: 'handheld' }),
    Object.freeze({ id: 'snorri_lock_close', label: '紧凑锁定', detail: 'SnorriCam 近距锁定', mode: 'third_person', params: Object.freeze({ distance: 6, height: 4.8, lookHeight: 4.4, fov: mmToFov(62), amplitude: 0.28, speed: 1.8, compositionY: 0.2, targetLead: 0, seedPhase: 0.7 }), motion: 'handheld' }),
    Object.freeze({ id: 'lens_breathe_pulse', label: '呼吸变焦', detail: 'Focus pulse', mode: 'third_person', params: Object.freeze({ distance: 17, height: 6.4, lookHeight: 3.8, fov: mmToFov(47), fovSwing: 10, amplitude: 1.2, speed: 0.44, targetLead: 0.7 }), motion: 'pulse_zoom' }),
    Object.freeze({ id: 'orbit_sweep_120', label: '环绕 120°', detail: '半圈揭示', mode: 'orbit', params: Object.freeze({ distance: 16, height: 7, lookHeight: 3.6, fov: mmToFov(35), sweep: Math.PI * 2 / 3, targetLead: 0.5 }), motion: 'orbit' }),
    Object.freeze({ id: 'orbit_sweep_back', label: '反向环绕 120°', detail: '逆时针半圈', mode: 'orbit', params: Object.freeze({ distance: 16, height: 7, lookHeight: 3.6, fov: mmToFov(35), sweep: -Math.PI * 2 / 3, targetLead: 0.5 }), motion: 'orbit' }),
    Object.freeze({ id: 'truck_right', label: '右轨滑移', detail: '反向横移', mode: 'truck', params: Object.freeze({ distance: 18, height: 7, lookHeight: 3.5, fov: mmToFov(45), amplitude: 8, compositionX: -3, targetLead: 0.8 }), motion: 'truck_track' }),
    Object.freeze({ id: 'crane_descend', label: '降落入场', detail: '自高处落下', mode: 'crane', params: Object.freeze({ distance: 24, height: 12, lookHeight: 3.8, fov: mmToFov(42), amplitude: -6.5, targetLead: 0.4, compositionY: 0.35 }), motion: 'crane_lift' }),
    Object.freeze({ id: 'tilt_up_reveal', label: '仰摇揭示', detail: '由低处摇起', mode: 'pan', params: Object.freeze({ distance: 14, height: 4, lookHeight: 3, fov: mmToFov(40), amplitude: 9 }), motion: 'tilt_up' }),
    Object.freeze({ id: 'eye_level', label: '平视 · 中焦', detail: '视线高度', mode: 'static', params: Object.freeze({ distance: 11, height: 6.4, lookHeight: 6.2, fov: mmToFov(50) }), motion: 'none' }),
    Object.freeze({ id: 'birds_eye', label: '顶视 · 鸟瞰', detail: '垂直向下', mode: 'static', params: Object.freeze({ distance: 1.2, height: 26, lookHeight: 0, fov: mmToFov(28) }), motion: 'none' }),
    Object.freeze({ id: 'worms_eye', label: '蚁视 · 贴地', detail: '地面高度', mode: 'static', params: Object.freeze({ distance: 7, height: 0.8, lookHeight: 7, fov: mmToFov(24) }), motion: 'none' }),
    Object.freeze({ id: 'from_behind', label: '背后机位', detail: '从身后看', mode: 'static', params: Object.freeze({ distance: 12, height: 6.6, lookHeight: 6.2, fov: mmToFov(40), yawOffset: Math.PI }), motion: 'none' }),
    Object.freeze({ id: 'long_lens_135', label: '长焦 · 135mm', detail: '远处压缩', mode: 'static', params: Object.freeze({ distance: 52, height: 7, lookHeight: 6.4, fov: mmToFov(135) }), motion: 'none' }),
    Object.freeze({ id: 'ultra_wide_14', label: '超广 · 14mm', detail: '贴近广角', mode: 'static', params: Object.freeze({ distance: 3, height: 5, lookHeight: 6.2, fov: mmToFov(14) }), motion: 'none' }),
    Object.freeze({ id: 'profile_90', label: '侧脸位 · 90°', detail: '正侧机位', mode: 'static', params: Object.freeze({ distance: 9, height: 6.6, lookHeight: 6.2, fov: mmToFov(50), yawOffset: Math.PI / 2 }), motion: 'none' }),
    Object.freeze({ id: 'low_three_quarter', label: '低机位三分侧', detail: '仰拍侧前方', mode: 'static', params: Object.freeze({ distance: 8, height: 2, lookHeight: 7.4, fov: mmToFov(32), yawOffset: Math.PI / 4 }), motion: 'none' }),
    Object.freeze({ id: 'bullet_orbit_180', label: '子弹时间半环绕', detail: '180° 环绕', mode: 'orbit', params: Object.freeze({ distance: 13, height: 5.5, lookHeight: 6, fov: mmToFov(40), sweep: Math.PI, targetLead: 0 }), motion: 'orbit' }),
    Object.freeze({ id: 'crash_zoom_in', label: '急推变焦', detail: 'Crash zoom', mode: 'pan', params: Object.freeze({ distance: 16, height: 6.2, lookHeight: 3.7, fov: mmToFov(30), fovSwing: 18 }), motion: 'crash_zoom' }),
    Object.freeze({ id: 'handheld_run', label: '手持奔跑', detail: '紧迱追踪', mode: 'handheld', params: Object.freeze({ distance: 10, height: 5.4, lookHeight: 3.4, fov: mmToFov(40), amplitude: 0.85, speed: 2.6, lateralOffset: 0.6, targetLead: 1.4, seedPhase: 0.3 }), motion: 'handheld' }),
    Object.freeze({ id: 'handheld_closeup', label: '手持近身', detail: '亲密对白', mode: 'handheld', params: Object.freeze({ distance: 4.5, height: 5.8, lookHeight: 5.6, fov: mmToFov(58), amplitude: 0.22, speed: 1.1, lateralOffset: 0.15, targetLead: 0.3, seedPhase: 0.6 }), motion: 'handheld' }),
    Object.freeze({ id: 'dutch_release', label: '倾斜释放', detail: '张力讣解', mode: 'dutch', params: Object.freeze({ distance: 15, height: 5.2, lookHeight: 3.8, fov: mmToFov(50), rollDrift: 0.26, amplitude: 0.3, speed: 0.4, targetLead: 0.8 }), motion: 'roll_dutch' }),
    Object.freeze({ id: 'dutch_extreme', label: '极端倾斜', detail: '高张力时刻', mode: 'dutch', params: Object.freeze({ distance: 13, height: 5.5, lookHeight: 3.9, fov: mmToFov(58), rollDrift: -0.5, amplitude: 0.55, speed: 0.78, targetLead: 1.3 }), motion: 'roll_dutch' }),
    Object.freeze({ id: 'arc_reverse', label: '反向视差弧线', detail: '前景反扫', mode: 'arc', params: Object.freeze({ distance: 7, height: 8.2, lookHeight: 3.8, fov: mmToFov(44), amplitude: -0.5, compositionX: 0.68, speed: 0.95, targetLead: 0.6 }), motion: 'arc_parallax' }),
    Object.freeze({ id: 'arc_wide', label: '宽角视差弧线', detail: '大视野扫场', mode: 'arc', params: Object.freeze({ distance: 9, height: 9, lookHeight: 4, fov: mmToFov(28), amplitude: 0.8, compositionX: -0.5, speed: 0.6, targetLead: 0.5 }), motion: 'arc_parallax' }),
    Object.freeze({ id: 'boom_down_settle', label: '下降收尾', detail: '落地安静', mode: 'boom', params: Object.freeze({ distance: 16, height: 9, lookHeight: 4.2, fov: mmToFov(42), amplitude: -8, compositionY: -0.3, targetLead: 0.2 }), motion: 'boom_crane' }),
    Object.freeze({ id: 'boom_fast_rise', label: '快速上升揭示', detail: '急促讣异', mode: 'boom', params: Object.freeze({ distance: 14, height: 4.5, lookHeight: 3, fov: mmToFov(50), amplitude: 18, compositionY: 0.6, targetLead: 0.6 }), motion: 'boom_crane' }),
    Object.freeze({ id: 'side_profile_reverse', label: '侧面 profiles 反向', detail: '另一侧跟随', mode: 'follow', params: Object.freeze({ distance: 22, height: 7, lookHeight: 3.4, fov: mmToFov(46), yawOffset: -Math.PI * 0.5, pitchOffset: 0, lateralOffset: 0, targetLead: 1.4 }), motion: 'none' }),
    Object.freeze({ id: 'whip_pan_reverse', label: '快甩重取反向', detail: 'Fast reframe reverse', mode: 'pan', params: Object.freeze({ distance: 16, height: 6.2, lookHeight: 3.7, fov: mmToFov(52), amplitude: -2.4, speed: 1.35, fovSwing: 4, targetLead: 1.2 }), motion: 'whip_pan' }),
  ]);

  const byId = Object.freeze(Object.fromEntries(presets.map((preset) => [preset.id, preset])));

  return Object.freeze({
    all: presets,
    byId,
    ids: Object.freeze(presets.map((preset) => preset.id)),
    get: (id) => byId[id] || null,
  });
};

const SAMPLE_COUNT = 7;

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const sin01 = (angle) => (Math.sin(angle) + 1) * 0.5;

function buildShotPresetKeyframes({ preset, targetPosition, stageSize = 6.5, handheldStrength = 1, motionAdjustment = null } = {}) {
  const seedOffset = (preset.params.seedPhase || 0) * Math.PI * 2;
  const safeHandheldStrength = Math.max(0.15, Math.min(2.5, Number(handheldStrength) || 1));
  const effectiveParams = { ...preset.params };
  const suppliedAdjustment = Number(motionAdjustment);
  const hasMotionAdjustment = motionAdjustment !== null && Number.isFinite(suppliedAdjustment);
  if (preset.motion === 'handheld') {
    effectiveParams.amplitude = (effectiveParams.amplitude || 0.35) * safeHandheldStrength;
  }
  if (preset.motion === 'orbit') {
    effectiveParams.orbitRadiusOverride = hasMotionAdjustment
      ? Math.max(2, Math.min(6.4, suppliedAdjustment))
      : null;
  }
  if (preset.motion === 'truck_track') {
    effectiveParams.compositionX = hasMotionAdjustment
      ? Math.max(-14, Math.min(14, suppliedAdjustment))
      : (effectiveParams.compositionX || 3);
  }
  if (preset.motion === 'arc_parallax') {
    effectiveParams.speed = hasMotionAdjustment
      ? Math.max(0.25, Math.min(1.65, suppliedAdjustment))
      : (effectiveParams.speed || 0.8);
  }
  if (preset.motion === 'crane_lift') {
    effectiveParams.amplitude = hasMotionAdjustment
      ? Math.max(2, Math.min(14, suppliedAdjustment))
      : (effectiveParams.amplitude || 6.5);
  }
  if (preset.motion === 'whip_pan') {
    effectiveParams.speed = hasMotionAdjustment
      ? Math.max(0.25, Math.min(1.65, suppliedAdjustment))
      : (effectiveParams.speed || 0.9);
  }
  const { distance, height, lookHeight, fov, fovStart, fovEnd, fovSwing,
    yawOffset, pitchOffset, lateralOffset, targetLead,
    amplitude, speed, rollDrift, compositionX, compositionY } = effectiveParams;

  const tx = targetPosition.x;
  const tz = targetPosition.z;
  const ty = targetPosition.y || 0;
  const dirYaw = Math.atan2(tz, tx) + (yawOffset || 0);
  const lookY = ty + (lookHeight || 1.4);
  const camY = ty + (height || 6);
  const stepDur = 1 / SAMPLE_COUNT;
  const frames = [];

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const p = i / (SAMPLE_COUNT - 1);
    const tSec = p;
    const eased = smooth(p);
    const sinP = Math.sin(eased * Math.PI * 2);
    const sinH = Math.sin(eased * Math.PI);

    let cx = tx + Math.sin(dirYaw) * distance;
    let cz = tz + Math.cos(dirYaw) * distance;
    let cy = camY;
    let lx = tx + (targetLead || 0) * Math.sin(dirYaw + Math.PI);
    let lz = tz + (targetLead || 0) * Math.cos(dirYaw + Math.PI);
    let ly = lookY;
    let lensFov = fov !== undefined ? fov : 45;
    let roll = rollDrift || 0;

    switch (preset.motion) {
      case 'orbit': {
        const orbitRadius = Number.isFinite(effectiveParams.orbitRadiusOverride)
          ? effectiveParams.orbitRadiusOverride
          : Math.min(stageSize - 0.1, distance + (amplitude || 3));
        const sweep = effectiveParams.sweep || Math.PI * 2;
        cx = tx + Math.sin(dirYaw + eased * sweep) * orbitRadius;
        cz = tz + Math.cos(dirYaw + eased * sweep) * orbitRadius;
        break;
      }
      case 'push_in':
        cx -= Math.sin(dirYaw) * (amplitude || 4) * eased;
        cz -= Math.cos(dirYaw) * (amplitude || 4) * eased;
        if (fovSwing) lensFov += fovSwing * eased;
        cy = camY - height * 0.22 * eased;
        ly += height * 0.06 * eased;
        break;
      case 'dolly_out':
        cx += Math.sin(dirYaw) * (Math.abs(amplitude || 8)) * eased;
        cz += Math.cos(dirYaw) * (Math.abs(amplitude || 8)) * eased;
        if (fovSwing) lensFov += fovSwing * sinH;
        cy = camY + height * 0.10 * eased;
        ly -= height * 0.04 * eased;
        break;
      case 'crane_lift':
        cy = camY + (amplitude || 5) * eased;
        cx += Math.sin(dirYaw + Math.PI / 2) * (speed || 1.2) * eased;
        cz += Math.cos(dirYaw + Math.PI / 2) * (speed || 1.2) * eased;
        ly += Math.max(-4, Math.min(4, (compositionY || 0.3) * 8)) * eased;
        break;
      case 'boom_crane':
        cy = camY + (amplitude || 5) * sinH;
        cx += sinP * (distance * 0.18);
        lz += sinH * 2;
        break;
      case 'handheld': {
        const wob = amplitude || 0.35;
        cx += Math.sin(i * 2.3 + seedOffset) * wob;
        cy += Math.sin(i * 3.7) * wob * 0.65;
        cz += Math.sin(i * 1.9 + seedOffset * 0.6) * wob * 0.8;
        ly += Math.sin(i * 4.1) * wob * 0.4;
        roll += Math.sin(i * 2.9 + seedOffset * 1.4) * wob * 0.12;
        break;
      }
      case 'vertigo_dolly_zoom': {
        const travel = amplitude || -10;
        cx -= Math.sin(dirYaw) * travel * eased;
        cz -= Math.cos(dirYaw) * travel * eased;
        const fStart = fovStart !== undefined ? fovStart : 70;
        const fEnd = fovEnd !== undefined ? fovEnd : 30;
        lensFov = lerp(fStart, fEnd, eased);
        break;
      }
      case 'roll_dutch':
        roll = (rollDrift || -0.25) * eased;
        if (fovSwing) lensFov += fovSwing * sinH * 0.3;
        break;
      case 'truck_track':
        cx += Math.sin(dirYaw + Math.PI / 2) * ((compositionX || 3)) * eased;
        cz += Math.cos(dirYaw + Math.PI / 2) * ((compositionX || 3)) * eased;
        break;
      case 'arc_parallax': {
        const arcTheta = (compositionX || -0.55) * Math.PI + eased * (speed || 0.8) * Math.PI;
        const arcRadius = distance + (amplitude || 6) * sinH;
        cx = tx + Math.sin(arcTheta) * arcRadius;
        cz = tz + Math.cos(arcTheta) * arcRadius;
        lx = tx;
        lz = tz;
        ly = lookY - Math.max(-4, Math.min(4, (targetLead || 0.5))) * sinP * 0.7;
        break;
      }
      case 'pan_tilt': {
        lx = tx + Math.sin(dirYaw + Math.PI) * distance * (0.5 + 0.5 * sinP);
        lz = tz + Math.cos(dirYaw + Math.PI) * distance * (0.5 + 0.5 * sinP);
        if (pitchOffset) ly = lookY + pitchOffset * 8 * sinP;
        break;
      }
      case 'whip_pan': {
        const whipAngle = (speed || 0.9) * Math.PI;
        lx = tx + Math.sin(dirYaw + Math.PI - whipAngle * Math.pow(eased, 3)) * distance * 0.72;
        lz = tz + Math.cos(dirYaw + Math.PI - whipAngle * Math.pow(eased, 3)) * distance * 0.72;
        lensFov += (fovSwing || 3) * sinH;
        roll += (rollDrift || 0) + Math.pow(eased, 3) * 0.06;
        break;
      }
      case 'pulse_zoom':
        lensFov += (fovSwing || 6) * Math.sin(eased * Math.PI * 2) * 0.5;
        cy += sinH * (amplitude || 0.8);
        break;
      case 'tilt_up':
        ly += (amplitude || 6) * eased;
        if (fovSwing) lensFov += fovSwing * eased;
        break;
      case 'crash_zoom':
        lensFov -= (fovSwing || 18) * Math.pow(eased, 3);
        break;
      default: break;
    }

    const clampedX = Math.max(-stageSize, Math.min(stageSize, cx));
    const clampedZ = Math.max(-stageSize, Math.min(stageSize, cz));
    frames.push({
      timeSec: tSec,
      data: {
        pos: { x: Number(clampedX.toFixed(4)), y: Number(cy.toFixed(4)), z: Number(clampedZ.toFixed(4)) },
        look: { x: Number(lx.toFixed(4)), y: Number(ly.toFixed(4)), z: Number(lz.toFixed(4)) },
        fov: Number(lensFov.toFixed(4)),
        roll: Number(roll.toFixed(4)),
      },
    });
  }
  return frames;
}

export {cameraShotPresetLibrary,buildShotPresetKeyframes}
