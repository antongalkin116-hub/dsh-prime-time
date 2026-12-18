#!/usr/bin/env node
/**
 * Сборка client.js без внешних зависимостей.
 *
 * Исходники — обычные CommonJS-модули src/*.cjs (их же напрямую требуют
 * тесты Node). Сборщик кладёт их в крошечный реестр модулей внутри фабрики
 * window.__ModuleLoader__.load(...) — формата клиентского загрузчика DSH.
 * Внешним остаётся только require('react') из таблицы браузерных модулей DSH.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const modules = [
  'holidays.cjs',
  'schedule.cjs',
  'format.cjs',
  'locales.cjs',
  'client.cjs',
];

const definitions = modules.map((name) => {
  const source = readFileSync(join(root, 'src', name), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  return `    __define(${JSON.stringify(name)}, function (require, module, exports) {\n${source}\n    });`;
}).join('\n\n');

const output = `/* Сгенерировано build.mjs из src/*.cjs. Не редактируйте вручную. */
window.__ModuleLoader__.load({
  id: ${JSON.stringify(pkg.name)},
  factory(require) {
    'use strict';
    const __factories = Object.create(null);
    const __cache = Object.create(null);
    function __define(id, factory) {
      __factories[id] = factory;
    }
    function __load(id) {
      if (__cache[id]) return __cache[id].exports;
      const module = { exports: {} };
      __cache[id] = module;
      const localRequire = (specifier) => {
        if (specifier.startsWith('./')) return __load(specifier.slice(2));
        return require(specifier);
      };
      if (!__factories[id]) throw new Error('prime-time: неизвестный модуль ' + id);
      __factories[id](localRequire, module, module.exports);
      return module.exports;
    }

${definitions}

    return __load('client.cjs').createClient(require);
  },
});
`;

const target = join(root, 'client.js');
writeFileSync(target, output, 'utf8');
console.log('Собрано: client.js');
console.log(`Пакет: ${pkg.name}; модулей в бандле: ${modules.length}; размер: ${Buffer.byteLength(output, 'utf8')} байт.`);
