// The check in lib/app-attest.ts. Run with: node --test scripts/app-attest.test.mjs
// Apple's sample is real, so the pinned root and every step are tested on what Apple signs. The faked ones use a chain
// made here with openssl, the only way to change one thing at a time.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, createPublicKey } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { challengeIsFresh, checkAttestation, newChallenge, requestHash } from '../lib/app-attest.ts';

const sha256 = (data) => createHash('sha256').update(data).digest();

// Attestation Object Validation Guide, developer.apple.com, read 24 Dec 2026.
const sample = {
  key: 'zgSY9YSD+7TaDXssY6WlOPVS1K3Lmk+pFhlcSWE+ZV0=',
  attestation: readFileSync(new URL('./app-attest-sample.txt', import.meta.url), 'utf8').trim(),
  // The guide passes the challenge itself where an app passes its hash.
  clientDataHash: Buffer.from('example_server_challenge'),
  appId: '1234567890.com.example.myapp',
};
const sampleTime = Date.parse('2026-04-21T18:13:12Z');

test('Apple’s own sample passes', () => {
  checkAttestation(sample, { now: sampleTime });
});

test('Apple’s sample fails when anything about it is wrong', () => {
  const at = { now: sampleTime };
  assert.throws(() => checkAttestation(sample), /expired/);
  assert.throws(() => checkAttestation({ ...sample, appId: 'M46ZNP323Y.com.norvodesigns.leaf' }, at), /app/);
  assert.throws(() => checkAttestation({ ...sample, clientDataHash: Buffer.from('another') }, at), /nonce/);
  assert.throws(() => checkAttestation({ ...sample, key: sha256('another').toString('base64') }, at), /key/);
  const bytes = Buffer.from(sample.attestation, 'base64');
  for (const cut of [0, 1, 40, 900, bytes.length - 1]) {
    assert.throws(() => checkAttestation({ ...sample, attestation: bytes.subarray(0, cut).toString('base64') }, at));
  }
  // One flipped bit in the certificate that carries the nonce.
  bytes[200] ^= 1;
  assert.throws(() => checkAttestation({ ...sample, attestation: bytes.toString('base64') }, at));
});

// MARK: A chain made here

const dir = mkdtempSync(join(tmpdir(), 'attest-'));
after(() => rmSync(dir, { recursive: true, force: true }));
const openssl = (...args) => execFileSync('openssl', args, { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] });
const appId = 'M46ZNP323Y.com.norvodesigns.leaf';

function authority(name, issuer) {
  openssl('ecparam', '-name', 'secp384r1', '-genkey', '-noout', '-out', `${name}.key`);
  writeFileSync(join(dir, `${name}.ext`), 'basicConstraints=critical,CA:TRUE\n');
  openssl('req', '-new', '-key', `${name}.key`, '-subj', `/CN=${name}`, '-out', `${name}.csr`);
  const signer = issuer ? ['-CA', `${issuer}.pem`, '-CAkey', `${issuer}.key`, '-CAcreateserial'] : ['-signkey', `${name}.key`];
  openssl('x509', '-req', '-in', `${name}.csr`, ...signer, '-days', '30', '-extfile', `${name}.ext`, '-out', `${name}.pem`);
}
authority('root');
authority('middle', 'root');
authority('stranger');
const root = readFileSync(join(dir, 'root.pem'), 'utf8');

const head = (kind, size) => {
  if (size < 24) return Buffer.from([(kind << 5) | size]);
  if (size < 256) return Buffer.from([(kind << 5) | 24, size]);
  return Buffer.from([(kind << 5) | 25, size >> 8, size & 255]);
};
const text = (value) => Buffer.concat([head(3, Buffer.byteLength(value)), Buffer.from(value)]);
const bytes = (value) => Buffer.concat([head(2, value.length), value]);
const der = (name) => Buffer.from(openssl('x509', '-in', `${name}.pem`, '-outform', 'DER'));

