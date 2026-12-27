import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLOG, links, posts } from '../src/content.js';

const page = readFileSync(new URL('../public/404.html', import.meta.url), 'utf8');
const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];

// Opens an address in a browser tab, and says where the page sends it.
const tab = () => {
  const kept = {};
  const sessionStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); } };
  return (address) => {
    let to = null;
    const { hostname, pathname, search, hash } = new URL(address);
    Function('location', 'sessionStorage', script)({ hostname, pathname, search, hash, replace: (next) => { to = next; } }, sessionStorage);
    return to;
  };
};

test('old post addresses reach the blog, before and after the move', () => {
  const post = '/2015/05/02/nokia-6110/?a=1#more';
  for (const home of ['https://johnflux.github.io/homepage', 'https://johnflux.com', 'https://www.johnflux.com']) {
    assert.equal(tab()(home + post), BLOG + post);
    assert.equal(tab()(`${home}/about/`), `${BLOG}/about/`);
    assert.equal(tab()(`${home}/nothing-here`), null);
  }
});

test('a visitor the blog sends straight back is not sent round again', () => {
  const open = tab();
  assert.ok(open('https://johnflux.com/2015/05/02/nokia-6110/'));
  assert.equal(open('https://johnflux.com/2015/05/02/nokia-6110/'), null);
  assert.ok(open('https://johnflux.com/2018/01/11/another-post/'));
});

test('every blog link goes to the blog, and none to johnflux.com', () => {
  for (const url of [links.blog, links.about, ...posts.map((p) => p.url)]) assert.ok(url.startsWith(BLOG), url);
  assert.ok(!Object.values(links).some((url) => /\/\/(www\.|blog\.)?johnflux\.com/.test(url)));
  assert.ok(!/\/\/(www\.|blog\.)?johnflux\.com/.test(page));
});
