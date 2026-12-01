#!/usr/bin/env node
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DOCS_DIR = path.resolve(__dirname, '..');

const DESKTOP_VIEWPORT = { width: 1440, height: 900 };
const MOBILE_VIEWPORT = { width: 390, height: 844 };

const M6_REQUIRED_SELECTORS = [
  '#btn-theme',
  '#toggle-expose-apt',
  '#toggle-expose-house',
  '#toggle-pipe-colours',
  '[data-preset="overview"]',
  '[data-preset="apartment"]',
  '[data-preset="house"]',
  '[data-preset="filtration"]',
  '[data-preset="vault"]',
  '[data-preset="microchip"]',
  '[data-preset="energy_centre"]',
  '#btn-diagram-2d',
  '#diagram-2d-overlay',
];

const TIER4_SCREENSHOTS = [
  'sim_preview_overview.png',
  'sim_preview_overview_light.png',
  'sim_preview_xray.png',
  'sim_preview_pipes_realistic.png',
  'sim_preview_apartment.png',
  'sim_preview_house.png',
  'sim_preview_filtration.png',
  'sim_preview_vault.png',
  'sim_preview_microchip.png',
  'sim_preview_diagram2d.png',
  'sim_preview_mobile.png',
];

let activeServerChild = null;
let activeBrowser = null;

function printUsage() {
  console.log(`RAKDA-USCI E2E Verification Suite

Usage:
  node docs/tests/e2e.mjs [options]

Options:
  --smoke            Run Tier 1 (Desktop 1440x900 & Mobile 390x844) + baseline Tier 2/3 checks.
                     Gracefully logs [SKIP - pending M6] for unimplemented M6 selectors. (Default)
  --all              Strict M7 verification mode: enforces all PROJECT.md DOM contracts,
                     Tiers 1-3 assertions, and captures/validates all 11 Tier 4 PNG screenshots.
  --out-dir <path>   Output directory for Tier 4 screenshots
                     (default: ${path.join(os.tmpdir(), 'rakda-e2e-screenshots')}).
  -h, --help         Show this help message and exit.
`);
}

function parseArgs(argv) {
  const opts = {
    mode: 'smoke',
    explicitMode: false,
    outDir: path.join(os.tmpdir(), 'rakda-e2e-screenshots'),
    explicitOutDir: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--smoke') {
      if (opts.explicitMode && opts.mode !== 'smoke') {
        throw new Error('Conflicting CLI flags: cannot specify both --smoke and --all');
      }
      opts.mode = 'smoke';
      opts.explicitMode = true;
    } else if (arg === '--all') {
      if (opts.explicitMode && opts.mode !== 'all') {
        throw new Error('Conflicting CLI flags: cannot specify both --smoke and --all');
      }
      opts.mode = 'all';
      opts.explicitMode = true;
    } else if (arg === '--out-dir') {
      const next = argv[i + 1];
      if (!next || !next.trim() || next.startsWith('-')) {
        throw new Error('--out-dir requires a directory path argument');
      }
      opts.outDir = path.resolve(next);
      opts.explicitOutDir = true;
      i++;
    } else if (arg.startsWith('--out-dir=')) {
      const val = arg.slice('--out-dir='.length);
      if (!val || !val.trim() || val.startsWith('-')) {
        throw new Error('--out-dir= requires a valid non-empty directory path');
      }
      opts.outDir = path.resolve(val);
      opts.explicitOutDir = true;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return opts;
}

function validateOutDir(outDir) {
  const withoutDrive = outDir.replace(/^[A-Za-z]:/, '');
  if (/[\0<>:"|?*]/.test(withoutDrive)) {
    throw new Error(`Invalid --out-dir path: ${outDir}`);
  }
  if (fs.existsSync(outDir)) {
    const st = fs.statSync(outDir);
    if (!st.isDirectory()) {
      throw new Error(`--out-dir path exists and is not a directory: ${outDir}`);
    }
    fs.accessSync(outDir, fs.constants.W_OK);
  } else {
    let probe = path.dirname(outDir);
    while (probe && !fs.existsSync(probe)) {
      const parent = path.dirname(probe);
      if (parent === probe) break;
      probe = parent;
    }
    if (!fs.existsSync(probe) || !fs.statSync(probe).isDirectory()) {
      throw new Error(`--out-dir parent path is not a directory: ${probe}`);
    }
    fs.mkdirSync(outDir, { recursive: true });
    fs.accessSync(outDir, fs.constants.W_OK);
  }
}

function cleanupSync() {
  if (activeServerChild && !activeServerChild.killed) {
    try {
      activeServerChild.kill('SIGTERM');
    } catch (_) {
      // ignore
    }
  }
}

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    cleanupSync();
    process.exit(130);
  });
}
process.on('exit', cleanupSync);

function sortByMtimeDesc(paths) {
  return paths
    .map((p) => {
      try {
        return { p, mtime: fs.statSync(p).mtimeMs };
      } catch (_) {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.mtime - a.mtime)
    .map((x) => x.p);
}

async function resolvePlaywright() {
  const tried = [];

  async function tryImportPath(entryPath, label) {
    if (!entryPath || !fs.existsSync(entryPath)) return null;
    tried.push(`${label}: ${entryPath}`);
    const mod = await import(pathToFileURL(entryPath).href);
    const pw = mod?.default?.chromium ? mod.default : mod;
    if (pw?.chromium?.launch) {
      console.log(`[PW] Loaded Playwright from ${label}: ${entryPath}`);
      return pw;
    }
    return null;
  }

  // 1. Explicit environment override
  if (process.env.PLAYWRIGHT_MODULE) {
    const envVal = process.env.PLAYWRIGHT_MODULE;
    if (fs.existsSync(envVal)) {
      const loaded = await tryImportPath(path.resolve(envVal), 'PLAYWRIGHT_MODULE');
      if (loaded) return loaded;
    } else {
      tried.push(`PLAYWRIGHT_MODULE (specifier): ${envVal}`);
      try {
        const mod = await import(envVal);
        const pw = mod?.default?.chromium ? mod.default : mod;
        if (pw?.chromium?.launch) return pw;
      } catch (_) {
        // continue
      }
    }
  }

  // 2. Standard ESM imports (respecting local node_modules or NODE_PATH)
  for (const pkg of ['playwright', 'playwright-core']) {
    tried.push(`import('${pkg}')`);
    try {
      const mod = await import(pkg);
      const pw = mod?.default?.chromium ? mod.default : mod;
      if (pw?.chromium?.launch) {
        console.log(`[PW] Loaded Playwright via bare import('${pkg}')`);
        return pw;
      }
    } catch (_) {
      // continue
    }
  }

  // 3. NODE_PATH entries
  if (process.env.NODE_PATH) {
    for (const dir of process.env.NODE_PATH.split(path.delimiter).filter(Boolean)) {
      for (const pkg of ['playwright', 'playwright-core']) {
        const candidate = path.join(dir, pkg, 'index.mjs');
        const loaded = await tryImportPath(candidate, `NODE_PATH/${pkg}`);
        if (loaded) return loaded;
      }
    }
  }

  // 4. Global npm root (%APPDATA%/npm/node_modules or /usr/local/lib/node_modules)
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const globalBases = [
    path.join(appData, 'npm', 'node_modules'),
    '/usr/local/lib/node_modules',
    '/usr/lib/node_modules',
  ];
  for (const base of globalBases) {
    for (const pkg of ['playwright', 'playwright-core']) {
      const loaded = await tryImportPath(path.join(base, pkg, 'index.mjs'), `global/${pkg}`);
      if (loaded) return loaded;
    }
  }

  // 5. NPX cache (%LOCALAPPDATA%/npm-cache/_npx/*/node_modules/{playwright,playwright-core}/index.mjs)
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const npxDirs = [
    path.join(localAppData, 'npm-cache', '_npx'),
    path.join(os.homedir(), '.npm', '_npx'),
  ];
  for (const npxRoot of npxDirs) {
    if (!fs.existsSync(npxRoot)) continue;
    let subdirs = [];
    try {
      subdirs = fs
        .readdirSync(npxRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => path.join(npxRoot, d.name));
    } catch (_) {
      continue;
    }
    for (const dir of sortByMtimeDesc(subdirs)) {
      for (const pkg of ['playwright', 'playwright-core']) {
        const loaded = await tryImportPath(
          path.join(dir, 'node_modules', pkg, 'index.mjs'),
          `npx-cache/${pkg}`
        );
        if (loaded) return loaded;
      }
    }
  }

  // 6. Playwright .links (%LOCALAPPDATA%/ms-playwright/.links/*/index.mjs)
  const msPwLinksDir = path.join(localAppData, 'ms-playwright', '.links');
  if (fs.existsSync(msPwLinksDir)) {
    let links = [];
    try {
      links = fs
        .readdirSync(msPwLinksDir)
        .map((name) => path.join(msPwLinksDir, name));
    } catch (_) {
      links = [];
    }
    for (const linkFile of sortByMtimeDesc(links)) {
      try {
        const targetDir = fs.readFileSync(linkFile, 'utf8').trim();
        const loaded = await tryImportPath(
          path.join(targetDir, 'index.mjs'),
          'ms-playwright/.links'
        );
        if (loaded) return loaded;
      } catch (_) {
        // continue
      }
    }
  }

  throw new Error(
    `Could not resolve Playwright or playwright-core.\nSearched:\n  - ${tried.join('\n  - ')}\nInstall with: npx playwright@latest --version (or set PLAYWRIGHT_MODULE)`
  );
}

function findMsPlaywrightExecutables() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    path.join(localAppData, 'ms-playwright'),
    path.join(os.homedir(), '.cache', 'ms-playwright'),
  ].filter(Boolean);

  const headlessShells = [];
  const chromiumBins = [];

  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    let entries = [];
    try {
      entries = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory());
    } catch (_) {
      continue;
    }
    // Sort highest revision descending
    entries.sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }));

    for (const dir of entries) {
      const base = path.join(root, dir.name);
      if (dir.name.startsWith('chromium_headless_shell-')) {
        const candidates = [
          path.join(base, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'),
          path.join(base, 'chrome-headless-shell-linux', 'chrome-headless-shell'),
          path.join(base, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell'),
          path.join(base, 'chrome-headless-shell-mac-x64', 'chrome-headless-shell'),
        ];
        for (const exe of candidates) {
          if (fs.existsSync(exe)) headlessShells.push({ label: dir.name, executablePath: exe });
        }
      } else if (dir.name.startsWith('chromium-')) {
        const candidates = [
          path.join(base, 'chrome-win64', 'chrome.exe'),
          path.join(base, 'chrome-linux', 'chrome'),
          path.join(base, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'),
          path.join(base, 'chrome-mac', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'),
        ];
        for (const exe of candidates) {
          if (fs.existsSync(exe)) chromiumBins.push({ label: dir.name, executablePath: exe });
        }
      }
    }
  }
  return { headlessShells, chromiumBins };
}

async function launchWebGLBrowser(pw) {
  const args = [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
  ];
  if (process.platform !== 'win32') {
    args.push('--no-sandbox');
  }

  const { headlessShells, chromiumBins } = findMsPlaywrightExecutables();
  const candidates = [
    ...headlessShells.map((x) => ({ label: x.label, opts: { executablePath: x.executablePath } })),
    ...chromiumBins.map((x) => ({ label: x.label, opts: { executablePath: x.executablePath } })),
    { label: "channel: 'chrome'", opts: { channel: 'chrome' } },
    { label: "channel: 'msedge'", opts: { channel: 'msedge' } },
  ];

  // Only include default launch if Playwright's own expected executable actually exists
  try {
    const defaultExe = pw.chromium.executablePath?.();
    if (defaultExe && fs.existsSync(defaultExe)) {
      candidates.push({ label: `default (${path.basename(defaultExe)})`, opts: {} });
    }
  } catch (_) {
    // ignore
  }

  const failures = [];
  for (const cand of candidates) {
    try {
      const browser = await pw.chromium.launch({
        headless: true,
        args,
        ...cand.opts,
      });
      console.log(`[BROWSER] Launched ${cand.label} with SwiftShader WebGL2`);
      return { browser, label: cand.label };
    } catch (err) {
      failures.push(`${cand.label}: ${err?.message?.split('\n')[0] || err}`);
    }
  }

  throw new Error(`Failed to launch any WebGL-capable Chromium browser:\n  - ${failures.join('\n  - ')}`);
}

function reserveFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

async function waitForHttpReady(url, child, timeoutMs = 6000) {
  const deadline = Date.now() + timeoutMs;
  let childExited = false;
  let exitInfo = '';
  const onExit = (code, signal) => {
    childExited = true;
    exitInfo = `code=${code}, signal=${signal}`;
  };
  child.once('exit', onExit);

  try {
    while (Date.now() < deadline) {
      if (childExited) {
        throw new Error(`serve.mjs exited prematurely (${exitInfo})`);
      }
      try {
        const res = await fetch(url);
        if (res.status === 200) {
          await res.arrayBuffer();
          return;
        }
      } catch (_) {
        // retry
      }
      await new Promise((r) => setTimeout(r, 60));
    }
    throw new Error(`Timed out waiting for ${url} to return HTTP 200`);
  } finally {
    child.removeListener('exit', onExit);
  }
}

async function stopChildProcess(child) {
  if (!child) return;
  if (child.exitCode !== null || child.signalCode !== null) {
    if (activeServerChild === child) activeServerChild = null;
    return;
  }
  await new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      if (activeServerChild === child) activeServerChild = null;
      resolve();
    };
    child.once('exit', done);
    try {
      child.kill('SIGTERM');
    } catch (_) {
      done();
      return;
    }
    setTimeout(() => {
      if (!settled) {
        try {
          child.kill('SIGKILL');
        } catch (_) {
          // ignore
        }
        setTimeout(done, 150);
      }
    }, 1000).unref();
  });
}

