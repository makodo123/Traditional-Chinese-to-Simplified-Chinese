const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { test, expect, ENGINE_PATH } = require('./helpers');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

// 這些檢查只讀檔案，與瀏覽器無關
test.skip(({ browserName }) => browserName !== 'chromium', '只需執行一次');

test('SRI 雜湊與引擎版本，和測試使用的套件一致', () => {
    const html = read('index.html');
    const { version } = JSON.parse(read('node_modules/opencc-js/package.json'));
    const hash = crypto.createHash('sha384').update(fs.readFileSync(ENGINE_PATH)).digest('base64');
    expect(html).toContain(`opencc-js@${version}/dist/umd/t2cn.js`);
    expect(html).toContain(`integrity="sha384-${hash}"`);
});

test('README 與程式的版本號一致', () => {
    const version = read('script.js').match(/version: '([\d.]+)'/)[1];
    const readme = read('README.md');
    expect(readme).toContain(`version-${version}-`);
    expect(readme).toContain(`**v${version}**`);
});
