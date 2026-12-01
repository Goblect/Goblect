/// <reference lib="webworker" />
/**
 * Goblect — Dedicated Cryptographic & File-Processing Web Worker
 * ─────────────────────────────────────────────────────────────────────────────
 * Offloads CPU/memory-intensive operations from the UI thread with structured
 * progress events and cancellation via worker termination.
 */

import { sha256, sha384, sha512 } from '@noble/hashes/sha2.js';
import { sha3_256, sha3_512 } from '@noble/hashes/sha3.js';
import { blake2b, blake2s } from '@noble/hashes/blake2.js';
import { blake3 } from '@noble/hashes/blake3.js';
import { sha1, md5 } from '@noble/hashes/legacy.js';
import { argon2id, argon2Verify, bcrypt, bcryptVerify, scrypt } from 'hash-wasm';
import { bytesToBase64, bytesToHex } from '../lib/format';

export type WorkerHashAlgo =
  | 'SHA-256'
  | 'SHA-384'
  | 'SHA-512'
  | 'SHA3-256'
  | 'SHA3-512'
  | 'BLAKE2b'
  | 'BLAKE2s'
  | 'BLAKE3'
  | 'SHA-1'
  | 'MD5';

export type WorkerRequest =
  | {
      id: string;
      type: 'hash-file';
      file: File;
      algorithms: WorkerHashAlgo[];
    }
  | {
      id: string;
      type: 'diff-files';
      fileA: File;
      fileB: File;
      maxDiffSamples?: number;
    }
  | {
      id: string;
      type: 'kdf-hash';
      algorithm: 'argon2id' | 'scrypt' | 'bcrypt' | 'pbkdf2';
      password: string;
      saltBytes?: Uint8Array;
      params: {
        memoryKiB?: number;
        iterations?: number;
        parallelism?: number;
        hashLength?: number;
        scryptN?: number;
        scryptR?: number;
        scryptP?: number;
        bcryptCost?: number;
      };
    }
  | {
      id: string;
      type: 'kdf-verify';
      algorithm: 'argon2id' | 'bcrypt';
      password: string;
      encodedHash: string;
    };

function createHasher(algo: WorkerHashAlgo) {
  switch (algo) {
    case 'SHA-256':
      return sha256.create();
    case 'SHA-384':
      return sha384.create();
    case 'SHA-512':
      return sha512.create();
    case 'SHA3-256':
      return sha3_256.create();
    case 'SHA3-512':
      return sha3_512.create();
    case 'BLAKE2b':
      return blake2b.create({ dkLen: 64 });
    case 'BLAKE2s':
      return blake2s.create({ dkLen: 32 });
    case 'BLAKE3':
      return blake3.create({ dkLen: 32 });
    case 'SHA-1':
      return sha1.create();
    case 'MD5':
      return md5.create();
  }
}

