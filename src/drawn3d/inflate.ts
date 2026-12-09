// "Inflate" a flat drawing into a puffy 3D shape (the idea behind sketch-to-3D tools like Monster Mash).
// Input: an alpha mask on a grid. Output: a closed mesh (front dome + flatter back) with UVs for the artwork.
// Pure maths, no three.js, so it is unit tested.

export interface Mask { w: number; h: number; inside: Uint8Array } // w*h cells, 1 = drawing
export interface InflatedMesh {
  positions: Float32Array; // x, y, z per vertex. x,y in cell units (0..w, 0..h, y down), z in cell units
  uvs: Float32Array;
  indices: Uint32Array;
  heights: Float32Array;   // front height per grid vertex ((w+1)*(h+1)), for placing parts on the surface
  maxHeight: number;
}

/** Two-pass chamfer distance (cells) from each inside cell to the outside. */
export function distanceField({ w, h, inside }: Mask): Float32Array {
  const INF = 1e9, d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = inside[i] ? INF : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!d[i]) continue;
    d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    if (!d[i]) continue;
    d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414);
  }
  return d;
}

/**
 * Builds the mesh. `depth` = peak height as a fraction of the shape's thickest half-width
 * (1 = round like a ball, 0.3 = a puffy cushion). `back` = how deep the back is relative to the front.
 */
export function inflate(mask: Mask, depth = 0.6, back = 0.45): InflatedMesh {
  const { w, h, inside } = mask;
  const dist = distanceField(mask);
  let maxD = 0;
  for (const v of dist) if (v > maxD) maxD = v;
  maxD = Math.max(maxD, 1);
  // Circular profile: steep at the outline, flat on top, like a pillow.
  const cellH = (i: number) => {
    if (!inside[i]) return 0;
    const t = Math.min(1, dist[i] / maxD);
    return Math.sqrt(1 - (1 - t) * (1 - t)) * maxD * depth;
  };

  // Smooth the height field (box blur inside the shape) so the surface reads as soft, not terraced.
  let cellHeights = new Float32Array(w * h);
  for (let i = 0; i < cellHeights.length; i++) cellHeights[i] = cellH(i);
  for (let pass = 0; pass < 3; pass++) {
    const next = new Float32Array(cellHeights.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!inside[i]) continue;
      let sum = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) { n++; continue; }
        sum += cellHeights[yy * w + xx]; n++;
      }
      next[i] = sum / n;
    }
    cellHeights = next;
  }

  const VW = w + 1, VH = h + 1;
  const heights = new Float32Array(VW * VH);
  const used = new Uint8Array(VW * VH);
  for (let vy = 0; vy < VH; vy++) for (let vx = 0; vx < VW; vx++) {
    let sum = 0, n = 0, edge = false;
    for (const [cx, cy] of [[vx - 1, vy - 1], [vx, vy - 1], [vx - 1, vy], [vx, vy]]) {
      const inGrid = cx >= 0 && cy >= 0 && cx < w && cy < h;
      const c = inGrid ? cy * w + cx : -1;
      if (inGrid && inside[c]) { sum += cellHeights[c]; n++; used[vy * VW + vx] = 1; } else edge = true;
    }
    heights[vy * VW + vx] = edge || !n ? 0 : sum / n; // outline vertices sit at z = 0 so front and back meet
  }

  // Front and back share x/y; index remap keeps only used vertices.
  const remap = new Int32Array(VW * VH).fill(-1);
  let count = 0;
  for (let i = 0; i < used.length; i++) if (used[i]) remap[i] = count++;
  const positions = new Float32Array(count * 2 * 3), uvs = new Float32Array(count * 2 * 2);
  for (let vy = 0; vy < VH; vy++) for (let vx = 0; vx < VW; vx++) {
    const g = vy * VW + vx, r = remap[g];
    if (r < 0) continue;
    for (const side of [0, 1]) {
      const k = r + side * count;
      positions.set([vx, vy, side ? -heights[g] * back : heights[g]], k * 3);
      uvs.set([vx / w, 1 - vy / h], k * 2);
    }
  }

  const idx: number[] = [];
  for (let cy = 0; cy < h; cy++) for (let cx = 0; cx < w; cx++) {
    if (!inside[cy * w + cx]) continue;
    const a = remap[cy * VW + cx], b = remap[cy * VW + cx + 1], c = remap[(cy + 1) * VW + cx], d = remap[(cy + 1) * VW + cx + 1];
    // y is down in grid space; world flips y, so this winding faces +z after the flip.
    idx.push(a, c, b, b, c, d);
    idx.push(a + count, b + count, c + count, b + count, d + count, c + count);
  }

  let maxHeight = 0;
  for (const v of heights) if (v > maxHeight) maxHeight = v;
  return { positions, uvs, indices: new Uint32Array(idx), heights, maxHeight };
}

/** Front height (cell units) at a point given in cell coordinates, bilinear. */
export function heightAt(m: InflatedMesh, w: number, x: number, y: number): number {
  const VW = w + 1, VH = m.heights.length / VW;
  const fx = Math.min(Math.max(x, 0), VW - 1.001), fy = Math.min(Math.max(y, 0), VH - 1.001);
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const H = (xx: number, yy: number) => m.heights[yy * VW + xx];
  return (H(x0, y0) * (1 - tx) + H(x0 + 1, y0) * tx) * (1 - ty) + (H(x0, y0 + 1) * (1 - tx) + H(x0 + 1, y0 + 1) * tx) * ty;
}
