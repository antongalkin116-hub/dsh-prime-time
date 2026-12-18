#!/usr/bin/env node
/**
 * Сборка client.js без внешних зависимостей.
 *
 * Исходники — обычные CommonJS-модули src/*.cjs (их же напрямую требуют
 * тесты Node). Сборщик кладёт их в крошечный реестр модулей внутри фабрики
 * window.__ModuleLoader__.load(...) — формата клиентского загрузчика DSH.
 * Внешним остаётся только require('react') из таблицы браузерных модулей DSH.
 *
 * Модуль экспортирует renderBundle(): тест синхронизации src → client.js
 * сравнивает результат со строкой в файле, не запуская дочерний процесс и не
 * переписывая файл. Запись на диск выполняется только при прямом запуске
 * `node build.mjs`.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

/** Порядок модулей в бандле: зависимости идут раньше потребителей. */
export const BUNDLE_MODULES = Object.freeze([
  'holidays.cjs',
  'schedule.cjs',
  'format.cjs',
  'view.cjs',
  'locales.cjs',
  'client.cjs',
]);

/** Собирает точный текст client.js из текущих package.json и src/*.cjs. */
export function renderBundle() {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const definitions = BUNDLE_MODULES.map((name) => {
    const source = readFileSync(join(root, 'src', name), 'utf8').replace(/\r\n/g, '\n').trimEnd();
    return `    __define(${JSON.stringify(name)}, function (require, module, exports) {\n${source}\n    });`;
  }).join('\n\n');

  return `/* Сгенерировано build.mjs из src/*.cjs. Не редактируйте вручную. */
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
}

function main() {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const output = renderBundle();
  writeFileSync(join(root, 'client.js'), output, 'utf8');
  console.log('Собрано: client.js');
  console.log(`Пакет: ${pkg.name}; модулей в бандле: ${BUNDLE_MODULES.length}; размер: ${Buffer.byteLength(output, 'utf8')} байт.`);
}

const invokedPath = process.argv[1];
const invokedDirectly = invokedPath !== undefined && pathToFileURL(resolve(invokedPath)).href === import.meta.url;
if (invokedDirectly) main();
