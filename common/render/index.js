// API publique de common/render (contrat §7). Les autres dossiers n'importent QUE ce fichier.
export { createStreamer } from './streamer.js';
export { createRelevance } from './relevance.js';
export { warmCameraModes } from './warm.js';
export { createObjectPool } from './pool.js';
export { createInstanceBatch, mergeStatic } from './batch.js';
export { createLod } from './lod.js';
export { createSpatialGrid } from './grid.js';
export { disposeObject } from './dispose.js';
export { inspectScene, formatInspect } from './inspect.js';
export { batchRigidMeshes } from './rig.js';
export { createFarProxy } from './proxy.js';
export { shrinkNearCamera } from './near-shrink.js';
