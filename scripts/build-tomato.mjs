/*
 * Builds assets/models/tomato.glb, the kitchen-timer tomato on the timer sheet.
 *   node scripts/build-tomato.mjs
 * Radius 1, front is +Z. Nodes: skin, band (turns on Y, minute m sits at m * 6
 * degrees), marks (child of band), calyx, stem, pointer, shadow. No textures:
 * the minute marks are geometry, so they stay sharp. Colours are set in the app.
 */
import { Buffer } from "node:buffer";
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// GLTFExporter is written for browsers.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    void blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onloadend?.();
    });
  }
};

const BAND_TOP = 0.09;
const BAND_BOTTOM = -0.385;
const bandR = (y) => 1.022 * Math.sqrt(1 - y * y);
const onBand = (angle, y, lift = 0.006) => {
  const r = bandR(y) + lift;
  return [r * Math.sin(angle), y, r * Math.cos(angle)];
};

/** Surface of the tomato: a sphere with soft lobes and a dimple towards the top. */
function skinPoint(theta, phi) {
  const up = Math.max(0, Math.cos(theta));
  const lobes = 1 + 0.018 * up * Math.sin(theta) * Math.cos(phi * 5);
  const dimple = 0.17 * Math.exp(-((theta / 0.34) ** 2));
  return new THREE.Vector3(
    lobes * Math.sin(theta) * Math.sin(phi),
    Math.cos(theta) - dimple,
    lobes * Math.sin(theta) * Math.cos(phi),
  );
}

/** Rows x columns of points to an indexed mesh with smooth normals. */
function grid(rows, cols, point) {
  const pos = [];
  const index = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) pos.push(...point(i / rows, j / cols));
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + cols + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  // Welding closes the seam, so the normals are smooth across it.
  const welded = mergeVertices(g, 1e-4);
  welded.computeVertexNormals();
  return welded;
}

const skin = grid(22, 40, (u, v) => skinPoint(u * Math.PI, v * 2 * Math.PI).toArray());

const band = grid(5, 60, (u, v) => {
  // The first and last rows tuck under the skin, which gives the ring its edge.
  const y = BAND_TOP + (BAND_BOTTOM - BAND_TOP) * Math.min(1, Math.max(0, (u * 5 - 1) / 3));
  const r = u === 0 || u === 1 ? 0.97 * Math.sqrt(1 - y * y) : bandR(y);
  const a = v * 2 * Math.PI;
  return [r * Math.sin(a), y, r * Math.cos(a)];
});

/** Unlit triangles: no normals needed. */
function flat(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return mergeVertices(g, 1e-5);
}

const ttf = readFileSync(new URL("../node_modules/@expo-google-fonts/lato/900Black/Lato_900Black.ttf", import.meta.url));

/**
 * Digit outlines straight from the font file (three's TTFLoader loads its parser
 * from a remote URL). Lato's digits are simple glyphs: closed quadratic contours.
 */
const table = (tag) => {
  for (let i = 0; i < ttf.readUInt16BE(4); i++) {
    const at = 12 + i * 16;
    if (ttf.toString("latin1", at, at + 4) === tag) return ttf.readUInt32BE(at + 8);
  }
  throw new Error(`No ${tag} table`);
};
const UNITS = ttf.readUInt16BE(table("head") + 18);
const LONG_LOCA = ttf.readInt16BE(table("head") + 50) === 1;

function glyphIndex(code) {
  const cmap = table("cmap");
  for (let i = 0; i < ttf.readUInt16BE(cmap + 2); i++) {
    const t = cmap + ttf.readUInt32BE(cmap + 4 + i * 8 + 4);
    if (ttf.readUInt16BE(t) !== 4) continue;
    const segs = ttf.readUInt16BE(t + 6);
    for (let k = 0; k < segs; k += 2) {
      if (ttf.readUInt16BE(t + 14 + k) < code) continue;
      const start = ttf.readUInt16BE(t + 16 + segs + k);
      if (start > code) break;
      const delta = ttf.readUInt16BE(t + 16 + 2 * segs + k);
      const at = t + 16 + 3 * segs + k;
      const offset = ttf.readUInt16BE(at);
      return offset === 0 ? (code + delta) & 0xffff : (ttf.readUInt16BE(at + offset + (code - start) * 2) + delta) & 0xffff;
    }
  }
  throw new Error("Digit not in font");
}

function glyph(code) {
  const id = glyphIndex(code);
  const loca = table("loca");
  let p = table("glyf") + (LONG_LOCA ? ttf.readUInt32BE(loca + id * 4) : ttf.readUInt16BE(loca + id * 2) * 2);
  const hmtx = table("hmtx");
  const metrics = ttf.readUInt16BE(table("hhea") + 34);
  const advance = ttf.readUInt16BE(hmtx + Math.min(id, metrics - 1) * 4) / UNITS;
  const contours = ttf.readInt16BE(p);
  if (contours < 1) throw new Error("Expected a simple glyph");
  p += 10;
  const ends = Array.from({ length: contours }, (_, i) => ttf.readUInt16BE(p + i * 2));
  p += contours * 2;
  p += 2 + ttf.readUInt16BE(p);
  const count = ends.at(-1) + 1;
  const flags = [];
  while (flags.length < count) {
    const f = ttf[p++];
    flags.push(f);
    if (f & 8) for (let n = ttf[p++]; n > 0; n--) flags.push(f);
  }
  const axis = (short, same) => {
    let v = 0;
    return flags.map((f) => {
      if (f & short) v += f & same ? ttf[p++] : -ttf[p++];
      else if (!(f & same)) {
        v += ttf.readInt16BE(p);
        p += 2;
      }
      return v / UNITS;
    });
  };
  const xs = axis(2, 16);
  const ys = axis(4, 32);
  let from = 0;
  const paths = ends.map((end) => {
    const pts = [];
    for (let i = from; i <= end; i++) pts.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
    from = end + 1;
    return pts;
  });
  return { advance, paths };
}

