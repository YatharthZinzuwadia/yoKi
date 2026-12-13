// Compress the raw cast GLBs (tools/cast/out) into public/models/cast: weld, quantise, meshopt.
//   node tools/cast/pack.mjs [name …]
// The film decodes them with three's MeshoptDecoder (src/gl/parts/cast.ts).
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const IN = fileURLToPath(new URL('./out/', import.meta.url))
const OUT = fileURLToPath(new URL('../../public/models/cast/', import.meta.url))
mkdirSync(OUT, { recursive: true })
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const only = process.argv.slice(2)
for (const f of readdirSync(IN).filter((f) => f.endsWith('.glb') && (!only.length || only.includes(f.slice(0, -4))))) {
  const doc = await io.read(IN + f)
  // keepUniqueNames: the empty materials differ only by name, and the name is what the film reads
  // keepAttributes: the film's materials need UVs and colours although the GLB's empty ones don't
  await doc.transform(dedup({ keepUniqueNames: true }), prune({ keepAttributes: true, keepLeaves: true }), weld(), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 10 }))
  await io.write(OUT + f, doc)
  console.log(f, (statSync(IN + f).size / 1024) | 0, 'KB →', (statSync(OUT + f).size / 1024) | 0, 'KB')
}
