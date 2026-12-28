'use strict';
const fs = require('fs');
const Module = require('module');

const originalLoad = Module._load;
let nativeChecked = false;
let nativeBlocked = false;
let wasmShim = null;

function parseOptions(options) {
  if (options == null) return {};
  if (Buffer.isBuffer(options)) {
    return JSON.parse(options.toString('utf8'));
  }
  return options;
}

function normalizeTransformSource(src, parsedOptions) {
  if (typeof src === 'undefined') {
    if (parsedOptions && typeof parsedOptions.filename === 'string') {
      return fs.readFileSync(parsedOptions.filename, 'utf8');
    }
    return '';
  }
  if (Buffer.isBuffer(src)) {
    return src.toString('utf8');
  }
  return String(src);
}

function normalizeMinifySource(src) {
  if (typeof src === 'undefined') return '';
  if (Buffer.isBuffer(src)) {
    const raw = src.toString('utf8');
    // Next.js index.js wraps minify input with toBuffer(src) -> JSON.stringify(src)
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed === 'string') return parsed;
      if (parsed && typeof parsed === 'object') {
        const values = Object.values(parsed);
        if (values.length > 0 && typeof values[0] === 'string') {
          return values[0];
        }
      }
    } catch {
      return raw;
    }
    return raw;
  }
  if (src && typeof src === 'object') {
    const values = Object.values(src);
    if (values.length > 0 && typeof values[0] === 'string') {
      return values[0];
    }
  }
  return String(src);
}

function buildWasmShim() {
  if (wasmShim) return wasmShim;
  const wasm = require('@next/swc-wasm-nodejs');
  wasmShim = {
    isWasm: true,
    transform: (src, _isModule, options) => {
      const opts = parseOptions(options);
      const code = normalizeTransformSource(src, opts);
      return wasm.transform
        ? wasm.transform(code, opts)
        : Promise.resolve(wasm.transformSync(code, opts));
    },
    transformSync: (src, _isModule, options) => {
      const opts = parseOptions(options);
      const code = normalizeTransformSource(src, opts);
      return wasm.transformSync(code, opts);
    },
    minify: (src, options) => {
      const opts = parseOptions(options);
      const code = normalizeMinifySource(src);
      return wasm.minify
        ? wasm.minify(code, opts)
        : Promise.resolve(wasm.minifySync(code, opts));
    },
    minifySync: (src, options) => {
      const opts = parseOptions(options);
      const code = normalizeMinifySource(src);
      return wasm.minifySync(code, opts);
    },
    parse: (src, options) => {
      const opts = parseOptions(options);
      const code = normalizeTransformSource(src, opts);
      return wasm.parse
        ? wasm.parse(code, opts)
        : Promise.resolve(wasm.parseSync(code, opts));
    },
    parseSync: (src, options) => {
      const opts = parseOptions(options);
      const code = normalizeTransformSource(src, opts);
      return wasm.parseSync(code, opts);
    },
    getTargetTriple: () => undefined,
    mdxCompile: (src, options) => wasm.mdxCompile(src, parseOptions(options)),
    mdxCompileSync: (src, options) => wasm.mdxCompileSync(src, parseOptions(options)),
  };
  return wasmShim;
}

Module._load = function (request, parent, isMain) {
  if (request === '@next/swc-win32-x64-msvc') {
    if (!nativeChecked) {
      nativeChecked = true;
      try {
        return originalLoad.call(this, request, parent, isMain);
      } catch (err) {
        if (err && /Application Control|blocked|ERR_DLOPEN_FAILED/i.test(String(err.message || err))) {
          nativeBlocked = true;
          return buildWasmShim();
        }
        throw err;
      }
    }
    if (nativeBlocked) {
      return buildWasmShim();
    }
  }
  return originalLoad.call(this, request, parent, isMain);
};
