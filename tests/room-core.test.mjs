import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const indexHtmlPath = path.resolve(__dirname, '..', 'index.html');
const html = fs.readFileSync(indexHtmlPath, 'utf8');

function loadPlanningPokerCore() {
  const match = html.match(/<script id="planning-poker-core">([\s\S]*?)<\/script>/);
  assert.ok(match, 'index.html must contain <script id="planning-poker-core">');
  const sandbox = {
    URL,
    URLSearchParams,
    Uint8Array,
    crypto: globalThis.crypto,
    window: {},
  };
  vm.runInNewContext(match[1], sandbox, { filename: 'index.html#planning-poker-core' });
  assert.ok(sandbox.window.PlanningPokerCore, 'PlanningPokerCore must be exposed on window');
  return sandbox.window.PlanningPokerCore;
}

const Core = loadPlanningPokerCore();

test('display name validation enforces trimmed 1..32 character bounds (AC02)', () => {
  assert.equal(Core.validateDisplayName('').valid, false);
  assert.equal(Core.validateDisplayName('   \t\n  ').valid, false);

  const singleChar = Core.validateDisplayName('A');
  assert.equal(singleChar.valid, true);
  assert.equal(singleChar.value, 'A');

  const trimmedValid = Core.validateDisplayName('  Alice  ');
  assert.equal(trimmedValid.valid, true);
  assert.equal(trimmedValid.value, 'Alice');

  const exactly32 = Core.validateDisplayName('a'.repeat(32));
  assert.equal(exactly32.valid, true);
  assert.equal(exactly32.value.length, 32);

  const padded32 = Core.validateDisplayName(`  ${'a'.repeat(32)}  `);
  assert.equal(padded32.valid, true);
  assert.equal(padded32.value.length, 32);

  const over32 = Core.validateDisplayName('a'.repeat(33));
  assert.equal(over32.valid, false);
  assert.match(over32.error, /32/);

  const xssName = Core.validateDisplayName('<script>alert(1)</script>');
  assert.equal(xssName.valid, true);
  assert.equal(xssName.value, '<script>alert(1)</script>');
});

test('room code generation produces valid slugs matching backend contract (AC04)', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i += 1) {
    const code = Core.generateRoomCode();
    assert.match(code, /^[a-z0-9]{4,32}(-[a-z0-9]{4,32})*$/);
    assert.ok(code.length <= 128);
    seen.add(code);
  }
  assert.ok(seen.size > 190, 'generated room codes should be random');
});

test('room code validation trims, auto-lowercases, and rejects invalid formats (AC06)', () => {
  const validLower = Core.validateRoomCode('xk29-4plm');
  assert.equal(validLower.valid, true);
  assert.equal(validLower.value, 'xk29-4plm');

  const validUpper = Core.validateRoomCode('  XK29-4PLM  ');
  assert.equal(validUpper.valid, true);
  assert.equal(validUpper.value, 'xk29-4plm');

  const minSingleSegment = Core.validateRoomCode('abcd');
  assert.equal(minSingleSegment.valid, true);

  const maxSegment = Core.validateRoomCode('a'.repeat(32));
  assert.equal(maxSegment.valid, true);

  // Total length 128: three 32-char segments + one 29-char segment + 3 dashes = 128
  const exact128 = `${'a'.repeat(32)}-${'b'.repeat(32)}-${'c'.repeat(32)}-${'d'.repeat(29)}`;
  assert.equal(exact128.length, 128);
  assert.equal(Core.validateRoomCode(exact128).valid, true);

  // Total length 129 should fail
  const over128 = `${'a'.repeat(32)}-${'b'.repeat(32)}-${'c'.repeat(32)}-${'d'.repeat(30)}`;
  assert.equal(over128.length, 129);
  assert.equal(Core.validateRoomCode(over128).valid, false);

  const invalidCases = [
    '',
    '   ',
    'abc',
    'abcd-efg',
    'a'.repeat(33),
    '-abcd',
    'abcd-',
    'abcd--efgh',
    'abcd efgh',
    'abcd_efgh',
    'room!123',
  ];
  for (const bad of invalidCases) {
    const res = Core.validateRoomCode(bad);
    assert.equal(res.valid, false, `expected "${bad}" to be rejected`);
    assert.ok(res.error.length > 0);
  }
});

