import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Raw source files stay outside the repository: they are ~140 MB and rebuildable. */
export const cacheDir = () => process.argv.slice(2).find((a) => !a.startsWith('--')) || process.env.BP3D_CACHE || join(tmpdir(), 'human3d-bodyparts3d');