function postProgress(id: string, percent: number, stage: string) {
  self.postMessage({ id, type: 'progress', percent, stage });
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    if (req.type === 'hash-file') {
      const CHUNK_SIZE = 1024 * 1024; // 1 MiB incremental chunks
      const total = req.file.size;
      const hashers = req.algorithms.map((algo) => ({
        algo,
        instance: createHasher(algo),
      }));

      let offset = 0;
      if (total === 0) {
        postProgress(req.id, 100, 'Hashing empty file...');
      } else {
        while (offset < total) {
          const slice = req.file.slice(offset, Math.min(offset + CHUNK_SIZE, total));
          const chunk = new Uint8Array(await slice.arrayBuffer());
          for (const h of hashers) {
            h.instance.update(chunk);
          }
          offset += chunk.length;
          postProgress(
            req.id,
            Math.round((offset / total) * 100),
            `Hashing chunks (${Math.round((offset / total) * 100)}%)...`,
          );
        }
      }

      const digests = hashers.map((h) => {
        const out = h.instance.digest();
        return {
          algorithm: h.algo,
          hex: bytesToHex(out),
          base64: bytesToBase64(out),
          bits: out.length * 8,
        };
      });

      self.postMessage({ id: req.id, type: 'result', result: digests });
      return;
    }

    if (req.type === 'diff-files') {
      const CHUNK_SIZE = 512 * 1024;
      const maxLen = Math.max(req.fileA.size, req.fileB.size);
      const minLen = Math.min(req.fileA.size, req.fileB.size);
      const maxSamples = req.maxDiffSamples ?? 100;

      const shaA = sha256.create();
      const shaB = sha256.create();
      const samples: { offset: number; byteA: number | null; byteB: number | null }[] = [];
      let totalDiffBytes = Math.abs(req.fileA.size - req.fileB.size);

      let offset = 0;
      while (offset < maxLen) {
        const endA = Math.min(offset + CHUNK_SIZE, req.fileA.size);
        const endB = Math.min(offset + CHUNK_SIZE, req.fileB.size);
        const [bufA, bufB] = await Promise.all([
          offset < req.fileA.size
            ? req.fileA.slice(offset, endA).arrayBuffer().then((b) => new Uint8Array(b))
            : Promise.resolve(new Uint8Array(0)),
          offset < req.fileB.size
            ? req.fileB.slice(offset, endB).arrayBuffer().then((b) => new Uint8Array(b))
            : Promise.resolve(new Uint8Array(0)),
        ]);

        if (bufA.length > 0) shaA.update(bufA);
        if (bufB.length > 0) shaB.update(bufB);

        const common = Math.min(bufA.length, bufB.length);
        for (let i = 0; i < common; i++) {
          if (bufA[i] !== bufB[i]) {
            totalDiffBytes++;
            if (samples.length < maxSamples) {
              samples.push({ offset: offset + i, byteA: bufA[i], byteB: bufB[i] });
            }
          }
        }

        if (bufA.length !== bufB.length && samples.length < maxSamples) {
          const tailStart = common;
          const tailLen = Math.max(bufA.length, bufB.length);
          for (let i = tailStart; i < tailLen && samples.length < maxSamples; i++) {
            samples.push({
              offset: offset + i,
              byteA: i < bufA.length ? bufA[i] : null,
              byteB: i < bufB.length ? bufB[i] : null,
            });
          }
        }

        offset += CHUNK_SIZE;
        postProgress(
          req.id,
          maxLen === 0 ? 100 : Math.min(100, Math.round((offset / maxLen) * 100)),
          'Comparing file chunks...',
        );
      }

      const hashA = bytesToHex(shaA.digest());
      const hashB = bytesToHex(shaB.digest());
      self.postMessage({
        id: req.id,
        type: 'result',
        result: {
          exactByteMatch:
            req.fileA.size === req.fileB.size && totalDiffBytes === 0 && hashA === hashB,
          sizeA: req.fileA.size,
          sizeB: req.fileB.size,
          commonBytesCompared: minLen,
          totalDiffBytes,
          truncated: totalDiffBytes > samples.length,
          samples,
          sha256A: hashA,
          sha256B: hashB,
        },
      });
      return;
    }

    if (req.type === 'kdf-hash') {
      postProgress(req.id, 25, `Running ${req.algorithm} in Web Worker...`);
      const salt = req.saltBytes ?? new Uint8Array(16);

      if (req.algorithm === 'argon2id') {
        const memorySize = Math.min(262144, Math.max(1024, req.params.memoryKiB ?? 19456));
        const iterations = Math.min(20, Math.max(1, req.params.iterations ?? 2));
        const parallelism = Math.min(4, Math.max(1, req.params.parallelism ?? 1));
        const hashLength = Math.min(64, Math.max(16, req.params.hashLength ?? 32));

        const encoded = await argon2id({
          password: req.password,
          salt,
          parallelism,
          iterations,
          memorySize,
          hashLength,
          outputType: 'encoded',
        });
        const raw = await argon2id({
          password: req.password,
          salt,
          parallelism,
          iterations,
          memorySize,
          hashLength,
          outputType: 'binary',
        });
        postProgress(req.id, 100, 'Done');
        self.postMessage({
          id: req.id,
          type: 'result',
          result: {
            encoded,
            hex: bytesToHex(raw),
            base64: bytesToBase64(raw),
          },
        });
        return;
      }

      if (req.algorithm === 'scrypt') {
        const N = Math.min(131072, Math.max(1024, req.params.scryptN ?? 32768));
        const r = Math.min(16, Math.max(1, req.params.scryptR ?? 8));
        const p = Math.min(4, Math.max(1, req.params.scryptP ?? 1));
        const dkLen = Math.min(64, Math.max(16, req.params.hashLength ?? 32));

        const raw = await scrypt({
          password: req.password,
          salt,
          costFactor: N,
          blockSize: r,
          parallelism: p,
          hashLength: dkLen,
          outputType: 'binary',
        });
        const encoded = `$scrypt$ln=${Math.round(Math.log2(N))},r=${r},p=${p}$${bytesToBase64(salt)}$${bytesToBase64(raw)}`;
        postProgress(req.id, 100, 'Done');
        self.postMessage({
          id: req.id,
          type: 'result',
          result: {
            encoded,
            hex: bytesToHex(raw),
            base64: bytesToBase64(raw),
          },
        });
        return;
      }

      if (req.algorithm === 'bcrypt') {
        const pwBytes = new TextEncoder().encode(req.password);
        if (pwBytes.length > 72) {
          throw new Error(
            `Password is ${pwBytes.length} UTF-8 bytes. bcrypt truncates passwords over 72 bytes; aborting to prevent silent truncation.`,
          );
        }
        const costFactor = Math.min(14, Math.max(4, req.params.bcryptCost ?? 10));
        const encoded = await bcrypt({
          password: req.password,
          salt,
          costFactor,
          outputType: 'encoded',
        });
        postProgress(req.id, 100, 'Done');
        self.postMessage({
          id: req.id,
          type: 'result',
          result: { encoded },
        });
        return;
      }

      // PBKDF2-HMAC-SHA256 via Web Crypto inside Worker
      const iterations = Math.min(2_000_000, Math.max(10_000, req.params.iterations ?? 600_000));
      const dkLen = Math.min(64, Math.max(16, req.params.hashLength ?? 32));
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(req.password),
        { name: 'PBKDF2' },
        false,
        ['deriveBits'],
      );
      const bits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: salt as BufferSource,
          iterations,
          hash: 'SHA-256',
        },
        keyMaterial,
        dkLen * 8,
      );
      const raw = new Uint8Array(bits);
      const encoded = `$pbkdf2-sha256$i=${iterations}$${bytesToBase64(salt)}$${bytesToBase64(raw)}`;
      postProgress(req.id, 100, 'Done');
      self.postMessage({
        id: req.id,
        type: 'result',
        result: {
          encoded,
          hex: bytesToHex(raw),
          base64: bytesToBase64(raw),
        },
      });
      return;
    }

    if (req.type === 'kdf-verify') {
      postProgress(req.id, 30, 'Verifying password hash...');
      let valid = false;
      if (req.algorithm === 'argon2id') {
        valid = await argon2Verify({
          password: req.password,
          hash: req.encodedHash.trim(),
        });
      } else {
        const pwBytes = new TextEncoder().encode(req.password);
        if (pwBytes.length > 72) {
          throw new Error(
            `Password exceeds bcrypt's 72-byte limit (${pwBytes.length} bytes). Verification aborted to prevent silent truncation.`,
          );
        }
        valid = await bcryptVerify({
          password: req.password,
          hash: req.encodedHash.trim(),
        });
      }
      postProgress(req.id, 100, 'Done');
      self.postMessage({ id: req.id, type: 'result', result: { valid } });
      return;
    }
  } catch (err) {
    self.postMessage({
      id: req.id,
      type: 'error',
      error: err instanceof Error ? err.message : 'Worker operation failed.',
    });
  }
};
