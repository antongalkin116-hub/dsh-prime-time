'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync, statSync } = require('node:fs');
const { join, resolve, dirname } = require('node:path');
const { pathToFileURL } = require('node:url');

const root = resolve(__dirname, '..');
const read = (relative) => readFileSync(join(root, relative), 'utf8');

test('client.js побайтно совпадает с результатом сборки из текущих src (renderBundle)', async () => {
  const { BUNDLE_MODULES, renderBundle } = await import(pathToFileURL(join(root, 'build.mjs')).href);
  assert.deepEqual([...BUNDLE_MODULES], ['holidays.cjs', 'schedule.cjs', 'format.cjs', 'view.cjs', 'locales.cjs', 'client.cjs']);
  const rendered = renderBundle();
  assert.equal(read('client.js'), rendered, 'client.js устарел: выполните node build.mjs');
  assert.equal(rendered.includes('id: "dsh-prime-time"'), true);
  assert.equal(rendered.includes('tooltip.calendarUnknown'), true, 'в сборку попал словарь с календарным предупреждением');
  assert.equal(rendered.includes('__define("view.cjs"'), true, 'модель представления включена в бандл');
});

test('package.json v1.2.0: публичный пакет, MIT, repository/homepage/bugs, engines, exports и files для npm', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.name, 'dsh-prime-time');
  assert.equal(pkg.version, '1.2.0');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.author, 'Anton Galkin');
  assert.equal('private' in pkg, false);
  assert.deepEqual(pkg.repository, { type: 'git', url: 'git+https://github.com/antongalkin116-hub/dsh-prime-time.git' });
  assert.equal(pkg.homepage, 'https://github.com/antongalkin116-hub/dsh-prime-time#readme');
  assert.deepEqual(pkg.bugs, { url: 'https://github.com/antongalkin116-hub/dsh-prime-time/issues' });
  assert.deepEqual(pkg.engines, { node: '>=20', dsh: '^0.3.0-rc.3' });
  assert.equal(pkg.exports['./schedule'], './src/schedule.cjs');
  assert.equal(pkg.exports['.'], './index.js');
  assert.equal(pkg.exports['./client'], './client.js');
  for (const required of ['index.js', 'client.js', 'cordis.patch.yml', 'src', 'locale/*.json', 'icon.svg', 'docs/screenshots', 'README.md', 'LICENSE', 'CHANGELOG.md']) {
    assert.equal(pkg.files.includes(required), true, `files должен включать ${required}`);
  }
  assert.equal(pkg.files.includes('docs/screenshots'), true, 'docs/screenshots входит в npm-пакет');
  // Самоссылка Node по exports: публичный API доступен как dsh-prime-time/schedule.
  const api = require('dsh-prime-time/schedule');
  assert.equal(typeof api.getZone, 'function');
  assert.equal(typeof api.localWallTimeToUtcMs, 'function');
  assert.equal('mskDate' in api, false);
});