let count = 0;
/** What an iPhone would send for these bytes, with any one part changed. */
function attest(clientDataHash, { app = appId, counter = 0, environment = 'appattest\0\0\0\0\0\0\0', issuer = 'middle', ca = false } = {}) {
  const name = `leaf${(count += 1)}`;
  openssl('ecparam', '-name', 'prime256v1', '-genkey', '-noout', '-out', `${name}.key`);
  const { x, y } = createPublicKey(readFileSync(join(dir, `${name}.key`))).export({ format: 'jwk' });
  const key = sha256(Buffer.concat([Buffer.from([4]), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')]));
  const uses = Buffer.alloc(4);
  uses.writeUInt32BE(counter);
  const authData = Buffer.concat([sha256(app), Buffer.from([0x40]), uses, Buffer.from(environment, 'latin1'), Buffer.from([0, 32]), key]);
  const nonce = sha256(Buffer.concat([authData, clientDataHash])).toString('hex');
  writeFileSync(join(dir, `${name}.ext`), `basicConstraints=critical,CA:${ca ? 'TRUE' : 'FALSE'}\n1.2.840.113635.100.8.2=DER:3024a1220420${nonce}\n`);
  openssl('req', '-new', '-key', `${name}.key`, '-subj', `/CN=${name}`, '-out', `${name}.csr`);
  openssl('x509', '-req', '-in', `${name}.csr`, '-CA', `${issuer}.pem`, '-CAkey', `${issuer}.key`, '-CAcreateserial', '-days', '3',
    '-extfile', `${name}.ext`, '-out', `${name}.pem`);
  const object = Buffer.concat([
    head(5, 3), text('fmt'), text('apple-appattest'),
    text('attStmt'), head(5, 2), text('x5c'), head(4, 2), bytes(der(name)), bytes(der(issuer)), text('receipt'), bytes(Buffer.alloc(3)),
    text('authData'), bytes(authData),
  ]);
  return { key: key.toString('base64'), attestation: object.toString('base64'), clientDataHash, appId };
}

const secret = 'a secret for the test';
const request = JSON.stringify({ action: 'claim', install: 'ID' });

test('a good proof passes, and covers one request only', () => {
  const challenge = newChallenge(secret);
  const proof = attest(requestHash(challenge, request));
  checkAttestation(proof, { root });
  assert.throws(() => checkAttestation({ ...proof, clientDataHash: requestHash(challenge, `${request} `) }, { root }), /nonce/);
  assert.throws(() => checkAttestation({ ...proof, clientDataHash: requestHash(newChallenge(secret), request) }, { root }), /nonce/);
});

test('someone else’s certificates, app or build are refused', () => {
  const hash = requestHash(newChallenge(secret), request);
  assert.throws(() => checkAttestation(attest(hash)), /chain/, 'not Apple’s root');
  assert.throws(() => checkAttestation(attest(hash, { issuer: 'stranger' }), { root }), /chain/);
  assert.throws(() => checkAttestation(attest(hash, { ca: true }), { root }), /chain/);
  assert.throws(() => checkAttestation(attest(hash, { app: 'ABCDE12345.com.norvodesigns.leaf' }), { root }), /app/);
  assert.throws(() => checkAttestation(attest(hash, { counter: 1 }), { root }), /counter/);
  assert.throws(() => checkAttestation(attest(hash, { environment: 'appattestdevelop' }), { root }), /environment/);
  assert.throws(() => checkAttestation(attest(hash), { root, now: Date.now() + 4 * 86_400_000 }), /expired/);
});

test('a challenge is this server’s and lasts ten minutes', () => {
  const now = Date.now();
  const challenge = newChallenge(secret, now);
  assert.equal(challengeIsFresh(challenge, secret, now + 60_000), true);
  assert.equal(challengeIsFresh(challenge, secret, now + 11 * 60_000), false);
  assert.equal(challengeIsFresh(challenge, secret, now - 60_000), false);
  assert.equal(challengeIsFresh(challenge, 'another secret', now), false);
  assert.equal(challengeIsFresh(`A${challenge.slice(1)}`, secret, now) && challenge[0] !== 'A', false);
  assert.equal(challengeIsFresh('', secret, now), false);
});
