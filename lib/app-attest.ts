// Whether a request really came from Leaf on a real iPhone (Apple's App Attest).
// Free pieces for reading are only for the app, and the address the app posts to
// is as public as any other, so Leaf sends proof with the request:
//
//   1. it asks for a challenge, a number that's good for ten minutes;
//   2. it makes a key in the iPhone's Secure Enclave and has Apple sign a
//      statement about it: this key belongs to this app, made by this team, and
//      it vouches for exactly this challenge and this request;
//   3. the server checks that statement here, and nothing is kept.
//
// The steps and their order are Apple's: "Validating apps that connect to your
// server". One statement covers one request, so there's no key to store and
// nothing to replay: the same bytes again are the same request again, which the
// rewards already answer once. Tests: `node --test scripts/app-attest.test.mjs`,
// with the sample from Apple's Attestation Object Validation Guide.

import { X509Certificate, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** Apple App Attestation Root CA, from apple.com/certificateauthority. Public, and good until 2045. */
const APPLE_ROOT = `-----BEGIN CERTIFICATE-----
MIICITCCAaegAwIBAgIQC/O+DvHN0uD7jG5yH2IXmDAKBggqhkjOPQQDAzBSMSYw
JAYDVQQDDB1BcHBsZSBBcHAgQXR0ZXN0YXRpb24gUm9vdCBDQTETMBEGA1UECgwK
QXBwbGUgSW5jLjETMBEGA1UECAwKQ2FsaWZvcm5pYTAeFw0yMDAzMTgxODMyNTNa
Fw00NTAzMTUwMDAwMDBaMFIxJjAkBgNVBAMMHUFwcGxlIEFwcCBBdHRlc3RhdGlv
biBSb290IENBMRMwEQYDVQQKDApBcHBsZSBJbmMuMRMwEQYDVQQIDApDYWxpZm9y
bmlhMHYwEAYHKoZIzj0CAQYFK4EEACIDYgAERTHhmLW07ATaFQIEVwTtT4dyctdh
NbJhFs/Ii2FdCgAHGbpphY3+d8qjuDngIN3WVhQUBHAoMeQ/cLiP1sOUtgjqK9au
Yen1mMEvRq9Sk3Jm5X8U62H+xTD3FE9TgS41o0IwQDAPBgNVHRMBAf8EBTADAQH/
MB0GA1UdDgQWBBSskRBTM72+aEH/pwyp5frq5eWKoTAOBgNVHQ8BAf8EBAMCAQYw
CgYIKoZIzj0EAwMDaAAwZQIwQgFGnByvsiVbpTKwSga0kP0e8EeDS4+sQmTvb7vn
53O5+FRXgeLhpJ06ysC5PrOyAjEAp5U4xDgEgllF7En3VcE3iexZZtKeYnpqtijV
oyFraWVIyd/dganmrduC1bmTBGwD
-----END CERTIFICATE-----`;

/** Marks a key made by an app from TestFlight or the App Store. Builds run from Xcode carry another one. */
const PRODUCTION = Buffer.from('appattest\0\0\0\0\0\0\0', 'latin1');
const NONCE_EXTENSION = '1.2.840.113635.100.8.2';
const CHALLENGE_LASTS = 10 * 60_000;

const sha256 = (...parts: Uint8Array[]) => {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part);
  return hash.digest();
};
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && timingSafeEqual(a, b);

// MARK: The challenge

/** A challenge only this server could have written, with the time in it, so none has to be stored. */
export function newChallenge(secret: string, now = Date.now()): string {
  const body = Buffer.alloc(24);
  body.writeBigUInt64BE(BigInt(now));
  randomBytes(16).copy(body, 8);
  return Buffer.concat([body, sealed(secret, body)]).toString('base64url');
}

export function challengeIsFresh(challenge: string, secret: string, now = Date.now()): boolean {
  const raw = Buffer.from(challenge, 'base64url');
  if (raw.length !== 56 || !same(raw.subarray(24), sealed(secret, raw.subarray(0, 24)))) return false;
  const age = now - Number(raw.readBigUInt64BE(0));
  return age >= 0 && age <= CHALLENGE_LASTS;
}

const sealed = (secret: string, body: Uint8Array) =>
  createHmac('sha256', secret).update('leaf challenge').update(body).digest();

// MARK: The proof

/** What Leaf has Apple vouch for: this challenge and this request, letter for letter. */
export const requestHash = (challenge: string, request: string) => sha256(Buffer.from(`${challenge}\n${request}`, 'utf8'));

export type Attestation = {
  /** The key's id, in base64, as DCAppAttestService names it. */
  key: string;
  /** Apple's statement, in base64. */
  attestation: string;
  /** What was passed as clientDataHash. */
  clientDataHash: Uint8Array;
  /** Team id, a full stop and the bundle id. */
  appId: string;
};

