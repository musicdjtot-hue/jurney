import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const tmpOutDir = path.join(rootDir, '.tmp-standalone');
const targetDir = path.join(rootDir, 'public', 'downloads');
const targetFile = path.join(targetDir, 'cyber_horizon.html');
const apkZipTargetFile = path.join(targetDir, 'coruscant_horizon_android17_apk.zip');
const facePhotoPath = path.join(rootDir, 'public', 'assets', 'aistudio', 'IMG_20251108_1404042_3246a7c8.jpg');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function collectFilesRecursive(dir, baseDir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(full, baseDir));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      results.push({ path: rel, data: new Uint8Array(fs.readFileSync(full)) });
    }
  }
  return results;
}

function buildZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = Buffer.from(entry.path, 'utf8');
    const data = entry.data;
    const crc = crc32(data);

    const localHeader = Buffer.alloc(30 + nameBytes.length);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5421, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localHeader.writeUInt16LE(0, 28);
    nameBytes.copy(localHeader, 30);

    localParts.push(localHeader, Buffer.from(data));

    const centralHeader = Buffer.alloc(46 + nameBytes.length);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    nameBytes.copy(centralHeader, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralBuffer = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuffer.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuffer, eocd]);
}

function stubPwaRegisterPlugin() {
  return {
    name: 'stub-pwa-register',
    resolveId(id) {
      if (id === 'virtual:pwa-register') {
        return '\0virtual:pwa-register';
      }
      return null;
    },
    load(id) {
      if (id === '\0virtual:pwa-register') {
        return 'export function registerSW() { return () => {}; }';
      }
      return null;
    },
  };
}

async function main() {
  await build({
    configFile: false,
    root: rootDir,
    base: './',
    publicDir: false,
    logLevel: 'warn',
    plugins: [
      stubPwaRegisterPlugin(),
      react(),
      tailwindcss(),
      viteSingleFile({ removeViteModuleLoader: true }),
    ],
    define: {
      'import.meta.env.VITE_STANDALONE_MODE': JSON.stringify('true'),
    },
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      outDir: tmpOutDir,
      emptyOutDir: true,
      assetsInlineLimit: 100 * 1024 * 1024,
      chunkSizeWarningLimit: 5000,
    },
  });

  const builtHtmlPath = path.join(tmpOutDir, 'index.html');
  let html = fs.readFileSync(builtHtmlPath, 'utf8');

  let faceDataUri = '';
  if (fs.existsSync(facePhotoPath)) {
    const base64 = fs.readFileSync(facePhotoPath).toString('base64');
    faceDataUri = `data:image/jpeg;base64,${base64}`;
  }

  const bootstrapScript = `<script>window.__CORUSCANT_STANDALONE__=true;${
    faceDataUri ? `window.__COMPANION_FACE_DATA_URI__=${JSON.stringify(faceDataUri)};` : ''
  }</script>`;

  html = html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    ${bootstrapScript}`);

  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(targetFile, html, 'utf8');

  const androidProjectDir = path.join(rootDir, 'android-apk');
  const androidAssetsDir = path.join(androidProjectDir, 'app', 'src', 'main', 'assets');
  if (fs.existsSync(path.join(androidProjectDir, 'app', 'src', 'main'))) {
    fs.mkdirSync(androidAssetsDir, { recursive: true });
    fs.writeFileSync(path.join(androidAssetsDir, 'index.html'), html, 'utf8');

    const entries = collectFilesRecursive(androidProjectDir, androidProjectDir);
    const zipBuffer = buildZipBuffer(entries);
    fs.writeFileSync(apkZipTargetFile, zipBuffer);
  }

  fs.rmSync(tmpOutDir, { recursive: true, force: true });

  const htmlKb = Math.round(fs.statSync(targetFile).size / 1024);
  const zipKb = fs.existsSync(apkZipTargetFile)
    ? Math.round(fs.statSync(apkZipTargetFile).size / 1024)
    : 0;
  console.log(
    `Built full standalone HTML (${htmlKb} KB) & Android APK ZIP (${zipKb} KB) -> public/downloads/`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
