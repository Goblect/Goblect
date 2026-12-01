/**
 * Goblect — Shamir Secret Sharing Split & Threshold Reconstruction
 * ─────────────────────────────────────────────────────────────────────────────
 * Wraps audited GF(256) `shamir-secret-sharing` with versioned, metadata-tagged
 * share tokens (`gobshare1:<index>:<total>:<threshold>:<base64url>`) so duplicates,
 * corrupt tokens, and insufficient share counts are caught explicitly.
 */

import { combine, split } from 'shamir-secret-sharing';
import { base64UrlToBytes, bytesToBase64Url } from './format';

export const SHARE_PREFIX = 'gobshare1:';
export const MAX_SECRET_BYTES = 64 * 1024; // 64 KiB cap for responsive UI

export interface EncodedShareToken {
  index: number;
  total: number;
  threshold: number;
  rawShare: Uint8Array;
  token: string;
}

export async function splitSecretIntoShares(
  secretBytes: Uint8Array,
  totalShares: number,
  threshold: number
): Promise<EncodedShareToken[]> {
  if (secretBytes.length === 0) {
    throw new Error('Secret cannot be empty.');
  }
  if (secretBytes.length > MAX_SECRET_BYTES) {
    throw new Error(`Secret exceeds the ${MAX_SECRET_BYTES / 1024} KiB Shamir sharing cap.`);
  }
  if (!Number.isInteger(totalShares) || totalShares < 2 || totalShares > 255) {
    throw new RangeError('Total shares N must be between 2 and 255.');
  }
  if (!Number.isInteger(threshold) || threshold < 2 || threshold > totalShares) {
    throw new RangeError('Threshold K must satisfy 2 <= K <= N.');
  }

  const rawShares = await split(secretBytes, totalShares, threshold);
  return rawShares.map((rawShare, idx) => {
    const shareIndex = idx + 1;
    const token = `${SHARE_PREFIX}${shareIndex}:${totalShares}:${threshold}:${bytesToBase64Url(
      rawShare
    )}`;
    return {
      index: shareIndex,
      total: totalShares,
      threshold,
      rawShare,
      token,
    };
  });
}

export function parseShareToken(line: string): EncodedShareToken {
  const trimmed = line.trim();
  if (!trimmed.startsWith(SHARE_PREFIX)) {
    throw new Error('Invalid share format: must begin with "gobshare1:".');
  }
  const rest = trimmed.slice(SHARE_PREFIX.length);
  const parts = rest.split(':');
  if (parts.length !== 4) {
    throw new Error('Malformed gobshare1 token segment count.');
  }
  const index = parseInt(parts[0], 10);
  const total = parseInt(parts[1], 10);
  const threshold = parseInt(parts[2], 10);
  if (
    !Number.isInteger(index) ||
    index < 1 ||
    !Number.isInteger(total) ||
    !Number.isInteger(threshold) ||
    threshold < 2 ||
    threshold > total
  ) {
    throw new Error('Invalid share index/threshold metadata.');
  }
  const rawShare = base64UrlToBytes(parts[3], true);
  if (rawShare.length < 2) {
    throw new Error('Share payload too short.');
  }
  return { index, total, threshold, rawShare, token: trimmed };
}

export async function recoverSecretFromShares(shareLines: string[]): Promise<{
  recoveredBytes: Uint8Array;
  threshold: number;
  usedCount: number;
}> {
  const cleanLines = shareLines.map((l) => l.trim()).filter(Boolean);
  if (cleanLines.length < 2) {
    throw new Error('Provide at least 2 distinct shares.');
  }

  const parsed = cleanLines.map(parseShareToken);
  const refTotal = parsed[0].total;
  const refThreshold = parsed[0].threshold;
  const refLen = parsed[0].rawShare.length;

  const seenIndices = new Set<number>();
  const seenPayloads = new Set<string>();
  for (const s of parsed) {
    if (s.total !== refTotal || s.threshold !== refThreshold) {
      throw new Error('Shares belong to incompatible split configurations (N or K mismatch).');
    }
    if (s.rawShare.length !== refLen) {
      throw new Error('Share byte lengths differ — shares are from different secrets.');
    }
    if (seenIndices.has(s.index) || seenPayloads.has(bytesToBase64Url(s.rawShare))) {
      throw new Error(`Duplicate share detected (share #${s.index}). Each share must be unique.`);
    }
    seenIndices.add(s.index);
    seenPayloads.add(bytesToBase64Url(s.rawShare));
  }

  if (parsed.length < refThreshold) {
    throw new Error(
      `Insufficient shares: provided ${parsed.length}, but this split requires at least ${refThreshold} of ${refTotal} shares.`
    );
  }

  const subset = parsed.slice(0, refThreshold).map((p) => p.rawShare);
  const recoveredBytes = await combine(subset);
  return {
    recoveredBytes,
    threshold: refThreshold,
    usedCount: subset.length,
  };
}
