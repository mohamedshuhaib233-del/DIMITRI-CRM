'use strict';
const { spawn } = require('child_process');
const path = require('path');

const args = process.argv.slice(2);
const nextBin = require.resolve('next/dist/bin/next');

const env = { ...process.env };

if (process.platform === 'win32') {
  let needsWasmFallback = false;
  try {
    require('@next/swc-win32-x64-msvc');
  } catch (err) {
    if (err && /Application Control|blocked|ERR_DLOPEN_FAILED/i.test(String(err.message || err))) {
      needsWasmFallback = true;
    }
  }

  if (needsWasmFallback) {
    // Use a relative POSIX-style path so Node on Windows does not strip backslashes or break on spaces.
    const fallbackFlag = '--require ./scripts/swc-wasm-fallback.cjs';
    if (!env.NODE_OPTIONS || !env.NODE_OPTIONS.includes('swc-wasm-fallback.cjs')) {
      env.NODE_OPTIONS = env.NODE_OPTIONS ? `${env.NODE_OPTIONS} ${fallbackFlag}` : fallbackFlag;
    }
    console.log('[DIMITRI DESIGN] Native SWC blocked by Windows policy — using @next/swc-wasm-nodejs fallback.');
  }
}

const child = spawn(process.execPath, [nextBin, ...args], {
  stdio: 'inherit',
  cwd: path.resolve(__dirname, '..'),
  env,
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
