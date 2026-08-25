#!/usr/bin/env node
/**
 * Pre-generate gzip and brotli siblings for the static text assets in
 * public/build so the HTTP server can serve them without compressing on the
 * fly. Only files that compress meaningfully are kept; already-compressed
 * binary formats (fonts, images) are skipped.
 *
 * Usage: node scripts/build/precompress-assets.mjs [dir]
 */
import { promises as fs } from 'node:fs';
import { cpus } from 'node:os';
import { extname, join } from 'node:path';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { promisify } from 'node:util';

const gzipAsync = promisify(gzip);
const brotliAsync = promisify(brotliCompress);

const root = process.argv[2] || 'public/build';
// .map files are only fetched by devtools; gzip them but skip the far more
// expensive brotli pass.
const brotliExts = new Set(['.js', '.css', '.svg', '.json', '.html', '.txt']);
const gzipExts = new Set([...brotliExts, '.map']);
const MIN_SIZE = 1024;

async function* walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(path);
    } else {
      yield path;
    }
  }
}

async function compressFile(path) {
  const ext = extname(path);
  if (!gzipExts.has(ext)) {
    return { gz: 0, br: 0 };
  }
  const source = await fs.readFile(path);
  if (source.length < MIN_SIZE) {
    return { gz: 0, br: 0 };
  }
  const result = { gz: 0, br: 0 };
  const gz = await gzipAsync(source, { level: constants.Z_BEST_COMPRESSION });
  if (gz.length < source.length) {
    await fs.writeFile(path + '.gz', gz);
    result.gz = 1;
  }
  if (brotliExts.has(ext)) {
    const br = await brotliAsync(source, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: 11,
        [constants.BROTLI_PARAM_SIZE_HINT]: source.length,
      },
    });
    if (br.length < source.length) {
      await fs.writeFile(path + '.br', br);
      result.br = 1;
    }
  }
  return result;
}

const files = [];
for await (const path of walk(root)) {
  if (!path.endsWith('.gz') && !path.endsWith('.br')) {
    files.push(path);
  }
}

let gzCount = 0;
let brCount = 0;
const workers = Math.max(2, cpus().length);
let next = 0;
await Promise.all(
  Array.from({ length: workers }, async () => {
    while (next < files.length) {
      const path = files[next++];
      const { gz, br } = await compressFile(path);
      gzCount += gz;
      brCount += br;
    }
  })
);

console.log(`precompressed ${gzCount} gzip and ${brCount} brotli siblings under ${root}`);