async function startDocsServer(docsDir) {
  const serveScript = path.join(docsDir, 'serve.mjs');
  if (!fs.existsSync(serveScript)) {
    throw new Error(`Missing serve script: ${serveScript}`);
  }

  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const port = await reserveFreePort();
    const child = spawn(process.execPath, [serveScript, '--port', String(port)], {
      cwd: docsDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    activeServerChild = child;

    let stderrBuf = '';
    child.stderr?.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
    });

    const baseUrl = `http://127.0.0.1:${port}`;
    try {
      await waitForHttpReady(`${baseUrl}/`, child, 6000);
      console.log(`[SERVER] serve.mjs listening at ${baseUrl} (pid=${child.pid})`);
      return {
        port,
        baseUrl,
        stop: () => stopChildProcess(child),
      };
    } catch (err) {
      lastErr = new Error(`${err.message}${stderrBuf ? ` | stderr: ${stderrBuf.trim()}` : ''}`);
      await stopChildProcess(child);
    }
  }
  throw lastErr;
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngStats(pngBuffer) {
  assert.ok(Buffer.isBuffer(pngBuffer) && pngBuffer.length > 33, 'PNG buffer too small');
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(pngBuffer.subarray(0, 8).equals(sig), 'Invalid PNG file signature');

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlaceMethod = 0;
  const idatChunks = [];

  while (offset + 8 <= pngBuffer.length) {
    const len = pngBuffer.readUInt32BE(offset);
    const type = pngBuffer.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + len;
    if (dataEnd + 4 > pngBuffer.length) break;

    if (type === 'IHDR') {
      assert.ok(len >= 13, `Invalid IHDR chunk length: ${len}`);
      width = pngBuffer.readUInt32BE(dataStart);
      height = pngBuffer.readUInt32BE(dataStart + 4);
      bitDepth = pngBuffer[dataStart + 8];
      colorType = pngBuffer[dataStart + 9];
      interlaceMethod = pngBuffer[dataStart + 12];
    } else if (type === 'IDAT') {
      idatChunks.push(pngBuffer.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  assert.ok(width > 0 && height > 0, `Invalid PNG dimensions: ${width}x${height}`);
  assert.equal(bitDepth, 8, `Unsupported PNG bitDepth: ${bitDepth}`);
  assert.ok(colorType === 2 || colorType === 6, `Unsupported PNG colorType: ${colorType}`);
  assert.equal(interlaceMethod, 0, `Unsupported interlaced PNG (interlaceMethod=${interlaceMethod})`);
  assert.ok(idatChunks.length > 0, 'PNG contains no IDAT chunks');

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const expectedLen = height * (1 + stride);
  assert.ok(raw.length >= expectedLen, `Inflated PNG data truncated (${raw.length} < ${expectedLen})`);

  const pixels = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const rowIn = y * (1 + stride);
    const filter = raw[rowIn];
    const rowOut = y * stride;
    const prevOut = (y - 1) * stride;

    for (let x = 0; x < stride; x++) {
      const val = raw[rowIn + 1 + x];
      const a = x >= bpp ? pixels[rowOut + x - bpp] : 0;
      const b = y > 0 ? pixels[prevOut + x] : 0;
      const c = y > 0 && x >= bpp ? pixels[prevOut + x - bpp] : 0;

      let recon = val;
      if (filter === 1) recon = (val + a) & 0xff;
      else if (filter === 2) recon = (val + b) & 0xff;
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paethPredictor(a, b, c)) & 0xff;
      else if (filter !== 0) throw new Error(`Unsupported PNG filter type: ${filter}`);

      pixels[rowOut + x] = recon;
    }
  }

  const grid = 48;
  const distinct = new Set();
  const samples = [];
  let minR = 255, maxR = 0;
  let minG = 255, maxG = 0;
  let minB = 255, maxB = 0;
  let sumR = 0, sumG = 0, sumB = 0;
  let nonZeroAlphaCount = 0;

  for (let gy = 0; gy < grid; gy++) {
    const py = Math.min(height - 1, Math.floor(((gy + 0.5) / grid) * height));
    for (let gx = 0; gx < grid; gx++) {
      const px = Math.min(width - 1, Math.floor(((gx + 0.5) / grid) * width));
      const idx = py * stride + px * bpp;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      const a = colorType === 6 ? pixels[idx + 3] : 255;

      if (a > 0) {
        nonZeroAlphaCount++;
        distinct.add((r << 16) | (g << 8) | b);
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (g < minG) minG = g;
        if (g > maxG) maxG = g;
        if (b < minB) minB = b;
        if (b > maxB) maxB = b;
      }

      const effR = colorType === 6 ? Math.round((r * a) / 255) : r;
      const effG = colorType === 6 ? Math.round((g * a) / 255) : g;
      const effB = colorType === 6 ? Math.round((b * a) / 255) : b;
      samples.push([effR, effG, effB]);
      sumR += effR;
      sumG += effG;
      sumB += effB;
    }
  }

  const count = samples.length;
  const channelSpread =
    nonZeroAlphaCount > 0 ? Math.max(maxR - minR, maxG - minG, maxB - minB) : 0;
  return {
    width,
    height,
    bytes: pngBuffer.length,
    distinctRgbCount: nonZeroAlphaCount > 0 ? distinct.size : 0,
    channelSpread,
    nonZeroAlphaCount,
    meanRgb: [sumR / count, sumG / count, sumB / count],
    samples,
  };
}

function comparePngSamples(a, b) {
  assert.equal(a.samples.length, b.samples.length, 'PNG sample grid lengths must match');
  let totalDiff = 0;
  for (let i = 0; i < a.samples.length; i++) {
    totalDiff +=
      Math.abs(a.samples[i][0] - b.samples[i][0]) +
      Math.abs(a.samples[i][1] - b.samples[i][1]) +
      Math.abs(a.samples[i][2] - b.samples[i][2]);
  }
  return totalDiff / (a.samples.length * 3);
}

async function createInstrumentedContext(browser, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });

  await context.addInitScript(() => {
    window.__RAKDA_WEBGL_ERRORS__ = [];

    const origGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, attrs) {
      const ctx = origGetContext.call(this, type, attrs);
      if (ctx && (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl')) {
        if (!this.__rakdaContextLostHooked) {
          this.__rakdaContextLostHooked = true;
          this.addEventListener('webglcontextlost', () => {
            window.__RAKDA_WEBGL_ERRORS__.push('webglcontextlost event fired');
          });
        }
      }
      return ctx;
    };

    function instrumentWebGLProto(Proto, label) {
      if (!Proto || Proto.__rakdaInstrumented) return;
      Proto.__rakdaInstrumented = true;

      const origCompile = Proto.compileShader;
      if (origCompile) {
        Proto.compileShader = function (shader) {
          const res = origCompile.call(this, shader);
          try {
            if (shader && !this.getShaderParameter(shader, this.COMPILE_STATUS)) {
              const log = this.getShaderInfoLog(shader) || 'Unknown shader compile error';
              window.__RAKDA_WEBGL_ERRORS__.push(`${label}.compileShader failed: ${log}`);
            }
          } catch (err) {
            window.__RAKDA_WEBGL_ERRORS__.push(`${label}.compileShader check threw: ${err}`);
          }
          return res;
        };
      }

      const origLink = Proto.linkProgram;
      if (origLink) {
        Proto.linkProgram = function (program) {
          const res = origLink.call(this, program);
          try {
            if (program && !this.getProgramParameter(program, this.LINK_STATUS)) {
              const log = this.getProgramInfoLog(program) || 'Unknown program link error';
              window.__RAKDA_WEBGL_ERRORS__.push(`${label}.linkProgram failed: ${log}`);
            }
          } catch (err) {
            window.__RAKDA_WEBGL_ERRORS__.push(`${label}.linkProgram check threw: ${err}`);
          }
          return res;
        };
      }
    }

    if (typeof WebGL2RenderingContext !== 'undefined') {
      instrumentWebGLProto(WebGL2RenderingContext.prototype, 'WebGL2');
    }
    if (typeof WebGLRenderingContext !== 'undefined') {
      instrumentWebGLProto(WebGLRenderingContext.prototype, 'WebGL1');
    }
  });

  const page = await context.newPage();
  const tracker = {
    consoleErrors: [],
    webglConsoleWarnings: [],
    pageErrors: [],
    requestFailures: [],
    badResponses: [],
  };

  page.on('console', (msg) => {
    const type = msg.type();
    const text = msg.text();
    if (type === 'error') {
      tracker.consoleErrors.push(text);
    } else if (
      /THREE\.WebGLProgram|Shader Error|WebGL:\s*INVALID_|GL_INVALID_|webglcontextlost/i.test(text)
    ) {
      tracker.webglConsoleWarnings.push(`[${type}] ${text}`);
    }
  });

  page.on('pageerror', (err) => {
    tracker.pageErrors.push(err?.stack || err?.message || String(err));
  });

  page.on('requestfailed', (req) => {
    const url = req.url();
    const errText = req.failure()?.errorText || 'requestfailed';
    if (errText === 'net::ERR_ABORTED') return;
    if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost') || url.includes('cdn.jsdelivr.net')) {
      tracker.requestFailures.push(`${url} (${errText})`);
    }
  });

  page.on('response', (res) => {
    const status = res.status();
    const url = res.url();
    if (status >= 400 && (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost') || url.includes('cdn.jsdelivr.net'))) {
      tracker.badResponses.push(`${status} ${url}`);
    }
  });

  return { context, page, tracker };
}

