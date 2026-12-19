import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { parse } from 'parse5';

const read = path => readFileSync(path, 'utf8');
const host = new URL('https://lbc0841.github.io/');
const pages = new Map();
const urls = [];
const sitemap = read('dist/sitemap.xml');

function inspect(node, ids, page) {
    const attrs = Object.fromEntries((node.attrs ?? []).map(attr => [attr.name, attr.value]));
    if (attrs.id) {
        assert(!ids.has(attrs.id), `${page}: duplicate id ${attrs.id}`);
        ids.add(attrs.id);
    }
    if (node.tagName === 'img') assert('alt' in attrs, page + ': missing alt');
    for (const key of ['src', 'href']) {
        if (attrs[key]) urls.push([page, attrs[key]]);
    }
    if (attrs.srcset) {
        for (const src of attrs.srcset.split(',')) urls.push([page, src.trim().split(' ')[0]]);
    }
    if (attrs['aria-controls']) urls.push([page, '#' + attrs['aria-controls']]);
    if (attrs['aria-labelledby']) urls.push([page, '#' + attrs['aria-labelledby']]);
    for (const child of node.childNodes ?? []) inspect(child, ids, page);
}

for (const file of readdirSync('dist', { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    const page = '/' + file.replaceAll('\\', '/').replace(/index\.html$/, '');
    const html = read('dist/' + file);
    const ids = new Set();
    pages.set(page, ids);
    inspect(parse(html), ids, page);
    assert.equal(html.match(/<h1[ >]/g)?.length, 1, page);
    assert(html.includes('lang="zh-Hant"') && html.includes('property="og:image"'), page);
    if (page !== '/404.html') assert(sitemap.includes('<loc>' + new URL(page, host) + '</loc>'), page);
}

for (const [page, link] of urls) {
    const target = new URL(link, new URL(page, host));
    if (target.origin !== host.origin || target.pathname === '/zjans') continue;
    const { pathname, hash } = target;
    assert(pages.has(pathname) || (!pathname.endsWith('/') && existsSync('dist' + pathname)), page + ' → ' + link);
    if (hash) assert(pages.get(pathname)?.has(hash.slice(1)), page + ' → ' + link);
}

for (const path of ['/', '/404.html', '/articles/', '/works/', '/works/artworks/', '/projects/']) {
    assert(pages.has(path), 'Missing route ' + path);
}
assert(existsSync('dist/share.png'));
assert(!read('dist/index.html').includes('/terrain.'), 'Three.js must be loaded on demand');
assert.equal(new Set(JSON.parse(read('src/data/artworks.json')).flatMap(g => g.artworks.map(a => a.slug))).size,
    read('dist/works/artworks/index.html').match(/data-art=/g)?.length);
console.log(`Verified ${pages.size} pages and ${urls.length} references (external destinations excluded).`);
