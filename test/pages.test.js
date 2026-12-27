import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blogFor } from '../src/content.js';

const script = readFileSync(new URL('../public/404.html', import.meta.url), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const sentTo = (address) => {
  const url = new URL(address);
  let to = null;
  const { hostname, pathname, search, hash } = url;
  Function('location', script)({ hostname, pathname, search, hash, replace: (next) => { to = next; } });
  return to;
};

test('old post addresses reach the blog, before and after the move', () => {
  const post = '/2015/05/02/nokia-6110/?a=1#more';
  assert.equal(sentTo(`https://johnflux.github.io/homepage${post}`), `https://johnflux.com${post}`);
  assert.equal(sentTo(`https://johnflux.com${post}`), `https://blog.johnflux.com${post}`);
  assert.equal(sentTo(`https://www.johnflux.com${post}`), `https://blog.johnflux.com${post}`);
  assert.equal(sentTo('https://johnflux.com/nothing-here'), null);
  assert.equal(sentTo('https://johnflux.github.io/homepage/nothing-here'), null);
});

test('links to the blog follow it', () => {
  assert.equal(blogFor('johnflux.github.io'), 'https://johnflux.com');
  assert.equal(blogFor('johnflux.com'), 'https://blog.johnflux.com');
  assert.equal(blogFor(''), 'https://johnflux.com');
});