async function assertNoPageErrors(page, tracker, contextLabel) {
  const webglInitErrors = await page.evaluate(() => window.__RAKDA_WEBGL_ERRORS__ || []);
  assert.deepEqual(
    tracker.consoleErrors,
    [],
    `[${contextLabel}] Console errors detected: ${JSON.stringify(tracker.consoleErrors)}`
  );
  assert.deepEqual(
    tracker.webglConsoleWarnings,
    [],
    `[${contextLabel}] WebGL shader/runtime warnings detected: ${JSON.stringify(tracker.webglConsoleWarnings)}`
  );
  assert.deepEqual(
    tracker.pageErrors,
    [],
    `[${contextLabel}] Uncaught page errors detected: ${JSON.stringify(tracker.pageErrors)}`
  );
  assert.deepEqual(
    tracker.requestFailures,
    [],
    `[${contextLabel}] Network request failures: ${JSON.stringify(tracker.requestFailures)}`
  );
  assert.deepEqual(
    tracker.badResponses,
    [],
    `[${contextLabel}] HTTP >= 400 responses: ${JSON.stringify(tracker.badResponses)}`
  );
  assert.deepEqual(
    webglInitErrors,
    [],
    `[${contextLabel}] Instrumented WebGL shader/context errors: ${JSON.stringify(webglInitErrors)}`
  );
}

async function waitRafs(page, count = 2) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let left = n;
        function step() {
          if (--left <= 0) resolve();
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }),
    count
  );
}

async function verifyCanvasInRaf(page) {
  const res = await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const canvas = document.querySelector('#viewport canvas');
            if (!canvas) {
              resolve({ ok: false, reason: 'Missing #viewport canvas' });
              return;
            }
            const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
            if (!gl) {
              resolve({ ok: false, reason: 'No WebGL context on #viewport canvas' });
              return;
            }
            const isWebGL2 =
              typeof WebGL2RenderingContext !== 'undefined' &&
              gl instanceof WebGL2RenderingContext;
            const w = gl.drawingBufferWidth || canvas.width;
            const h = gl.drawingBufferHeight || canvas.height;
            if (w <= 0 || h <= 0) {
              resolve({ ok: false, reason: `Zero drawingBuffer ${w}x${h}` });
              return;
            }

            const pixel = new Uint8Array(4);
            const distinct = new Set();
            let minR = 255, maxR = 0;
            let minG = 255, maxG = 0;
            let minB = 255, maxB = 0;

            for (let gy = 0; gy < 5; gy++) {
              const py = Math.floor((0.1 + gy * 0.2) * (h - 1));
              for (let gx = 0; gx < 5; gx++) {
                const px = Math.floor((0.1 + gx * 0.2) * (w - 1));
                gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
                distinct.add((pixel[0] << 16) | (pixel[1] << 8) | pixel[2]);
                if (pixel[0] < minR) minR = pixel[0];
                if (pixel[0] > maxR) maxR = pixel[0];
                if (pixel[1] < minG) minG = pixel[1];
                if (pixel[1] > maxG) maxG = pixel[1];
                if (pixel[2] < minB) minB = pixel[2];
                if (pixel[2] > maxB) maxB = pixel[2];
              }
            }

            const channelSpread = Math.max(maxR - minR, maxG - minG, maxB - minB);
            resolve({
              ok: true,
              isWebGL2,
              width: w,
              height: h,
              distinctRgbCount: distinct.size,
              channelSpread,
            });
          });
        });
      })
  );

  assert.ok(res.ok, `in-rAF WebGL readPixels failed: ${res.reason}`);
  assert.ok(res.isWebGL2, 'Expected active WebGL2RenderingContext');
  assert.ok(
    res.distinctRgbCount >= 4 && res.channelSpread > 15,
    `Canvas appears blank/uniform via gl.readPixels: distinct=${res.distinctRgbCount}, spread=${res.channelSpread}`
  );
  return res;
}

async function captureAndVerifyCanvasPng(page) {
  const buf = await page.locator('#viewport canvas').screenshot({ type: 'png' });
  const stats = decodePngStats(buf);
  assert.ok(
    stats.distinctRgbCount >= 4 && stats.channelSpread > 15,
    `Canvas PNG appears blank/uniform: distinct=${stats.distinctRgbCount}, spread=${stats.channelSpread}`
  );
  return { buf, stats };
}

