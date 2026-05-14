import { build } from 'esbuild';
import { rmSync, mkdirSync } from 'node:fs';

const outdir = 'dist';

rmSync(outdir, { recursive: true, force: true });
mkdirSync(outdir, { recursive: true });

await build({
  entryPoints: ['src/main.ts'],
  outfile: `${outdir}/index.js`,
  bundle: true,
  minify: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  sourcemap: false,
  external: ['@aws-sdk/*'],
  tsconfig: 'tsconfig.json',
  logLevel: 'info',
});

console.log(`Build complete → ${outdir}/index.js`);