test('README: все ссылки и картинки абсолютные (GitHub/npm), GitHub-цели существуют в репозитории', () => {
  const readme = read('README.md');
  assert.equal(readme.includes('C:\\Users'), false, 'личные абсолютные пути Windows недопустимы');
  assert.equal(readme.includes('/Users/'), false, 'личные абсолютные пути Unix недопустимы');
  assert.equal(readme.includes('дата проверки условия задачи'), false, 'внутренняя фраза удалена');
  assert.equal(readme.includes('**English (short).**'), true, 'английское резюме вверху');
  assert.equal(readme.includes('не связан'), true, 'дисклеймер о неофициальности');
  assert.equal(readme.includes('https://api-docs.deepseek.com/quick_start/pricing'), true);
  assert.equal(readme.includes('deepseek-v4-pro'), true);
  assert.equal(readme.includes('1.2.0'), true);
  const linkPattern = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match;
  let localLinks = 0;
  let images = 0;
  const seen = new Set();
  while ((match = linkPattern.exec(readme)) !== null) {
    const target = match[1];
    assert.equal(seen.has(target), false, `дублирующаяся ссылка ${target}`);
    seen.add(target);
    assert.ok(/^https:\/\//.test(target), `ссылка должна быть абсолютной https-URL: ${target}`);
    const repoBase = 'https://github.com/antongalkin116-hub/dsh-prime-time/blob/main/';
    const rawBase = 'https://raw.githubusercontent.com/antongalkin116-hub/dsh-prime-time/main/';
    if (target.startsWith(repoBase) || target.startsWith(rawBase)) {
      const encoded = target.startsWith(repoBase) ? target.slice(repoBase.length) : target.slice(rawBase.length);
      const relative = decodeURIComponent(encoded.split('#')[0].split('?')[0]);
      const local = join(root, relative);
      assert.equal(existsSync(local), true, `цель ссылки README отсутствует локально: ${relative}`);
      localLinks += 1;
    }
    if (match[0].startsWith('!')) {
      images += 1;
      assert.ok(target.startsWith(rawBase), `картинка должна идти с raw.githubusercontent.com для npm/GitHub: ${target}`);
      const local = join(root, decodeURIComponent(target.slice(rawBase.length)));
      assert.ok(statSync(local).size > 10000, `картинка ${local} выглядит пустой`);
    }
  }
  assert.ok(images >= 4, `ожидалось несколько скриншотов, найдено ${images}`);
  assert.ok(localLinks >= 15, `ожидалось много ссылок на файлы репозитория, найдено ${localLinks}`);
});

test('Документация и манифест без личных абсолютных путей; ОТЧЁТ.md перенесён в docs', () => {
  assert.equal(existsSync(join(root, 'ОТЧЁТ.md')), false, 'корневой ОТЧЁТ.md должен быть перенесён в docs');
  for (const relative of ['docs/ОТЧЁТ.md', 'docs/проверка-в-браузере.md', 'CHANGELOG.md', 'LICENSE', '.gitignore', 'package.json']) {
    assert.equal(existsSync(join(root, relative)), true, `нет обязательного файла ${relative}`);
    const text = read(relative);
    assert.equal(/[A-Za-z]:\\Users\\/i.test(text), false, `${relative}: найден личный абсолютный путь Windows`);
    assert.equal(/\/Users\/[A-Za-z0-9._-]+\//.test(text), false, `${relative}: найден личный абсолютный путь Unix`);
  }
  assert.equal(read('package.json').includes('C:\\\\Users'), false);
  assert.equal(read('LICENSE').includes('Copyright (c) 2026 Anton Galkin'), true);
});

test('CI workflow: матрица Node 20/22/24, npm test, node --check client.js/index.js, сборка и git diff --exit-code client.js', () => {
  const ci = read('.github/workflows/ci.yml');
  for (const required of [
    'node: [20, 22, 24]',
    'run: npm test',
    'node --check client.js',
    'node --check index.js',
    'node build.mjs',
    'git diff --exit-code -- client.js',
  ]) {
    assert.equal(ci.includes(required), true, `в CI нет шага/строки: ${required}`);
  }
});

test('client.cjs кэширует состояние: getZone вызывается один раз в тике и не повторяется в рендере; сетевых API нет', () => {
  const source = read('src/client.cjs');
  assert.equal(source.includes('const nextState = getZone(current);'), true);
  assert.equal(source.includes('setSnapshot({ state: nextState });'), true);
  assert.equal(source.includes('const state = snapshot.state;'), true);
  assert.equal(source.includes('const state = getZone(now)'), false);
  assert.equal((source.match(/getZone\(/g) || []).length, 2, 'один вызов в начальном состоянии useState и один в tick');
  const bundle = read('client.js');
  for (const pattern of [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /EventSource/, /sendBeacon/]) {
    assert.equal(pattern.test(source), false, `src/client.cjs содержит сетевой API ${pattern}`);
    assert.equal(pattern.test(bundle), false, `client.js содержит сетевой API ${pattern}`);
  }
});