/** Throws, saying which step failed, unless Apple vouches for this key, this app and this request. */
export function checkAttestation(proof: Attestation, { now = Date.now(), root = APPLE_ROOT } = {}): void {
  const key = Buffer.from(proof.key, 'base64');
  const object = readCbor(Buffer.from(proof.attestation, 'base64'));
  const statement = field(object, 'attStmt');
  const authData = field(object, 'authData');
  const x5c = field(statement, 'x5c');
  if (field(object, 'fmt') !== 'apple-appattest') throw new Error('attestation: format');
  if (!Buffer.isBuffer(authData) || authData.length < 87) throw new Error('attestation: authenticator data');
  if (!Array.isArray(x5c) || x5c.length < 2 || x5c.length > 4 || !x5c.every((c): c is Buffer => Buffer.isBuffer(c))) {
    throw new Error('attestation: certificates');
  }

  // 1. The certificates lead to Apple's root.
  const chain = [...x5c.map((der) => new X509Certificate(der)), new X509Certificate(root)];
  chain.forEach((certificate, i) => {
    const issuer = chain[i + 1] ?? certificate;
    if (!certificate.checkIssued(issuer) || !certificate.verify(issuer.publicKey)) throw new Error('attestation: chain');
    if (certificate.ca !== i > 0) throw new Error('attestation: chain');
    if (now < Date.parse(certificate.validFrom) || now > Date.parse(certificate.validTo)) throw new Error('attestation: expired');
  });
  const leaf = chain[0];

  // 2 to 4. The certificate was made for this request.
  if (!same(nonceIn(leaf.raw), sha256(authData, proof.clientDataHash))) throw new Error('attestation: nonce');

  // 5. The key is the certificate's.
  const { x, y } = leaf.publicKey.export({ format: 'jwk' });
  const point = Buffer.concat([Buffer.from([4]), Buffer.from(x ?? '', 'base64url'), Buffer.from(y ?? '', 'base64url')]);
  if (!same(sha256(point), key)) throw new Error('attestation: key');

  // 6 to 9. It's Leaf's, never used before, from TestFlight or the App Store.
  if (!same(authData.subarray(0, 32), sha256(Buffer.from(proof.appId, 'utf8')))) throw new Error('attestation: app');
  if (authData.readUInt32BE(33) !== 0) throw new Error('attestation: counter');
  if (!same(authData.subarray(37, 53), PRODUCTION)) throw new Error('attestation: environment');
  if (authData.readUInt16BE(53) !== 32 || !same(authData.subarray(55, 87), key)) throw new Error('attestation: credential');
}

// MARK: Reading DER

type Tlv = { tag: number; value: Buffer; next: number };

function readDer(data: Buffer, at = 0): Tlv {
  const tag = data[at];
  let length = data[at + 1];
  let start = at + 2;
  if (length === undefined) throw new Error('attestation: der');
  if (length & 0x80) {
    const bytes = length & 0x7f;
    if (bytes < 1 || bytes > 4 || start + bytes > data.length) throw new Error('attestation: der');
    length = data.readUIntBE(start, bytes);
    start += bytes;
  }
  if (start + length > data.length) throw new Error('attestation: der');
  return { tag, value: data.subarray(start, start + length), next: start + length };
}

function* derItems(data: Buffer): Generator<Tlv> {
  for (let at = 0; at < data.length; ) {
    const item = readDer(data, at);
    yield item;
    at = item.next;
  }
}

function readOid(value: Buffer): string {
  const numbers: number[] = [];
  let n = 0;
  for (const byte of value) {
    n = n * 128 + (byte & 0x7f);
    if (!(byte & 0x80)) {
      numbers.push(n);
      n = 0;
    }
  }
  const [first = 0, ...rest] = numbers;
  const top = Math.min(2, Math.floor(first / 40));
  return [top, first - top * 40, ...rest].join('.');
}

/** The nonce Apple put in the certificate: SEQUENCE { [1] { OCTET STRING } } in its own extension. */
function nonceIn(certificate: Buffer): Buffer {
  const body = readDer(readDer(certificate).value);
  const extensions = [...derItems(body.value)].find((item) => item.tag === 0xa3);
  if (!extensions) throw new Error('attestation: extension');
  for (const extension of derItems(readDer(extensions.value).value)) {
    const parts = [...derItems(extension.value)];
    if (parts[0]?.tag !== 0x06 || readOid(parts[0].value) !== NONCE_EXTENSION) continue;
    const holder = readDer(parts[parts.length - 1].value);
    const string = readDer(readDer(holder.value).value);
    if (holder.tag !== 0x30 || string.tag !== 0x04) break;
    return string.value;
  }
  throw new Error('attestation: extension');
}

// MARK: Reading CBOR

type Cbor = number | string | boolean | null | Buffer | Cbor[] | Map<Cbor, Cbor>;

function field(value: Cbor | undefined, name: string): Cbor | undefined {
  return value instanceof Map ? value.get(name) : undefined;
}

/** The part of CBOR an attestation uses: whole numbers, bytes, text, lists and maps, all with their lengths given. */
function readCbor(data: Buffer): Cbor {
  let at = 0;
  const take = (count: number) => {
    if (at + count > data.length) throw new Error('attestation: cbor');
    at += count;
    return data.subarray(at - count, at);
  };
  const read = (depth: number): Cbor => {
    if (depth > 8) throw new Error('attestation: cbor');
    const head = take(1)[0];
    const kind = head >> 5;
    const short = head & 0x1f;
    if (kind === 7) {
      if (short === 20 || short === 21) return short === 21;
      if (short === 22) return null;
      throw new Error('attestation: cbor');
    }
    if (short > 26) throw new Error('attestation: cbor');
    const size = short < 24 ? short : take(1 << (short - 24)).readUIntBE(0, 1 << (short - 24));
    switch (kind) {
      case 0:
        return size;
      case 1:
        return -1 - size;
      case 2:
        return take(size);
      case 3:
        return take(size).toString('utf8');
      case 4: {
        const list: Cbor[] = [];
        for (let i = 0; i < size; i += 1) list.push(read(depth + 1));
        return list;
      }
      case 5: {
        const map = new Map<Cbor, Cbor>();
        for (let i = 0; i < size; i += 1) map.set(read(depth + 1), read(depth + 1));
        return map;
      }
      default:
        throw new Error('attestation: cbor');
    }
  };
  return read(0);
}
