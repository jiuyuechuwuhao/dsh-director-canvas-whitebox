const GIZMO_MIN_SCALE = 0.05;
const GIZMO_ARROW_LENGTH = 0.9;
const GIZMO_ARROW_RADIUS = 0.045;
const GIZMO_ROTATION_RING_INNER = 0.48;
const GIZMO_ROTATION_RING_OUTER = 0.58;
const GIZMO_SCALE_CUBE = 0.24;

export function createObjectTransformGizmo({ THREE }) {
  if (!THREE) return null;
  const GIZMO_MODES = ['translate', 'rotate', 'scale'];
  const state = { mode: 'translate', group: null, modes: {}, target: null, visible: false };

  const makeMaterial = (color, opacity) => new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: opacity ?? 0.85,
    depthTest: false,
  });

  const makeArrow = ({ key, color }) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(GIZMO_ARROW_RADIUS, GIZMO_ARROW_RADIUS, GIZMO_ARROW_LENGTH, 10),
      makeMaterial(color),
    );
    const direction = new THREE.Vector3(key === 'x' ? 1 : 0, key === 'y' ? 1 : 0, key === 'z' ? 1 : 0);
    mesh.position.copy(direction).multiplyScalar(GIZMO_ARROW_LENGTH / 2);
    if (key === 'x') mesh.rotation.z = -Math.PI / 2;
    if (key === 'z') mesh.rotation.x = Math.PI / 2;
    mesh.name = `dd-gizmo-${key}`;
    mesh.userData.ddGizmoKey = key;
    return mesh;
  };

  const makeRotationRing = (handleKey) => {
    const radius = (GIZMO_ROTATION_RING_INNER + GIZMO_ROTATION_RING_OUTER) / 2;
    const thickness = (GIZMO_ROTATION_RING_OUTER - GIZMO_ROTATION_RING_INNER) / 2;
    const colors = { x: 0xff5a5f, y: 0x51d88a, z: 0x4aa3ff };
    const axis = handleKey.replace('rot-', '');
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, thickness, 8, 36), makeMaterial(colors[axis], 0.72));
    if (axis === 'x') ring.rotation.y = Math.PI / 2;
    if (axis === 'y') ring.rotation.x = Math.PI / 2;
    ring.name = `dd-gizmo-${handleKey}`;
    ring.userData.ddGizmoKey = handleKey;
    return ring;
  };

  const makeScaleHandle = (key) => {
    const colors = { x: 0xff5a5f, y: 0x51d88a, z: 0x4aa3ff };
    const materialColor = key === 'uniform' ? 0xffffff : colors[key];
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(GIZMO_SCALE_CUBE, GIZMO_SCALE_CUBE, GIZMO_SCALE_CUBE),
      makeMaterial(materialColor),
    );
    const offset = GIZMO_ARROW_LENGTH + GIZMO_SCALE_CUBE;
    if (key === 'uniform' || key === 'x') mesh.position.x = offset;
    if (key === 'y') mesh.position.y = offset;
    if (key === 'z') mesh.position.z = offset;
    mesh.name = `dd-gizmo-${key}`;
    mesh.userData.ddGizmoKey = key;
    return mesh;
  };

  const buildHandles = () => {
    const group = new THREE.Group();
    const translateGroup = new THREE.Group();
    [
      { key: 'x', color: 0xff5a5f },
      { key: 'y', color: 0x51d88a },
      { key: 'z', color: 0x4aa3ff },
    ].forEach((axis) => translateGroup.add(makeArrow(axis)));

    const rotateGroup = new THREE.Group();
    rotateGroup.add(makeRotationRing('rot-y'));

    const scaleGroup = new THREE.Group();
    ['uniform', 'x', 'y', 'z'].forEach((key) => scaleGroup.add(makeScaleHandle(key)));

    state.modes = { translate: translateGroup, rotate: rotateGroup, scale: scaleGroup };
    Object.values(state.modes).forEach((modeGroup) => {
      modeGroup.traverse((child) => { child.renderOrder = 999; });
      group.add(modeGroup);
    });
    applyModeVisibility();
    group.renderOrder = 999;
    return group;
  };

  function wrapAngle(value) {
    return Math.atan2(Math.sin(value), Math.cos(value));
  }

  function applyModeVisibility() {
    if (!state.group) return;
    Object.entries(state.modes).forEach(([mode, modeGroup]) => { modeGroup.visible = mode === state.mode; });
  }

  function payloadKind(targetObject) {
    return targetObject?.userData?.ddPayload?.kind || '';
  }

  function supportsRotate(targetObject) {
    return ['figure', 'prop'].includes(payloadKind(targetObject));
  }

  function supportsScale(targetObject) {
    return payloadKind(targetObject) === 'prop';
  }

  return Object.freeze({
    getGroup: () => state.group,
    getMode: () => state.mode,
    setMode(mode) {
      state.mode = GIZMO_MODES.includes(mode) ? mode : 'translate';
      applyModeVisibility();
      if (state.target) this.updateTarget(state.target);
      return state.mode;
    },
    attach({ scene, camera, domElement }) {
      if (!scene || state.group) return false;
      state.group = buildHandles();
      scene.add(state.group);
      state.group.visible = false;
      state.visible = false;
      return true;
    },
    updateTarget(targetObject) {
      if (!state.group || !targetObject) return false;
      state.target = targetObject;
      if ((state.mode === 'rotate' && supportsRotate(state.target) !== true)
        || (state.mode === 'scale' && supportsScale(state.target) !== true)) state.mode = 'translate';
      state.group.position.copy(targetObject.position);
      if (state.mode === 'rotate') state.group.quaternion.copy(targetObject.quaternion);
      else state.group.quaternion.identity();
      applyModeVisibility();
      state.group.visible = true;
      state.visible = true;
      return true;
    },
    hide() {
      if (!state.group) return;
      state.target = null;
      state.group.visible = false;
      state.visible = false;
    },
    dispose(scene) {
      if (!state.group) return;
      try { if (scene) scene.remove(state.group); } catch (e) {}
      state.group.traverse((object) => {
        if (object.geometry && typeof object.geometry.dispose === 'function') object.geometry.dispose();
        if (object.material && typeof object.material.dispose === 'function') object.material.dispose();
      });
      state.group = null;
      state.modes = {};
      state.target = null;
      state.visible = false;
    },
    isTarget(object) { return state.target === object; },
    hasTarget() { return Boolean(state.target); },
    startDrag(handleKey, screenPoint) {
      if (!state.target || !handleKey) return null;
      const allowed = {
        translate: ['x', 'y', 'z'],
        rotate: ['rot-y'],
        scale: ['uniform', 'x', 'y', 'z'],
      }[state.mode] || [];
      if (allowed.includes(handleKey) === false) return null;
      return {
        kind: 'gizmo',
        object: state.target,
        handleKey,
        start: {
          x: state.target.position.x,
          y: state.target.position.y,
          z: state.target.position.z,
          rotX: state.target.rotation.x || 0,
          rotY: state.target.rotation.y || 0,
          rotZ: state.target.rotation.z || 0,
          scaleX: state.target.scale.x,
          scaleY: state.target.scale.y,
          scaleZ: state.target.scale.z,
        },
        rotY: state.target.rotation.y || 0,
        scale: { ...state.target.scale },
        screen: { ...screenPoint },
      };
    },
    moveDrag(dragState, deltaScreen, camera) {
      if (!dragState || dragState.kind !== 'gizmo' || !state.target || !camera || !THREE.Vector3.prototype.project) return false;
      const o = state.target;
      if (['x', 'y', 'z'].includes(dragState.handleKey)) {
        const worldAxis = new THREE.Vector3(
          dragState.handleKey === 'x' ? 1 : 0,
          dragState.handleKey === 'y' ? 1 : 0,
          dragState.handleKey === 'z' ? 1 : 0,
        ).applyQuaternion(o.quaternion).normalize();
        const startWorld = o.getWorldPosition(new THREE.Vector3());
        const screenFrom = startWorld.clone().project(camera);
        const screenTo = startWorld.clone().addScaledVector(worldAxis, 0.5).project(camera);
        const sx = screenTo.x - screenFrom.x;
        const sy = screenTo.y - screenFrom.y;
        const denominator = sx * sx + sy * sy;
        if (denominator <= 1e-10) return false;
        const amount = ((deltaScreen.dx * sx - deltaScreen.dz * sy) / denominator) * 0.5;
        o.position.set(dragState.start.x, dragState.start.y, dragState.start.z).addScaledVector(worldAxis, amount);
        this.updateTarget(o);
        return true;
      }
      if (dragState.handleKey === 'rot-y') {
        o.rotation.y = wrapAngle(dragState.start.rotY + deltaScreen.dx * 0.008);
        this.updateTarget(o);
        return true;
      }
      if (['uniform', 'x', 'y', 'z'].includes(dragState.handleKey)) {
        const factor = Math.exp(deltaScreen.dx * 0.006);
        const nextScale = {
          x: dragState.start.scaleX,
          y: dragState.start.scaleY,
          z: dragState.start.scaleZ,
        };
        if (dragState.handleKey === 'uniform') {
          nextScale.x *= factor;
          nextScale.y *= factor;
          nextScale.z *= factor;
        } else nextScale[dragState.handleKey] *= factor;
        o.scale.set(
          Math.max(GIZMO_MIN_SCALE, nextScale.x),
          Math.max(GIZMO_MIN_SCALE, nextScale.y),
          Math.max(GIZMO_MIN_SCALE, nextScale.z),
        );
        return true;
      }
      return false;
    },
    raycastHandles(raycaster, camera, pointer) {
      if (!state.group || !state.group.visible || !camera) return [];
      const activeHandles = (state.modes[state.mode] || { children: [] }).children;
      const ndc = pointer && Number.isFinite(pointer.x) && Number.isFinite(pointer.y)
        ? pointer
        : { x: 0, y: 0 };
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObjects(activeHandles, true).map((hit) => {
        let node = hit.object;
        while (node && node.userData.ddGizmoKey === undefined && node.parent) node = node.parent;
        return node && node.userData.ddGizmoKey ? { handleKey: node.userData.ddGizmoKey, point: hit.point } : null;
      }).filter(Boolean);
    },
  });
}