test('URL helpers preserve GitHub Pages sub-path and manage ?room= cleanly (AC04, AC05, AC10, AC11)', () => {
  const pagesBase = 'https://ai-assisted-coding-training.github.io/ai-assisted-training-belfast-five-alive/';
  const inviteUrl = Core.buildShareableRoomUrl(pagesBase, 'xk29-4plm');
  assert.equal(
    inviteUrl,
    'https://ai-assisted-coding-training.github.io/ai-assisted-training-belfast-five-alive/?room=xk29-4plm'
  );

  assert.equal(Core.getRoomCodeFromSearch('?room=xk29-4plm'), 'xk29-4plm');
  assert.equal(Core.getRoomCodeFromSearch('?foo=1&room=XK29-4PLM'), 'XK29-4PLM');
  assert.equal(Core.getRoomCodeFromSearch('?room='), null);
  assert.equal(Core.getRoomCodeFromSearch(''), null);

  const cleaned = Core.buildCleanEntryUrl(inviteUrl);
  assert.equal(cleaned, pagesBase);
});

test('WebSocket URL encodes room, display name, and fibonacci deck cleanly', () => {
  const wsUrl = Core.buildWebSocketUrl(Core.CONFIG.WS_ENDPOINT, {
    roomId: 'xk29-4plm',
    displayName: 'Alice <dev> & Co',
    deck: 'fibonacci',
  });
  assert.equal(
    wsUrl,
    'wss://planning-poker-backend-ymq7.onrender.com/ws?room=xk29-4plm&name=Alice%20%3Cdev%3E%20%26%20Co&deck=fibonacci'
  );
});

test('duplicate display names receive deterministic, unique fun adjective tags (AC09)', () => {
  const uniqueUsers = [
    { id: 'u-1', name: 'Alice', hasVoted: false },
    { id: 'u-2', name: 'Bob', hasVoted: false },
  ];
  const uniqueResult = Core.disambiguateParticipants(uniqueUsers);
  assert.equal(uniqueResult[0].funTag, null);
  assert.equal(uniqueResult[0].displayLabel, 'Alice');
  assert.equal(uniqueResult[1].funTag, null);
  assert.equal(uniqueResult[1].displayLabel, 'Bob');

  const duplicateUsers = [
    { id: 'user-alpha', name: 'Alice', hasVoted: false },
    { id: 'user-beta', name: 'Bob', hasVoted: false },
    { id: 'user-gamma', name: 'alice', hasVoted: false },
  ];
  const res1 = Core.disambiguateParticipants(duplicateUsers);
  const res2 = Core.disambiguateParticipants([...duplicateUsers].reverse());

  // Unique user remains untagged
  assert.equal(res1[1].funTag, null);
  assert.equal(res1[1].displayLabel, 'Bob');

  // Both Alices get non-empty, distinct fun tags
  assert.ok(res1[0].funTag);
  assert.ok(res1[2].funTag);
  assert.notEqual(res1[0].funTag, res1[2].funTag);
  assert.equal(res1[0].displayLabel, `${res1[0].funTag} Alice`);
  assert.equal(res1[2].displayLabel, `${res1[2].funTag} alice`);

  // Order-independent determinism across clients
  const res2ById = new Map(res2.map((u) => [u.id, u.funTag]));
  assert.equal(res2ById.get('user-alpha'), res1[0].funTag);
  assert.equal(res2ById.get('user-gamma'), res1[2].funTag);

  // Stress test: > adjective list size all with same name still produces unique tags
  const crowd = Array.from({ length: 45 }, (_, i) => ({
    id: `user-${i}`,
    name: 'Alex',
    hasVoted: false,
  }));
  const crowdResult = Core.disambiguateParticipants(crowd);
  const distinctLabels = new Set(crowdResult.map((u) => u.displayLabel));
  assert.equal(distinctLabels.size, 45);
});

test('replaceRoomState replaces snapshots wholesale without stale merges (AC08)', () => {
  const first = Core.replaceRoomState({
    type: 'state',
    hostId: 'u-1',
    revealed: false,
    deck: 'fibonacci',
    users: [
      { id: 'u-1', name: 'Alice', hasVoted: false },
      { id: 'u-2', name: 'Bob', hasVoted: false },
    ],
    votes: null,
  });
  assert.equal(first.users.length, 2);
  assert.equal(first.votes, null);

  const second = Core.replaceRoomState({
    type: 'state',
    hostId: 'u-1',
    revealed: false,
    users: [{ id: 'u-1', name: 'Alice', hasVoted: false }],
    votes: null,
  });
  assert.equal(second.users.length, 1);
  assert.equal(second.users[0].id, 'u-1');
  assert.equal(second.deck, undefined);
});

test('index.html enforces XSS safety and avoids cross-origin /health fetch', () => {
  assert.doesNotMatch(html, /\binnerHTML\b/);
  assert.doesNotMatch(html, /\bouterHTML\b/);
  assert.doesNotMatch(html, /\binsertAdjacentHTML\b/);
  assert.doesNotMatch(html, /fetch\s*\([^)]*\/health/);
});