/** Shapes for a number, with its baseline at 0 and the left edge at 0. */
function numberShapes(text, size) {
  const path = new THREE.ShapePath();
  let x = 0;
  for (const ch of text) {
    const g = glyph(ch.charCodeAt(0));
    const at = (q) => [(x + q.x) * size, q.y * size];
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });
    for (const pts of g.paths) {
      const n = pts.length;
      const first = pts.findIndex((q) => q.on);
      path.moveTo(...at(pts[first]));
      for (let i = 1; i <= n; i++) {
        const q = pts[(first + i) % n];
        if (q.on) {
          path.lineTo(...at(q));
          continue;
        }
        const next = pts[(first + i + 1) % n];
        path.quadraticCurveTo(...at(q), ...at(next.on ? next : mid(q, next)));
        if (next.on) i++;
      }
    }
    x += g.advance;
  }
  return path.toShapes();
}

const marks = [];
for (let m = 0; m < 60; m++) {
  const major = m % 5 === 0;
  const a = (m * Math.PI) / 30;
  const w = major ? 0.017 : 0.01;
  const y1 = BAND_TOP - 0.03;
  const y2 = y1 - (major ? 0.15 : 0.085);
  const [p, q, r, s] = [onBand(a - w, y1), onBand(a - w, y2), onBand(a + w, y2), onBand(a + w, y1)];
  marks.push(flat([...p, ...q, ...r, ...p, ...r, ...s]));
  if (!major) continue;
  const label = new THREE.ShapeGeometry(numberShapes(String(m), 0.165), 2).toNonIndexed();
  label.computeBoundingBox();
  const mid = (label.boundingBox.min.x + label.boundingBox.max.x) / 2;
  const src = label.getAttribute("position");
  const out = [];
  for (let i = 0; i < src.count; i++) out.push(...onBand(a + (src.getX(i) - mid) / bandR(-0.25), -0.325 + src.getY(i)));
  marks.push(flat(out));
}

/** Five pointed leaves lying on the skin, tips lifted. */
const leaves = [];
for (let k = 0; k < 5; k++) {
  const dir = (k / 5) * 2 * Math.PI + 0.35;
  const reach = [0.98, 0.82, 0.92, 0.85, 0.95][k];
  leaves.push(
    grid(7, 4, (u, v) => {
      const width = 0.42 * Math.sin(Math.PI * Math.min(1, u * 0.72 + 0.28)) ** 1.2 * (1 - u ** 3);
      const side = (v - 0.5) * 2;
      const theta = 0.05 + u * reach;
      const p = skinPoint(theta, dir + (side * width * 0.5) / Math.max(0.16, Math.sin(theta)));
      const lift = 0.03 + 0.09 * u ** 3 + 0.03 * (1 - Math.abs(side)) * (1 - u);
      return p.multiplyScalar(1 + lift).toArray();
    }),
  );
}

const stemPath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0.8, 0),
  new THREE.Vector3(0.01, 0.98, 0),
  new THREE.Vector3(0.05, 1.12, 0.01),
  new THREE.Vector3(0.14, 1.25, 0.02),
]);
const stem = new THREE.TubeGeometry(stemPath, 10, 0.05, 8, false);
stem.deleteAttribute("uv");
const cap = new THREE.SphereGeometry(0.05, 8, 6).translate(0.14, 1.25, 0.02);
cap.deleteAttribute("uv");

const front = (x, y) => [x, y, Math.sqrt(1 - x * x - y * y) + 0.012];
const pointer = flat([...front(0, -0.44), ...front(-0.095, -0.6), ...front(0.095, -0.6)]);

/** Disc that fades out towards its edge (alpha per vertex). */
const RINGS = 5;
const SHADOW_R = 0.95;
const shadow = grid(RINGS, 32, (u, v) => [u * SHADOW_R * Math.sin(v * 2 * Math.PI), -1, u * SHADOW_R * Math.cos(v * 2 * Math.PI)]);
const sp = shadow.getAttribute("position");
const alpha = [];
for (let i = 0; i < sp.count; i++) {
  const d = Math.min(1, Math.hypot(sp.getX(i), sp.getZ(i)) / SHADOW_R);
  alpha.push(0, 0, 0, (1 - d) ** 1.2);
}
shadow.deleteAttribute("normal");
shadow.setAttribute("color", new THREE.Float32BufferAttribute(alpha, 4));

const mat = new THREE.MeshStandardMaterial();
const mesh = (name, geometry) => Object.assign(new THREE.Mesh(geometry, mat), { name });
const root = new THREE.Group();
const tomato = Object.assign(new THREE.Group(), { name: "tomato" });
const bandMesh = mesh("band", band);
bandMesh.add(mesh("marks", mergeGeometries(marks)));
const parts = [mesh("skin", skin), bandMesh, mesh("calyx", mergeGeometries(leaves)), mesh("stem", mergeGeometries([stem, cap])), mesh("pointer", pointer)];
tomato.add(...parts);
// Outside the tomato, so it stays still while the tomato sways.
root.add(tomato, mesh("shadow", shadow));

let triangles = 0;
root.traverse((o) => {
  if (o.isMesh) triangles += (o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3;
});
const glb = await new GLTFExporter().parseAsync(root, { binary: true });
writeFileSync(new URL("../assets/models/tomato.glb", import.meta.url), Buffer.from(glb));
console.log(`tomato.glb ${(glb.byteLength / 1024).toFixed(0)} KB, ${triangles} triangles`);