async function bootAndVerifyTier1(browser, baseUrl, viewport, label) {
  const { context, page, tracker } = await createInstrumentedContext(browser, viewport);
  try {
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.locator('#viewport canvas').waitFor({ state: 'visible', timeout: 25000 });
    await page.waitForFunction(
      () =>
        Boolean(window.__RAKDA_PERF__) &&
        window.__RAKDA_PERF__.calls > 0 &&
        window.__RAKDA_PERF__.triangles > 0,
      null,
      { timeout: 25000 }
    );
    await waitRafs(page, 3);

    const offlineVisible = await page.locator('#offline-banner').isVisible();
    const offlineHasHidden = await page
      .locator('#offline-banner')
      .evaluate((el) => el.classList.contains('hidden'));
    assert.ok(!offlineVisible && offlineHasHidden, `[${label}] #offline-banner is visible!`);

    const box = await page.locator('#viewport canvas').boundingBox();
    assert.ok(
      box && box.width > 200 && box.height > 200,
      `[${label}] #viewport canvas bounding box invalid: ${JSON.stringify(box)}`
    );

    const perf = await page.evaluate(() => window.__RAKDA_PERF__);
    assert.ok(
      perf && perf.calls > 0 && perf.triangles > 0,
      `[${label}] Invalid __RAKDA_PERF__: ${JSON.stringify(perf)}`
    );

    for (const kpiId of ['#kpi-it', '#kpi-pue', '#kpi-cov', '#kpi-rtt', '#kpi-co2', '#kpi-npv']) {
      const txt = (await page.locator(kpiId).textContent())?.trim();
      assert.ok(txt && txt.length > 0, `[${label}] KPI ${kpiId} is empty`);
    }

    const rafStats = await verifyCanvasInRaf(page);
    const { stats: pngStats } = await captureAndVerifyCanvasPng(page);
    await assertNoPageErrors(page, tracker, `Tier 1 ${label}`);

    console.log(
      `[PASS] Tier 1 (${label} ${viewport.width}x${viewport.height}): ` +
        `WebGL2=${rafStats.isWebGL2}, calls=${perf.calls}, triangles=${perf.triangles}, ` +
        `rAF_distinct=${rafStats.distinctRgbCount}, PNG=${pngStats.width}x${pngStats.height} (${pngStats.bytes} B)`
    );

    return { context, page, tracker, perf, pngStats };
  } catch (err) {
    let diag = '';
    try {
      const offlineText = await page.locator('#offline-msg').textContent().catch(() => '');
      const canvasCount = await page.locator('#viewport canvas').count().catch(() => -1);
      diag = ` | canvasCount=${canvasCount}, offlineMsg="${offlineText?.trim() || ''}", consoleErrors=${JSON.stringify(tracker.consoleErrors)}, pageErrors=${JSON.stringify(tracker.pageErrors)}, requestFailures=${JSON.stringify(tracker.requestFailures)}`;
    } catch (_) {
      // ignore
    }
    await context.close();
    throw new Error(`${err?.message || err}${diag}`);
  }
}

async function selectorExists(page, selector) {
  return (await page.locator(selector).count()) > 0;
}

async function resolveFirstExistingSelector(page, selectors) {
  for (const sel of selectors) {
    if (await selectorExists(page, sel)) return sel;
  }
  return null;
}

async function setRangeValue(page, selector, value) {
  const loc = page.locator(selector);
  await loc.waitFor({ state: 'visible', timeout: 5000 });
  assert.ok(await loc.isVisible(), `Range control ${selector} is not visible`);
  assert.ok(await loc.isEnabled(), `Range control ${selector} is disabled`);
  await loc.fill(String(value));
  await waitRafs(page, 2);
}

async function getToggleActive(page, selector) {
  return page.locator(selector).evaluate((el) => {
    if (el.tagName === 'INPUT' && el.type === 'checkbox') return Boolean(el.checked);
    return el.classList.contains('active') || el.getAttribute('aria-pressed') === 'true';
  });
}

async function setToggleState(page, selectors, desired) {
  const sel = await resolveFirstExistingSelector(page, selectors);
  assert.ok(sel, `Missing toggle selector (${selectors.join(' or ')})`);
  const loc = page.locator(sel);
  assert.ok(await loc.isVisible(), `Toggle control ${sel} is not visible`);
  assert.ok(await loc.isEnabled(), `Toggle control ${sel} is disabled`);
  const current = await getToggleActive(page, sel);
  if (current !== desired) {
    await loc.click();
    await waitRafs(page, 3);
  }
  const after = await getToggleActive(page, sel);
  assert.equal(after, desired, `Failed setting ${sel} to ${desired} (got ${after})`);
  return sel;
}

async function getThemeAttribute(page) {
  return page.evaluate(
    () =>
      document.documentElement.getAttribute('data-theme') ||
      document.querySelector('#app')?.getAttribute('data-theme') ||
      document.body.getAttribute('data-theme') ||
      document.querySelector('#btn-theme')?.getAttribute('data-theme') ||
      ''
  );
}

async function setTheme(page, targetTheme) {
  const current = await getThemeAttribute(page);
  if (current !== targetTheme) {
    await page.locator('#btn-theme').click();
    await waitRafs(page, 3);
  }
  const after = await getThemeAttribute(page);
  assert.equal(after, targetTheme, `Expected data-theme="${targetTheme}", got "${after}"`);
}

async function measureDrawerLayout(page) {
  return page.evaluate(() => {
    function inspectPanel(el) {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      const opacity = Number.parseFloat(s.opacity);
      const hiddenByStyle =
        s.display === 'none' ||
        s.visibility === 'hidden' ||
        Number.isNaN(opacity) ||
        opacity <= 0.05 ||
        r.width <= 0 ||
        r.height <= 0;
      const offscreen =
        r.right <= 0 ||
        r.left >= window.innerWidth ||
        r.bottom <= 0 ||
        r.top >= window.innerHeight;
      const collapsed = hiddenByStyle || offscreen;
      const fullyInViewport =
        !hiddenByStyle &&
        opacity > 0.5 &&
        s.pointerEvents !== 'none' &&
        r.left >= -1 &&
        r.right <= window.innerWidth + 1 &&
        r.top >= -1 &&
        r.bottom <= window.innerHeight + 1;
      return {
        collapsed,
        fullyInViewport,
        hiddenByStyle,
        offscreen,
        opacity: Number.isNaN(opacity) ? 0 : opacity,
        pointerEvents: s.pointerEvents,
        left: Math.round(r.left * 10) / 10,
        right: Math.round(r.right * 10) / 10,
        top: Math.round(r.top * 10) / 10,
        bottom: Math.round(r.bottom * 10) / 10,
        width: Math.round(r.width * 10) / 10,
        height: Math.round(r.height * 10) / 10,
      };
    }

    function inspectBarOverflow(el) {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || r.width <= 0 || r.height <= 0) {
        return { visible: false, overflows: false };
      }
      const overflows = r.left < -1 || r.right > window.innerWidth + 1;
      return {
        visible: true,
        overflows,
        left: Math.round(r.left * 10) / 10,
        right: Math.round(r.right * 10) / 10,
        width: Math.round(r.width * 10) / 10,
        innerWidth: window.innerWidth,
      };
    }

    const left = inspectPanel(document.getElementById('left-panel'));
    const right = inspectPanel(document.getElementById('right-panel'));
    const topBar = inspectBarOverflow(document.getElementById('top-bar'));
    const bottomBar = inspectBarOverflow(document.getElementById('bottom-bar'));

    const horizOverlap =
      Boolean(left && right) &&
      !left.collapsed &&
      !right.collapsed &&
      left.left < right.right &&
      right.left < left.right &&
      left.top < right.bottom &&
      right.top < left.bottom;

    return { left, right, topBar, bottomBar, horizOverlap, innerWidth: window.innerWidth };
  });
}

async function waitForDrawerSettle(page, panelSel, timeoutMs = 1500) {
  await page.waitForTimeout(300);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const running = await page.locator(panelSel).evaluate((el) => {
      if (typeof el.getAnimations !== 'function') return 0;
      return el.getAnimations().filter((a) => a.playState === 'running').length;
    });
    if (running === 0) break;
    await page.waitForTimeout(60);
  }
  await waitRafs(page, 2);
}

async function verifyDrawerTogglePair(page, btnSel, panelSel, envLabel) {
  const btn = page.locator(btnSel);
  assert.ok(await btn.isVisible(), `[${envLabel}] ${btnSel} is not visible`);
  assert.ok(await btn.isEnabled(), `[${envLabel}] ${btnSel} is disabled`);

  const panelKey = panelSel === '#left-panel' ? 'left' : 'right';
  const before = (await measureDrawerLayout(page))[panelKey];
  assert.ok(before, `[${envLabel}] Missing ${panelSel}`);

  await btn.click();
  await waitForDrawerSettle(page, panelSel);

  const mid = (await measureDrawerLayout(page))[panelKey];
  assert.notEqual(
    before.collapsed,
    mid.collapsed,
    `[${envLabel}] ${btnSel} failed to toggle rendered visibility/geometry on ${panelSel}: before=${JSON.stringify(before)}, after=${JSON.stringify(mid)}`
  );
  if (!mid.collapsed) {
    assert.ok(
      mid.fullyInViewport,
      `[${envLabel}] ${panelSel} opened on ${btnSel} click, but is not cleanly inside viewport/interactive: ${JSON.stringify(mid)}`
    );
  }

  await btn.click();
  await waitForDrawerSettle(page, panelSel);

  const restored = (await measureDrawerLayout(page))[panelKey];
  assert.equal(
    restored.collapsed,
    before.collapsed,
    `[${envLabel}] Second ${btnSel} click failed to restore ${panelSel} state: before=${JSON.stringify(before)}, restored=${JSON.stringify(restored)}`
  );
  if (!restored.collapsed) {
    assert.ok(
      restored.fullyInViewport,
      `[${envLabel}] ${panelSel} restored open, but is not cleanly inside viewport/interactive: ${JSON.stringify(restored)}`
    );
  }
}

