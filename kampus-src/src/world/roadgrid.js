// "Is this point on a road?" — road centrelines bucketed in 16 m cells. Used wherever
// something is placed or painted near roads: kerbs, drains, posts, lamps, pillars, bays.
export class RoadGrid {
  constructor(ways = []) { this.g = new Map(); ways.forEach((r) => this.add(r)); }
  add(r) {
    const hw = r.w / 2;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i];
      const seg = [ax, az, bx, bz, hw, r];
      // 3 m wider than the way, so tests with a margin up to 3 m find it too
      for (let x = Math.floor((Math.min(ax, bx) - hw - 3) / 16); x <= Math.floor((Math.max(ax, bx) + hw + 3) / 16); x++)
        for (let z = Math.floor((Math.min(az, bz) - hw - 3) / 16); z <= Math.floor((Math.max(az, bz) + hw + 3) / 16); z++) {
          const k = x * 100003 + z;
          if (!this.g.has(k)) this.g.set(k, []);
          this.g.get(k).push(seg);
        }
    }
  }
  // within the surface of a way other than `self` (margin: metres beyond the edge, at most 3;
  // negative = inside). dir [x, z]: only count ways that cross this direction, not ones along it
  on(x, z, self = null, margin = -0.15, dir = null) {
    const l = this.g.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16));
    if (!l) return false;
    for (const [ax, az, bx, bz, hw, r] of l) {
      if (r === self) continue;
      const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
      if (dir && Math.abs(dx * dir[0] + dz * dir[1]) > 0.85 * Math.sqrt(L)) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < hw + margin) return true;
    }
    return false;
  }
}

// All drivable roads on the ground (call after planHighways, which marks the viaducts)
export function groundRoads(world) {
  return (world.groundRoads ??= new RoadGrid(world.roads.filter((r) => !r.elevated && !r.b && !r.u)));
}
