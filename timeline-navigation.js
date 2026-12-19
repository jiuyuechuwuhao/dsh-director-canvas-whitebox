const round3 = (value) => Number(Number(value || 0).toFixed(3));


export function lineSegmentIntersectsAABB(p1, p2, box) {
  const minX = Math.min(p1.x, p2.x);
  const maxX = Math.max(p1.x, p2.x);
  const minZ = Math.min(p1.z, p2.z);
  const maxZ = Math.max(p1.z, p2.z);


  if (maxX < box.minX || minX > box.maxX || maxZ < box.minZ || minZ > box.maxZ) {
    return false;
  }


  if ((p1.x >= box.minX && p1.x <= box.maxX && p1.z >= box.minZ && p1.z <= box.maxZ) ||
      (p2.x >= box.minX && p2.x <= box.maxX && p2.z >= box.minZ && p2.z <= box.maxZ)) {
    return true;
  }


  const edges = [
    [{ x: box.minX, z: box.minZ }, { x: box.maxX, z: box.minZ }],
    [{ x: box.maxX, z: box.minZ }, { x: box.maxX, z: box.maxZ }],
    [{ x: box.maxX, z: box.maxZ }, { x: box.minX, z: box.maxZ }],
    [{ x: box.minX, z: box.maxZ }, { x: box.minX, z: box.minZ }],
  ];

  for (const edge of edges) {
    if (linesIntersect(p1, p2, edge[0], edge[1])) return true;
  }

  return false;
}

function linesIntersect(a, b, c, d) {
  const ccw = (p1, p2, p3) => (p3.z - p1.z) * (p2.x - p1.x) > (p2.z - p1.z) * (p3.x - p1.x);
  return (ccw(a, c, d) !== ccw(b, c, d)) && (ccw(a, b, c) !== ccw(a, b, d));
}


export function solveSafeTrajectory(start, end, obstacles = [], actorRadius = 0.42) {
  const straightPathClear = !obstacles.some(box => lineSegmentIntersectsAABB(start, end, box));
  if (straightPathClear) {
    return [start, end];
  }


  const collidingBox = obstacles.find(box => lineSegmentIntersectsAABB(start, end, box));
  if (!collidingBox) return [start, end];

  const safeMargin = actorRadius + 0.25;


  const corners = [
    { x: collidingBox.minX - safeMargin, z: collidingBox.minZ - safeMargin },
    { x: collidingBox.maxX + safeMargin, z: collidingBox.minZ - safeMargin },
    { x: collidingBox.minX - safeMargin, z: collidingBox.maxZ + safeMargin },
    { x: collidingBox.maxX + safeMargin, z: collidingBox.maxZ + safeMargin },
  ];


  let bestCorner = null;
  let minTotalDist = Infinity;

  for (const corner of corners) {

    const leg1Clear = !lineSegmentIntersectsAABB(start, corner, collidingBox);
    const leg2Clear = !lineSegmentIntersectsAABB(corner, end, collidingBox);
    if (leg1Clear && leg2Clear) {
      const d1 = Math.hypot(corner.x - start.x, corner.z - start.z);
      const d2 = Math.hypot(end.x - corner.x, end.z - corner.z);
      const total = d1 + d2;
      if (total < minTotalDist) {
        minTotalDist = total;
        bestCorner = corner;
      }
    }
  }

  if (bestCorner) {
    return [start, { x: round3(bestCorner.x), y: 0, z: round3(bestCorner.z) }, end];
  }

  return [start, end];
}