async function runMobileDrawerChecks(mobilePage, mobileTracker, mode) {
  // Check initial mobile viewport layout BEFORE toggling drawers (avoids CSS transition race)
  const mobileLayout = await measureDrawerLayout(mobilePage);

  if (mobileLayout.horizOverlap) {
    if (mode === 'smoke') {
      console.log('[SKIP - pending M6] Mobile (390x844) drawer auto-collapse CSS not yet implemented (left & right panels overlap)');
    } else {
      assert.fail(
        `Mobile (390x844) #left-panel and #right-panel overlap: ${JSON.stringify({
          left: mobileLayout.left,
          right: mobileLayout.right,
        })}`
      );
    }
  } else {
    console.log(
      `[PASS] Tier 2 Mobile (390x844) drawer layout non-overlapping (lCollapsed=${mobileLayout.left?.collapsed}, rCollapsed=${mobileLayout.right?.collapsed})`
    );
  }

  const overflowingBars = [];
  if (mobileLayout.topBar?.overflows) overflowingBars.push(`#top-bar=${JSON.stringify(mobileLayout.topBar)}`);
  if (mobileLayout.bottomBar?.overflows) overflowingBars.push(`#bottom-bar=${JSON.stringify(mobileLayout.bottomBar)}`);
  if (overflowingBars.length > 0) {
    if (mode === 'smoke') {
      console.log(`[SKIP - pending M6] Mobile (390x844) HUD bar overflows viewport: ${overflowingBars.join('; ')}`);
    } else {
      assert.fail(`Mobile (390x844) HUD bar overflows 0..${mobileLayout.innerWidth}: ${overflowingBars.join('; ')}`);
    }
  } else {
    console.log('[PASS] Tier 2 Mobile (390x844) #top-bar & #bottom-bar fit within viewport');
  }

  await verifyDrawerTogglePair(mobilePage, '#btn-toggle-left', '#left-panel', 'mobile');
  await verifyDrawerTogglePair(mobilePage, '#btn-toggle-right', '#right-panel', 'mobile');
  console.log('[PASS] Tier 2 #btn-toggle-left & #btn-toggle-right (mobile)');

  await assertNoPageErrors(mobilePage, mobileTracker, 'Tier 2 mobile');
}

async function runTier2(desktopPage, desktopTracker, mode) {
  console.log('--- Tier 2: Interactive Controls & Boundary Checks ---');

  // 2.1 Time-of-Day slider BVA
  const timeBounds = await desktopPage.locator('#slider-time').evaluate((el) => ({
    min: Number(el.min),
    max: Number(el.max),
  }));
  await setRangeValue(desktopPage, '#slider-time', timeBounds.min);
  const timeMinLabel = (await desktopPage.locator('#val-time').textContent()).trim();
  const nightShot = await captureAndVerifyCanvasPng(desktopPage);

  await setRangeValue(desktopPage, '#slider-time', 12);
  const timeNoonLabel = (await desktopPage.locator('#val-time').textContent()).trim();
  await verifyCanvasInRaf(desktopPage);
  const noonShot = await captureAndVerifyCanvasPng(desktopPage);

  await setRangeValue(desktopPage, '#slider-time', timeBounds.max);
  const timeMaxLabel = (await desktopPage.locator('#val-time').textContent()).trim();
  assert.notEqual(timeMinLabel, timeNoonLabel, 'Time-of-Day min and noon labels must differ');
  assert.notEqual(timeNoonLabel, timeMaxLabel, 'Time-of-Day noon and max labels must differ');
  const timeDelta = comparePngSamples(nightShot.stats, noonShot.stats);
  assert.ok(timeDelta > 0.5, `Expected visible sky/lighting delta across #slider-time sweep, got ${timeDelta.toFixed(2)}`);
  await setRangeValue(desktopPage, '#slider-time', 13.5);
  console.log(`[PASS] Tier 2 #slider-time BVA (${timeMinLabel} -> ${timeNoonLabel} -> ${timeMaxLabel}, delta=${timeDelta.toFixed(2)})`);

  // 2.2 X-Ray Ground toggle + #slider-xray BVA
  const xrayBtnSel = await resolveFirstExistingSelector(desktopPage, ['#btn-xray', '#toggle-xray']);
  assert.ok(xrayBtnSel, 'Missing X-Ray toggle (#btn-xray or #toggle-xray)');
  const xrayBounds = await desktopPage.locator('#slider-xray').evaluate((el) => ({
    min: Number(el.min),
    max: Number(el.max),
  }));
  await setRangeValue(desktopPage, '#slider-xray', xrayBounds.min);
  const xrayMinVal = (await desktopPage.locator('#val-xray').textContent()).trim();
  await verifyCanvasInRaf(desktopPage);
  const xrayLowShot = await captureAndVerifyCanvasPng(desktopPage);

  await setRangeValue(desktopPage, '#slider-xray', 50);
  const xrayMidVal = (await desktopPage.locator('#val-xray').textContent()).trim();

  await setRangeValue(desktopPage, '#slider-xray', xrayBounds.max);
  const xrayMaxVal = (await desktopPage.locator('#val-xray').textContent()).trim();
  await verifyCanvasInRaf(desktopPage);
  const xrayHighShot = await captureAndVerifyCanvasPng(desktopPage);

  assert.ok(xrayMinVal.includes(String(xrayBounds.min)), `Expected #val-xray min ${xrayBounds.min}, got ${xrayMinVal}`);
  assert.ok(xrayMidVal.includes('50'), `Expected #val-xray mid 50, got ${xrayMidVal}`);
  assert.ok(xrayMaxVal.includes(String(xrayBounds.max)), `Expected #val-xray max ${xrayBounds.max}, got ${xrayMaxVal}`);
  const xrayDelta = comparePngSamples(xrayLowShot.stats, xrayHighShot.stats);
  assert.ok(xrayDelta > 0.2, `Expected visible ground opacity delta across #slider-xray sweep, got ${xrayDelta.toFixed(2)}`);

  const beforeToggleXray = (await desktopPage.locator('#val-xray').textContent()).trim();
  const beforeXrayActive = await getToggleActive(desktopPage, xrayBtnSel);
  await desktopPage.locator(xrayBtnSel).click();
  await waitRafs(desktopPage, 3);
  const afterToggleXray = (await desktopPage.locator('#val-xray').textContent()).trim();
  const afterXrayActive = await getToggleActive(desktopPage, xrayBtnSel);
  assert.ok(
    beforeToggleXray !== afterToggleXray || beforeXrayActive !== afterXrayActive,
    `${xrayBtnSel} click did not change #val-xray or active state`
  );
  await desktopPage.locator(xrayBtnSel).click();
  await waitRafs(desktopPage, 3);
  console.log(`[PASS] Tier 2 ${xrayBtnSel} & #slider-xray BVA (${xrayMinVal}/${xrayMidVal}/${xrayMaxVal}, delta=${xrayDelta.toFixed(2)})`);

  // 2.3 Playback & Reset buttons
  const playBefore = (await desktopPage.locator('#btn-play').textContent()).trim();
  await desktopPage.locator('#btn-play').click();
  await waitRafs(desktopPage, 2);
  const playAfter = (await desktopPage.locator('#btn-play').textContent()).trim();
  assert.notEqual(playBefore, playAfter, '#btn-play did not toggle text');
  await desktopPage.locator('#btn-play').click();
  await desktopPage.locator('#btn-reset').click();
  await desktopPage.waitForTimeout(400);
  console.log('[PASS] Tier 2 #btn-play & #btn-reset');

  // 2.4 Desktop Drawer Toggles (geometry & computed style verified)
  await verifyDrawerTogglePair(desktopPage, '#btn-toggle-left', '#left-panel', 'desktop');
  await verifyDrawerTogglePair(desktopPage, '#btn-toggle-right', '#right-panel', 'desktop');
  console.log('[PASS] Tier 2 #btn-toggle-left & #btn-toggle-right (desktop)');

  // 2.6 M6 Controls (Theme, Expose Apartment/House, Pipe Colours, Focus Presets)
  const hasTheme = await selectorExists(desktopPage, '#btn-theme');
  if (!hasTheme) {
    if (mode === 'smoke') {
      console.log('[SKIP - pending M6] #btn-theme not yet present');
    } else {
      assert.fail('Missing required M6 selector: #btn-theme');
    }
  } else {
    await setTheme(desktopPage, 'dark');
    const darkFull = decodePngStats(await desktopPage.screenshot({ type: 'png' }));
    await setTheme(desktopPage, 'light');
    const lightFull = decodePngStats(await desktopPage.screenshot({ type: 'png' }));
    const themeDelta = comparePngSamples(darkFull, lightFull);
    assert.ok(themeDelta > 1.0, `Expected visible dark vs light theme difference, got ${themeDelta.toFixed(2)}`);
    await setTheme(desktopPage, 'dark');
    console.log(`[PASS] Tier 2 #btn-theme (dark <-> light, delta=${themeDelta.toFixed(2)})`);
  }

  const hasOverviewPreset = await selectorExists(desktopPage, '[data-preset="overview"]');
  let overviewShot = null;
  if (hasOverviewPreset) {
    await desktopPage.locator('[data-preset="overview"]').click();
    await desktopPage.waitForTimeout(1050);
    await waitRafs(desktopPage, 2);
    await verifyCanvasInRaf(desktopPage);
    overviewShot = await captureAndVerifyCanvasPng(desktopPage);
  }

  // Expose Apartment + Focus: Apartment
  const hasExposeApt = (await selectorExists(desktopPage, '#toggle-expose-apt')) && (await selectorExists(desktopPage, '[data-preset="apartment"]'));
  let aptShot = null;
  if (!hasExposeApt) {
    if (mode === 'smoke') {
      console.log('[SKIP - pending M6] #toggle-expose-apt / [data-preset="apartment"] not yet present');
    } else {
      assert.fail('Missing required M6 selector: #toggle-expose-apt or [data-preset="apartment"]');
    }
  } else {
    await setToggleState(desktopPage, ['#toggle-expose-apt'], true);
    await desktopPage.locator('[data-preset="apartment"]').click();
    await desktopPage.waitForTimeout(1100);
    await waitRafs(desktopPage, 2);
    await verifyCanvasInRaf(desktopPage);
    aptShot = await captureAndVerifyCanvasPng(desktopPage);
    if (overviewShot) {
      const aptDelta = comparePngSamples(overviewShot.stats, aptShot.stats);
      assert.ok(aptDelta > 0.5, `Focus: Apartment did not produce distinct render (delta=${aptDelta.toFixed(2)})`);
    }
    await setToggleState(desktopPage, ['#toggle-expose-apt'], false);
    console.log('[PASS] Tier 2 #toggle-expose-apt + [data-preset="apartment"]');
  }

  // Expose House + Focus: House
  const hasExposeHouse = (await selectorExists(desktopPage, '#toggle-expose-house')) && (await selectorExists(desktopPage, '[data-preset="house"]'));
  if (!hasExposeHouse) {
    if (mode === 'smoke') {
      console.log('[SKIP - pending M6] #toggle-expose-house / [data-preset="house"] not yet present');
    } else {
      assert.fail('Missing required M6 selector: #toggle-expose-house or [data-preset="house"]');
    }
  } else {
    await setToggleState(desktopPage, ['#toggle-expose-house'], true);
    await desktopPage.locator('[data-preset="house"]').click();
    await desktopPage.waitForTimeout(1100);
    await waitRafs(desktopPage, 2);
    await verifyCanvasInRaf(desktopPage);
    const houseShot = await captureAndVerifyCanvasPng(desktopPage);
    if (aptShot) {
      const houseVsApt = comparePngSamples(aptShot.stats, houseShot.stats);
      assert.ok(houseVsApt > 0.5, `Focus: House vs Apartment too similar (delta=${houseVsApt.toFixed(2)})`);
    }
    await setToggleState(desktopPage, ['#toggle-expose-house'], false);
    console.log('[PASS] Tier 2 #toggle-expose-house + [data-preset="house"]');
  }

  // Highlight Pipe Colours + X-Ray Ground
  const hasPipeColours = await selectorExists(desktopPage, '#toggle-pipe-colours');
  if (!hasPipeColours) {
    if (mode === 'smoke') {
      console.log('[SKIP - pending M6] #toggle-pipe-colours not yet present');
    } else {
      assert.fail('Missing required M6 selector: #toggle-pipe-colours');
    }
  } else {
    if (hasOverviewPreset) {
      await desktopPage.locator('[data-preset="overview"]').click();
      await desktopPage.waitForTimeout(950);
    }
    await setRangeValue(desktopPage, '#slider-xray', 22);
    await setToggleState(desktopPage, ['#toggle-pipe-colours'], false);
    await verifyCanvasInRaf(desktopPage);
    const realisticPipeShot = await captureAndVerifyCanvasPng(desktopPage);
    await setToggleState(desktopPage, ['#toggle-pipe-colours'], true);
    await verifyCanvasInRaf(desktopPage);
    const colourPipeShot = await captureAndVerifyCanvasPng(desktopPage);
    const pipeDelta = comparePngSamples(realisticPipeShot.stats, colourPipeShot.stats);
    assert.ok(pipeDelta > 0.3, `Expected visible delta between realistic HDPE and 5-colour pipes, got ${pipeDelta.toFixed(2)}`);
    await setToggleState(desktopPage, ['#toggle-pipe-colours'], false);
    await setRangeValue(desktopPage, '#slider-xray', 78);
    console.log(`[PASS] Tier 2 #toggle-pipe-colours with X-Ray (delta=${pipeDelta.toFixed(2)})`);
  }

  // Focus presets: filtration, vault, microchip, energy_centre, overview
  const focusPresets = ['filtration', 'vault', 'microchip', 'energy_centre', 'overview'];
  const missingPresets = [];
  for (const key of focusPresets) {
    if (!(await selectorExists(desktopPage, `[data-preset="${key}"]`))) {
      missingPresets.push(key);
    }
  }
  if (missingPresets.length > 0) {
    if (mode === 'smoke') {
      console.log(`[SKIP - pending M6] Focus presets not yet present: ${missingPresets.join(', ')}`);
    } else {
      assert.fail(`Missing required M6 [data-preset] buttons: ${missingPresets.join(', ')}`);
    }
  } else {
    const presetFrames = new Map();
    for (const key of focusPresets) {
      await desktopPage.locator(`[data-preset="${key}"]`).click();
      await desktopPage.waitForTimeout(1050);
      await waitRafs(desktopPage, 2);
      await verifyCanvasInRaf(desktopPage);
      const shot = await captureAndVerifyCanvasPng(desktopPage);
      presetFrames.set(key, shot.stats);
    }
    const ov = presetFrames.get('overview');
    for (const key of ['filtration', 'vault', 'microchip', 'energy_centre']) {
      const delta = comparePngSamples(ov, presetFrames.get(key));
      assert.ok(delta > 0.5, `Preset "${key}" frame did not differ from overview (delta=${delta.toFixed(2)})`);
    }
    console.log('[PASS] Tier 2 Focus presets (filtration, vault, microchip, energy_centre, overview)');
  }

  await assertNoPageErrors(desktopPage, desktopTracker, 'Tier 2 desktop');
}

