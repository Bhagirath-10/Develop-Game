// Which server addresses the page may open: plain ws:// only at home, wss:// for the rest (doc 19), tricky ones too;
// and the Android app's own check (MainActivity.java) keeps the same rule.   node --test (in server/sabha)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readServer, serverUrl, safeUrl, homeHost, SabhaNet } from '../../../preview/src/net/sabha_net.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const loc = (href) => { const u = new URL(href); return { protocol: u.protocol, host: u.host, hostname: u.hostname }; };

test('home addresses: plain ws:// is allowed, typed with or without it', () => {
  for (const [typed, url] of [
    ['192.168.43.10:8787', 'ws://192.168.43.10:8787/sabha'], ['ws://192.168.43.10:8787', 'ws://192.168.43.10:8787/sabha'],
    ['http://192.168.43.10:8787/', 'ws://192.168.43.10:8787/sabha'], [' 10.0.0.5 ', 'ws://10.0.0.5/sabha'], ['172.16.0.1:1', 'ws://172.16.0.1:1/sabha'],
    ['172.31.255.255', 'ws://172.31.255.255/sabha'], ['169.254.7.7', 'ws://169.254.7.7/sabha'], ['localhost:8787', 'ws://localhost:8787/sabha'],
    ['127.0.0.1:8787', 'ws://127.0.0.1:8787/sabha'], ['WS://LocalHost:8787/sabha?x=1#y', 'ws://localhost:8787/sabha'], ['[::1]:8787', 'ws://[::1]:8787/sabha'],
  ]) assert.deepEqual(readServer(typed, null), { url }, typed);
});

test('the internet: a name or a public address without a scheme becomes wss://; a typed ws:// or http:// is refused', () => {
  for (const [typed, url] of [
    ['play.example.org', 'wss://play.example.org/sabha'], ['wss://play.example.org', 'wss://play.example.org/sabha'], ['https://play.example.org/room', 'wss://play.example.org/room'],
    ['8.8.8.8:8787', 'wss://8.8.8.8:8787/sabha'], ['play.example.org:443', 'wss://play.example.org/sabha'], ['laptop.local:8787', 'wss://laptop.local:8787/sabha'],
  ]) assert.deepEqual(readServer(typed, null), { url }, typed);
  for (const bad of ['ws://play.example.org', 'http://play.example.org', 'ws://8.8.8.8:8787',
    'ws://172.15.0.1', 'ws://172.32.0.1', 'ws://192.169.0.1', 'ws://192.167.1.1', 'ws://11.0.0.1', 'ws://9.255.255.255', 'ws://169.253.0.1', 'ws://169.255.0.1', 'ws://128.0.0.1', 'ws://0.0.0.0', 'ws://255.255.255.255',
    'ws://192.168.1.1.evil.example', 'ws://10.evil.example', 'ws://localhost.evil.example', 'ws://evil.example/192.168.1.1', 'ws://evil.example?192.168.1.1', 'ws://evil.example#192.168.1.1',
    'ws://134744072', 'ws://0x08080808', 'ws://[2001:db8::1]', 'ws://[::ffff:8.8.8.8]', 'ws://[::ffff:192.168.1.1]', 'ws://[fd00::1]', 'ws://laptop.local'])
    assert.deepEqual(readServer(bad, null), { why: 'unsafe' }, bad);
});

test('tricky spellings: a home address written as a number is still home; hidden parts and other kinds are refused', () => {
  assert.equal(serverUrl('ws://3232235777', null), 'ws://192.168.1.1/sabha');
  assert.equal(serverUrl('ws://0x7f.1', null), 'ws://127.0.0.1/sabha');
  assert.equal(serverUrl('ws://１９２.168.1.1', null), 'ws://192.168.1.1/sabha', 'full-width digits');
  for (const bad of ['ws://192.168.1.1@evil.example', '192.168.1.1@evil.example', 'ws://user:pw@192.168.1.1', 'ws://192.168.1.1\\@evil.example', 'ws://192.168.1.1 .evil.example',
    'ws://evil.example\n192.168.1.1', 'file:///etc/passwd', 'ftp://192.168.1.1', 'javascript:alert(1)', 'data:text/html,x', 'ws://', '://', 'ws://[', 'x'.repeat(5000), '300.300.300.300', 'ws://192.168.1.1:99999'])
    assert.equal(serverUrl(bad, null), '', bad.slice(0, 60));
  for (const odd of [undefined, null, 0, {}, []]) assert.equal(serverUrl(odd, null), '');
});

test('nothing typed: the server that served the page, by the same rule; the app has none', () => {
  assert.equal(serverUrl('', loc('http://192.168.1.5:8787/')), 'ws://192.168.1.5:8787/sabha');
  assert.equal(serverUrl('', loc('https://play.example.org/')), 'wss://play.example.org/sabha');
  assert.deepEqual(readServer('', loc('http://play.example.org/')), { why: 'unsafe' });
  assert.deepEqual(readServer('', loc('https://appassets.androidplatform.net/index.html')), { why: 'server' });
});

test('the last gate: a connection to a plain internet address is never opened, whoever asks', async () => {
  const opened = []; const keep = globalThis.WebSocket;
  globalThis.WebSocket = class { constructor(u) { opened.push(u); setTimeout(() => this.onerror && this.onerror({}), 1); } close() {} };
  try {
    const n = new SabhaNet();
    for (const bad of ['ws://evil.example/sabha', 'ws://8.8.8.8/sabha', 'http://192.168.1.1/', 'nonsense', undefined, 'ws://a@192.168.1.1/']) await assert.rejects(n.connect(bad), /unsafe/);
    assert.deepEqual(opened, []);
    await assert.rejects(n.connect('ws://192.168.1.1/sabha'), /offline/); await assert.rejects(n.connect('wss://play.example.org/sabha'), /offline/);
    assert.equal(opened.length, 2);
    // the app's own lock says no: the page opens nothing
    globalThis.window = { RathayugaNet: { home: () => false } };
    await assert.rejects(n.connect('ws://192.168.1.1/sabha'), /unsafe/); assert.equal(opened.length, 2);
  } finally { globalThis.WebSocket = keep; delete globalThis.window; }
});

test('one door only: no other file of the page opens a WebSocket, and the app starts with ws:// shut', () => {
  const src = path.join(ROOT, 'preview', 'src'); const found = [];
  for (const f of fs.readdirSync(src, { recursive: true })) if (/\.js$/.test(f) && /new\s+WebSocket\b/.test(fs.readFileSync(path.join(src, f), 'utf8'))) found.push(String(f).split(path.sep).join('/'));
  assert.deepEqual(found, ['net/sabha_net.js']);
  const java = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/com/rathayuga/preview/MainActivity.java'), 'utf8');
  assert.equal((java.match(/MIXED_CONTENT_ALWAYS_ALLOW/g) || []).length, 1); assert.match(java, /ok \? WebSettings\.MIXED_CONTENT_ALWAYS_ALLOW : WebSettings\.MIXED_CONTENT_NEVER_ALLOW/);
  assert.match(java, /s\.setMixedContentMode\(WebSettings\.MIXED_CONTENT_NEVER_ALLOW\)/);
  assert.ok(safeUrl('ws://10.1.2.3/sabha') && !safeUrl('ws://1.2.3.4/sabha') && homeHost('10.1.2.3') && !homeHost('10.1.2'));
});
