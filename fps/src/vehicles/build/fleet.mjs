// Step 1 of the parked fleet: reads the source models and writes a near and a far triangle level of each as JSON. See fleet.py.
// node fleet.mjs OUTDIR name=near:far=file.glb ...   (needs @gltf-transform/core, /extensions, /functions and meshoptimizer)
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { weld, simplify, dequantize } from '@gltf-transform/functions'; import { MeshoptSimplifier, MeshoptDecoder } from 'meshoptimizer'; import fs from 'node:fs';
await MeshoptSimplifier.ready; await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), [out, ...jobs] = process.argv.slice(2);
for (const j of jobs) {
  const [name, sizes, file] = j.split('='), r = {};
  for (const [k, n] of [['near', +sizes.split(':')[0]], ['far', +sizes.split(':')[1]]]) {
    const d = await io.read(file); await d.transform(dequantize(), weld()); const p = d.getRoot().listMeshes()[0].listPrimitives()[0], have = p.getIndices().getCount() / 3; await d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, n / have), error: k === 'near' ? .006 : .04, lockBorder: false }));
    const q = d.getRoot().listMeshes()[0].listPrimitives()[0], a = (s) => [...q.getAttribute(s).getArray()].map((v) => +v.toFixed(6)), m = d.getRoot().listNodes().find((x) => x.getMesh()).getWorldMatrix(); r[k] = { pos: a('POSITION'), nrm: a('NORMAL'), uv: a('TEXCOORD_0'), idx: [...q.getIndices().getArray()], m }; console.log(name, k, have, '->', r[k].idx.length / 3, 'tris', r[k].pos.length / 3, 'verts');
  }
  fs.writeFileSync(`${out}/${name}.json`, JSON.stringify(r));
}