async function runTier3(desktopPage, desktopTracker, mode) {
  console.log('--- Tier 3: Cross-Feature & Live Telemetry Sync ---');

  // 3.1 Utilization & Scenario -> KPI sync
  const kpiIt100 = (await desktopPage.locator('#kpi-it').textContent()).trim();
  const kpiCov100 = (await desktopPage.locator('#kpi-cov').textContent()).trim();

  await setRangeValue(desktopPage, '#slider-util', 60);
  const kpiIt60 = (await desktopPage.locator('#kpi-it').textContent()).trim();
  const kpiCov60 = (await desktopPage.locator('#kpi-cov').textContent()).trim();

  assert.notEqual(kpiIt100, kpiIt60, '#kpi-it did not update when #slider-util changed 100 -> 60');
  assert.ok(kpiIt60.includes('6.0'), `Expected #kpi-it ~6.00 MW at 60% util, got "${kpiIt60}"`);
  assert.notEqual(kpiCov100, kpiCov60, '#kpi-cov did not update when #slider-util changed 100 -> 60');

  const scenarioBtns = desktopPage.locator('#scenario-buttons button');
  const scenarioCount = await scenarioBtns.count();
  assert.ok(scenarioCount >= 2, `Expected >= 2 scenario buttons, got ${scenarioCount}`);
  await scenarioBtns.nth(1).click();
  await waitRafs(desktopPage, 2);
  const desc2 = (await desktopPage.locator('#scenario-desc').textContent()).trim();
  assert.ok(desc2.length > 0, '#scenario-desc empty after clicking scenario button');
  await scenarioBtns.nth(0).click();
  await waitRafs(desktopPage, 2);
  await setRangeValue(desktopPage, '#slider-util', 100);
  console.log(`[PASS] Tier 3 Utilization (${kpiIt100} -> ${kpiIt60}) & Scenario KPI sync`);

  // 3.2 2D Flow Diagram & Live Telemetry Sync (M6)
  const hasDiagramBtn = await selectorExists(desktopPage, '#btn-diagram-2d');
  const hasDiagramOverlay = await selectorExists(desktopPage, '#diagram-2d-overlay');
  if (!hasDiagramBtn || !hasDiagramOverlay) {
    if (mode === 'smoke') {
      console.log('[SKIP - pending M6] #btn-diagram-2d / #diagram-2d-overlay not yet present');
      await assertNoPageErrors(desktopPage, desktopTracker, 'Tier 3 desktop');
      return;
    }
    assert.fail('Missing required M6 2D diagram selectors (#btn-diagram-2d / #diagram-2d-overlay)');
  }

  // Click button to open
  await desktopPage.locator('#btn-diagram-2d').click();
  await waitRafs(desktopPage, 2);
  assert.ok(await desktopPage.locator('#diagram-2d-overlay').isVisible(), '#diagram-2d-overlay did not open on #btn-diagram-2d click');

  // Verify SVG, genuine flow animation, visible [data-node] cards, and non-overlapping layout
  const svgCheck = await desktopPage.locator('#diagram-2d-overlay').evaluate((overlay) => {
    const svg = overlay.querySelector('svg');
    if (!svg) return { ok: false, reason: 'No <svg> inside #diagram-2d-overlay' };

    function isElVisible(el) {
      let cur = el;
      while (cur && cur !== overlay.parentElement) {
        const st = getComputedStyle(cur);
        const op = Number.parseFloat(st.opacity);
        if (st.display === 'none' || st.visibility === 'hidden' || Number.isNaN(op) || op <= 0) {
          return false;
        }
        cur = cur.parentElement;
      }
      return true;
    }

    // Check genuine CSS animations (name !== 'none', duration > 0, not paused) on visible elements
    let cssAnimatedCount = 0;
    for (const el of svg.querySelectorAll('*')) {
      if (!isElVisible(el)) continue;
      const st = getComputedStyle(el);
      const names = (st.animationName || 'none').split(',').map((x) => x.trim());
      const durs = (st.animationDuration || '0s').split(',').map((x) => Number.parseFloat(x) || 0);
      const states = (st.animationPlayState || 'running').split(',').map((x) => x.trim());
      for (let k = 0; k < names.length; k++) {
        const dur = durs[k % durs.length] || 0;
        const pstate = states[k % states.length] || 'running';
        if (names[k] && names[k] !== 'none' && dur > 0 && pstate !== 'paused') {
          cssAnimatedCount++;
          break;
        }
      }
    }

    // Check genuine SMIL animations (<animate>, <animateMotion>, <animateTransform>)
    let smilAnimatedCount = 0;
    for (const anim of svg.querySelectorAll('animate, animateMotion, animateTransform')) {
      const target = anim.parentElement;
      if (target && isElVisible(target) && anim.getAttribute('dur') !== '0s') {
        smilAnimatedCount++;
      }
    }

    // Snapshot strokeDashoffset for JS-driven rAF flow animation detection
    const flowEls = Array.from(
      svg.querySelectorAll('[stroke-dasharray], path, line, polyline, .flow-dash, .flow-stream, .flow-anim')
    ).filter((el) => isElVisible(el));
    const dashSnap0 = flowEls.map((el) => {
      const st = getComputedStyle(el);
      return `${el.getAttribute('stroke-dashoffset') ?? ''}|${st.strokeDashoffset ?? ''}|${el.getAttribute('transform') ?? ''}`;
    });

    const nodes = Array.from(overlay.querySelectorAll('[data-node]'));
    const hiddenNodes = [];
    const rects = nodes.map((el) => {
      const r = el.getBoundingClientRect();
      const vis = isElVisible(el) && r.width > 0 && r.height > 0;
      const node = el.getAttribute('data-node');
      if (!vis) {
        hiddenNodes.push({
          node,
          width: r.width,
          height: r.height,
          styleVisible: isElVisible(el),
        });
      }
      return {
        node,
        vis,
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    });

    const overlaps = [];
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        if (nodes[i].contains(nodes[j]) || nodes[j].contains(nodes[i])) continue;
        const a = rects[i];
        const b = rects[j];
        if (!a.vis || !b.vis) continue;
        const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (xOverlap > 2 && yOverlap > 2) {
          overlaps.push(`${a.node} <-> ${b.node}`);
        }
      }
    }

    return {
      ok: true,
      cssAnimatedCount,
      smilAnimatedCount,
      dashSnap0,
      hiddenNodes,
      nodeNames: rects.map((r) => r.node),
      overlaps,
      svgText: (overlay.textContent || '').replace(/\s+/g, ' ').trim(),
    };
  });

  assert.ok(svgCheck.ok, svgCheck.reason);
  assert.deepEqual(
    svgCheck.hiddenNodes,
    [],
    `Hidden or zero-sized [data-node] elements in 2D diagram: ${JSON.stringify(svgCheck.hiddenNodes)}`
  );

  // Sample across frames to detect JS-driven rAF strokeDashoffset / transform motion if no CSS/SMIL animation
  let jsAnimatedCount = 0;
  if (svgCheck.cssAnimatedCount + svgCheck.smilAnimatedCount === 0 && svgCheck.dashSnap0.length > 0) {
    await desktopPage.waitForTimeout(120);
    await waitRafs(desktopPage, 3);
    jsAnimatedCount = await desktopPage.locator('#diagram-2d-overlay').evaluate((overlay, snap0) => {
      const svg = overlay.querySelector('svg');
      if (!svg) return 0;
      const flowEls = Array.from(
        svg.querySelectorAll('[stroke-dasharray], path, line, polyline, .flow-dash, .flow-stream, .flow-anim')
      ).filter((el) => {
        let cur = el;
        while (cur && cur !== overlay.parentElement) {
          const st = getComputedStyle(cur);
          const op = Number.parseFloat(st.opacity);
          if (st.display === 'none' || st.visibility === 'hidden' || Number.isNaN(op) || op <= 0) return false;
          cur = cur.parentElement;
        }
        return true;
      });
      let changed = 0;
      for (let i = 0; i < Math.min(flowEls.length, snap0.length); i++) {
        const el = flowEls[i];
        const st = getComputedStyle(el);
        const cur = `${el.getAttribute('stroke-dashoffset') ?? ''}|${st.strokeDashoffset ?? ''}|${el.getAttribute('transform') ?? ''}`;
        if (cur !== snap0[i]) changed++;
      }
      return changed;
    }, svgCheck.dashSnap0);
  }

  const totalAnimated = svgCheck.cssAnimatedCount + svgCheck.smilAnimatedCount + jsAnimatedCount;
  assert.ok(
    totalAnimated > 0,
    `Expected genuinely animated flow elements inside 2D SVG diagram (css=${svgCheck.cssAnimatedCount}, smil=${svgCheck.smilAnimatedCount}, js=${jsAnimatedCount}; static stroke-dasharray alone is insufficient)`
  );
  assert.ok(svgCheck.nodeNames.length >= 4, `Expected >= 4 [data-node] elements in 2D diagram, got ${svgCheck.nodeNames.length}`);
  assert.deepEqual(svgCheck.overlaps, [], `Overlapping [data-node] boxes in 2D diagram: ${svgCheck.overlaps.join(', ')}`);

  // Keyboard 'd' toggles closed and open
  await desktopPage.keyboard.press('d');
  await waitRafs(desktopPage, 2);
  assert.ok(!(await desktopPage.locator('#diagram-2d-overlay').isVisible()), "Pressing 'd' did not close #diagram-2d-overlay");

  // Live telemetry sync: adjust #slider-util to 60 and reopen with 'd'
  await setRangeValue(desktopPage, '#slider-util', 60);
  await desktopPage.keyboard.press('d');
  await waitRafs(desktopPage, 2);
  assert.ok(await desktopPage.locator('#diagram-2d-overlay').isVisible(), "Pressing 'd' did not reopen #diagram-2d-overlay");

  const svgText60 = await desktopPage.locator('#diagram-2d-overlay').evaluate((el) =>
    (el.textContent || '').replace(/\s+/g, ' ').trim()
  );
  assert.notEqual(svgCheck.svgText, svgText60, '2D diagram telemetry did not update when #slider-util changed 100 -> 60');
  assert.ok(svgText60.includes('6.0'), `Expected 2D diagram telemetry to reflect 6.0 MW at 60% util, got: ${svgText60.slice(0, 200)}`);

  // Click at least 2 [data-node] elements and verify smooth return to 3D
  const nodesToClick = Math.min(2, svgCheck.nodeNames.length);
  for (let i = 0; i < nodesToClick; i++) {
    if (!(await desktopPage.locator('#diagram-2d-overlay').isVisible())) {
      await desktopPage.locator('#btn-diagram-2d').click();
      await waitRafs(desktopPage, 2);
    }
    const targetNode = svgCheck.nodeNames[i];
    await desktopPage.locator(`#diagram-2d-overlay [data-node="${targetNode}"]`).first().click();
    await desktopPage.waitForTimeout(1050);
    await waitRafs(desktopPage, 2);
    assert.ok(
      !(await desktopPage.locator('#diagram-2d-overlay').isVisible()),
      `Clicking [data-node="${targetNode}"] did not hide #diagram-2d-overlay`
    );
    await verifyCanvasInRaf(desktopPage);
  }

  await setRangeValue(desktopPage, '#slider-util', 100);
  await assertNoPageErrors(desktopPage, desktopTracker, 'Tier 3 desktop');
  console.log(`[PASS] Tier 3 2D Flow Diagram ('d' shortcut, ${svgCheck.nodeNames.length} non-overlapping nodes, animated=${totalAnimated}, telemetry sync, ${nodesToClick}-node 3D return)`);
}

