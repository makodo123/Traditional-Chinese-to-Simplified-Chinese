const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { test, expect, FORWARD, REVERSE } = require('./helpers');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

// 這些檢查只讀檔案，與瀏覽器無關
test.skip(({ browserName }) => browserName !== 'chromium', '只需執行一次');

test('引擎網址、SRI 雜湊與 CSP，和測試使用的套件一致', () => {
    const html = read('index.html');
    const { version } = JSON.parse(read('node_modules/opencc-js/package.json'));
    const hash = (engine) => crypto.createHash('sha384').update(fs.readFileSync(engine.path)).digest('base64');
    expect(FORWARD.url).toContain(`opencc-js@${version}/`);
    expect(html).toContain(` src="${FORWARD.url}"`);
    expect(html).toContain(` integrity="sha384-${hash(FORWARD)}"`);
    expect(html).toContain(`data-reverse-src="${REVERSE.url}"`);
    expect(html).toContain(`data-reverse-integrity="sha384-${hash(REVERSE)}"`);
    expect(html).toContain(`script-src 'self' ${FORWARD.url} ${REVERSE.url};`);
});

test('README 與程式的版本號一致', () => {
    const version = read('script.js').match(/version: '([\d.]+)'/)[1];
    const readme = read('README.md');
    expect(readme).toContain(`version-${version}-`);
    expect(readme).toContain(`**v${version}**`);
});
