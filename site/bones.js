// Every fighter's skeleton in one shared picture [Dec 30, 2026]. Each used to be sent to the graphics chip by itself, about 25 times for every picture in a full arena, which costs an iPhone dearly. Now they go together, once.
import * as THREE from 'three';
const N = 16, ROWS = 80, W = N * 4, sheets = []; // bones in a row, rows on a sheet, dots across. A body takes 2 to 4 rows: hair has bones too
const was = THREE.ShaderChunk.skinning_pars_vertex, now = was.replace('int j = int( i ) * 4;', `int j = int( i ) * 4 + int( bindMatrixInverse[ 0 ][ 3 ] + .5 ) * ${W};`); if (now === was) throw Error('three.js has changed how it reads bones'); THREE.ShaderChunk.skinning_pars_vertex = now;
function sheet() { const data = new Float32Array(W * ROWS * 4), t = new THREE.DataTexture(data, W, ROWS, THREE.RGBAFormat, THREE.FloatType), s = { data, t, used: new Set() }; t.needsUpdate = true; sheets.push(s); return s; }
export class Bones extends THREE.Skeleton {
  constructor(bones) {
    super(bones); const n = Math.ceil(bones.length / N), fits = (s, r) => { for (let i = 0; i < n; i++) if (s.used.has(r + i)) return false; return r + n <= ROWS; }, find = s => { for (let r = 0; r + n <= ROWS; r++) if (fits(s, r)) return r; return -1; };
    let s = sheets.find(s => find(s) >= 0) || sheet(); const r = find(s); for (let i = 0; i < n; i++) s.used.add(r + i); Object.assign(this, { sheet: s, row: r, rows: n, boneMatrices: s.data.subarray(r * W * 4, (r + n) * W * 4), boneTexture: s.t });
  }
  dispose() { if (!this.sheet) return; for (let i = 0; i < this.rows; i++) this.sheet.used.delete(this.row + i); this.sheet = this.boneTexture = null; }
}
/* A skinned shape finds its row in a corner of a matrix that the sums never use. */
const SK = THREE.SkinnedMesh.prototype.updateMatrixWorld;
export function hang(mesh, sk) { mesh.bind(sk, new THREE.Matrix4()); { const row = sk.row; mesh.updateMatrixWorld = function (f) { SK.call(this, f); this.bindMatrixInverse.elements[3] = row; }; mesh.bindMatrixInverse.elements[3] = row; } }