function validateSavedPng(filePath) {
  assert.ok(fs.existsSync(filePath), `Missing Tier 4 screenshot: ${filePath}`);
  const stat = fs.statSync(filePath);
  assert.ok(stat.size > 15000, `Screenshot too small (${stat.size} B <= 15000 B): ${filePath}`);
  const buf = fs.readFileSync(filePath);
  const stats = decodePngStats(buf);
  assert.ok(
    stats.distinctRgbCount >= 8 && stats.channelSpread > 20,
    `Screenshot appears blank/low-variance (${filePath}): distinct=${stats.distinctRgbCount}, spread=${stats.channelSpread}`
  );
  return stats;
}

async function ensureXrayState(page, xraySel, wantOn, opacityPct) {
  if (xraySel) {
    const hasBooleanState = await page
      .locator(xraySel)
      .evaluate((el) => (el.tagName === 'INPUT' && el.type === 'checkbox') || el.hasAttribute('aria-pressed'));
    if (hasBooleanState) {
      await setToggleState(page, [xraySel], wantOn);
    }
  }
  if (opacityPct !== null && (await page.locator('#slider-xray').isEnabled())) {
    await setRangeValue(page, '#slider-xray', opacityPct);
  }
}

async function runTier4Screenshots(browser, desktopCtx, desktopPage, desktopTracker, baseUrl, outDir) {
  console.log(`--- Tier 4: Capturing 11 Deterministic Screenshots -> ${outDir} ---`);
  fs.mkdirSync(outDir, { recursive: true });

  // Reset state cleanly before deterministic captures
  if (await selectorExists(desktopPage, '#diagram-2d-overlay')) {
    if (await desktopPage.locator('#diagram-2d-overlay').isVisible()) {
      await desktopPage.keyboard.press('d');
      await waitRafs(desktopPage, 2);
    }
  }
  const xraySel = await resolveFirstExistingSelector(desktopPage, ['#btn-xray', '#toggle-xray']);
  await setTheme(desktopPage, 'dark');
  await setToggleState(desktopPage, ['#toggle-expose-apt'], false);
  await setToggleState(desktopPage, ['#toggle-expose-house'], false);
  await setToggleState(desktopPage, ['#toggle-pipe-colours'], false);
  await setRangeValue(desktopPage, '#slider-util', 100);
  await setRangeValue(desktopPage, '#slider-time', 13.5);
  await ensureXrayState(desktopPage, xraySel, false, 85);

  const saved = [];
  async function snap(filename, waitMs = 1100, verifyWebgl = true) {
    await desktopPage.waitForTimeout(waitMs);
    await waitRafs(desktopPage, 2);
    if (verifyWebgl) {
      await verifyCanvasInRaf(desktopPage);
    }
    const outPath = path.join(outDir, filename);
    await desktopPage.screenshot({ path: outPath, type: 'png' });
    const stats = validateSavedPng(outPath);
    saved.push({ filename, ...stats });
    console.log(`[PASS] Tier 4 captured ${filename} (${stats.width}x${stats.height}, ${stats.bytes} B)`);
  }

  // 1. Dark theme overview
  await desktopPage.locator('[data-preset="overview"]').click();
  await snap('sim_preview_overview.png');

  // 2. Light theme overview
  await setTheme(desktopPage, 'light');
  await snap('sim_preview_overview_light.png', 700);
  await setTheme(desktopPage, 'dark');

  // 3. X-Ray Ground + Highlight Pipe Colours
  await ensureXrayState(desktopPage, xraySel, true, 20);
  await setToggleState(desktopPage, ['#toggle-pipe-colours'], true);
  await snap('sim_preview_xray.png', 700);

  // 4. X-Ray Ground + Realistic black HDPE pipes
  await setToggleState(desktopPage, ['#toggle-pipe-colours'], false);
  await snap('sim_preview_pipes_realistic.png', 700);
  await ensureXrayState(desktopPage, xraySel, false, 85);

  // 5. Exposed Hero Apartment + Focus: Apartment
  await setToggleState(desktopPage, ['#toggle-expose-apt'], true);
  await desktopPage.locator('[data-preset="apartment"]').click();
  await snap('sim_preview_apartment.png');
  await setToggleState(desktopPage, ['#toggle-expose-apt'], false);

  // 6. Exposed Hero House + Focus: House
  await setToggleState(desktopPage, ['#toggle-expose-house'], true);
  await desktopPage.locator('[data-preset="house"]').click();
  await snap('sim_preview_house.png');
  await setToggleState(desktopPage, ['#toggle-expose-house'], false);

  // 7. Focus: Water Filtration
  await desktopPage.locator('[data-preset="filtration"]').click();
  await snap('sim_preview_filtration.png');

  // 8. Focus: Data Centre Vault
  await desktopPage.locator('[data-preset="vault"]').click();
  await snap('sim_preview_vault.png');

  // 9. Focus: Silicon Microchip
  await desktopPage.locator('[data-preset="microchip"]').click();
  await snap('sim_preview_microchip.png');

  // 10. 2D Flow Diagram SVG (2D overlay active, so skip 3D rAF pixel check)
  await desktopPage.locator('[data-preset="overview"]').click();
  await desktopPage.waitForTimeout(600);
  await desktopPage.locator('#btn-diagram-2d').click();
  await snap('sim_preview_diagram2d.png', 500, false);
  await desktopPage.keyboard.press('d');
  await waitRafs(desktopPage, 2);

  await assertNoPageErrors(desktopPage, desktopTracker, 'Tier 4 desktop');

  // 11. Mobile 390x844 responsive view (close desktop first so only 1 SwiftShader WebGL2 loop runs)
  await desktopCtx.close().catch(() => {});
  const mobileRes = await bootAndVerifyTier1(browser, baseUrl, MOBILE_VIEWPORT, 'tier4-mobile');
  try {
    await mobileRes.page.waitForTimeout(800);
    await waitRafs(mobileRes.page, 2);
    const mobilePath = path.join(outDir, 'sim_preview_mobile.png');
    await mobileRes.page.screenshot({ path: mobilePath, type: 'png' });
    const mStats = validateSavedPng(mobilePath);
    saved.push({ filename: 'sim_preview_mobile.png', ...mStats });
    await assertNoPageErrors(mobileRes.page, mobileRes.tracker, 'Tier 4 mobile');
    console.log(`[PASS] Tier 4 captured sim_preview_mobile.png (${mStats.width}x${mStats.height}, ${mStats.bytes} B)`);
  } finally {
    await mobileRes.context.close();
  }

  for (const name of TIER4_SCREENSHOTS) {
    assert.ok(
      saved.some((s) => s.filename === name),
      `Missing expected Tier 4 screenshot in output list: ${name}`
    );
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printUsage();
    return;
  }

  if (opts.mode === 'all' || opts.explicitOutDir) {
    validateOutDir(opts.outDir);
  }

  console.log(`[E2E] Mode=${opts.mode.toUpperCase()}, docsDir=${DOCS_DIR}`);
  const pw = await resolvePlaywright();
  const server = await startDocsServer(DOCS_DIR);

  let desktopCtx = null;
  let mobileCtx = null;

  try {
    const launched = await launchWebGLBrowser(pw);
    activeBrowser = launched.browser;

    // Tier 1 & Tier 2 (Mobile 390x844) — run sequentially so only one SwiftShader WebGL2 loop runs at a time
    console.log('--- Tier 1: Boot, WebGL2, Non-Blank Canvas & Zero Errors ---');
    const mobile = await bootAndVerifyTier1(
      activeBrowser,
      server.baseUrl,
      MOBILE_VIEWPORT,
      'mobile'
    );
    mobileCtx = mobile.context;
    await runMobileDrawerChecks(mobile.page, mobile.tracker, opts.mode);
    await mobileCtx.close().catch(() => {});
    mobileCtx = null;

    // Tier 1 (Desktop 1440x900)
    const desktop = await bootAndVerifyTier1(
      activeBrowser,
      server.baseUrl,
      DESKTOP_VIEWPORT,
      'desktop'
    );
    desktopCtx = desktop.context;

    if (opts.mode === 'all') {
      const missing = [];
      for (const sel of M6_REQUIRED_SELECTORS) {
        if (!(await selectorExists(desktop.page, sel))) {
          missing.push(sel);
        }
      }
      assert.deepEqual(
        missing,
        [],
        `--all strict mode failed: missing required PROJECT.md selectors: ${missing.join(', ')}`
      );
    }

    // Tier 2: Interactive Controls & Boundary Checks (Desktop)
    await runTier2(
      desktop.page,
      desktop.tracker,
      opts.mode
    );

    // Tier 3: Cross-Feature & Live Telemetry Sync
    await runTier3(desktop.page, desktop.tracker, opts.mode);

    await assertNoPageErrors(desktop.page, desktop.tracker, 'Final desktop');

    // Tier 4: Deterministic Screenshot Suite (closes desktopCtx before capturing mobile)
    if (opts.mode === 'all') {
      await runTier4Screenshots(
        activeBrowser,
        desktopCtx,
        desktop.page,
        desktop.tracker,
        server.baseUrl,
        opts.outDir
      );
      desktopCtx = null;
    } else if (opts.explicitOutDir) {
      console.log(
        `[SKIP - pending M6] Tier 4 11-screenshot release capture requires --all (M6 selectors); no files written to ${opts.outDir}`
      );
    } else {
      console.log('[SKIP - pending M6] Tier 4 11-screenshot suite skipped in --smoke mode');
    }

    console.log(`[E2E PASS] Completed (${opts.mode.toUpperCase()}) with 0 errors.`);
  } finally {
    if (mobileCtx) await mobileCtx.close().catch(() => {});
    if (desktopCtx) await desktopCtx.close().catch(() => {});
    if (activeBrowser) {
      await activeBrowser.close().catch(() => {});
      activeBrowser = null;
    }
    await server.stop();
  }
}

main().catch((err) => {
  console.error(`[E2E FAIL] ${err?.stack || err}`);
  cleanupSync();
  process.exit(1);
});
