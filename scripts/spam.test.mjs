// Tests the spam screen in apps-script/Spam.gs (no Google services needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = {};
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../apps-script/Spam.gs', import.meta.url), 'utf8'), ctx);
const { spamReason } = ctx;

const real = { form: 'flight', ft: '74', name: 'Pat Example', email: 'pat@example.com', phone: '306 555 0100', dates: 'Any Saturday in June', message: 'My son wants to try it for his birthday.' };

test('a real request passes', () => {
  assert.equal(spamReason(real), '');
  assert.equal(spamReason({ ...real, name: 'Zoë O’Brien-Côté' }), '');
  assert.equal(spamReason({ ...real, message: 'Is the loaned headset included? We fly from Saskatoon.' }), '');
});

test('the hidden field and missing or instant timing are caught', () => {
  assert.equal(spamReason({ ...real, website: 'x' }), 'hidden field filled');
  assert.equal(spamReason({ ...real, ft: undefined }), 'sent without the page');
  assert.equal(spamReason({ ...real, ft: '' }), 'sent without the page');
  assert.match(spamReason({ ...real, ft: '1' }), /^sent 1s/);
  assert.match(spamReason({ ...real, ft: 'abc' }), /^sent/);
});

test('links, foreign script and spam phrases are caught', () => {
  assert.equal(spamReason({ ...real, message: 'See https://spam.example' }), 'link in message');
  assert.equal(spamReason({ ...real, name: 'www.cheap.example' }), 'link in name');
  assert.equal(spamReason({ ...real, message: 'visit best-deals.ru today' }), 'link in message');
  assert.equal(spamReason({ ...real, message: 'Привет' }), 'non-Latin text in message');
  assert.equal(spamReason({ ...real, message: 'We offer SEO services' }), '"SEO" in message');
  assert.equal(spamReason({ ...real, gift_message: 'Get your first page of Google ranking' }), '"first page of Google" in gift_message');
});

test('name copied from the email is caught', () => {
  assert.equal(spamReason({ ...real, name: 'pat@example.com' }), 'name is the email address');
});
