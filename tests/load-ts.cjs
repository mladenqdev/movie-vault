const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { createRequire } = require('node:module');
function loader(mocks = {}) {
  const cache = new Map();
  function load(filename) {
    const absolute = path.resolve(filename);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const loadedModule = { exports: {} };
    cache.set(absolute, loadedModule);
    const nativeRequire = createRequire(absolute);
    function resolve(specifier) {
      if (Object.hasOwn(mocks, specifier)) return mocks[specifier];
      if (specifier === '@/lib/prisma' || specifier === '@/lib/auth') throw new Error(`Missing explicit test dependency: ${specifier}`);
      if (specifier.startsWith('@/') || specifier.startsWith('.')) {
        let target = specifier.startsWith('@/') ? path.resolve('src', specifier.slice(2)) : path.resolve(path.dirname(absolute), specifier);
        if (fs.existsSync(target + '.ts')) target += '.ts';
        if (target.endsWith('.ts')) return load(target);
      }
      return nativeRequire(specifier);
    }
    const output = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    new Function('require', 'module', 'exports', output)(resolve, loadedModule, loadedModule.exports);
    return loadedModule.exports;
  }
  return load;
}
module.exports = { loader };
