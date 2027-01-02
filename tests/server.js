// 測試與本地預覽用的靜態伺服器，只提供網站本身的檔案
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 8000;
const FILES = {
    '/': ['index.html', 'text/html'],
    '/index.html': ['index.html', 'text/html'],
    '/style.css': ['style.css', 'text/css'],
    '/light.css': ['light.css', 'text/css'],
    '/theme.js': ['theme.js', 'text/javascript'],
    '/script.js': ['script.js', 'text/javascript'],
    '/punctuation.js': ['punctuation.js', 'text/javascript'],
    '/phrases.js': ['phrases.js', 'text/javascript'],
    '/words.js': ['words.js', 'text/javascript'],
};

http.createServer((req, res) => {
    const file = FILES[req.url.split('?')[0]];
    if (!file) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': `${file[1]}; charset=utf-8`, 'cache-control': 'no-store' });
    fs.createReadStream(path.join(ROOT, file[0])).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}/`)); // 只供本機連線
