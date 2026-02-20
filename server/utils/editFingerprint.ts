import { createHash } from "crypto";

export interface EditFingerprint {
  changedLineHashes: Set<string>;
  keyPatterns: string[];
}

function hashLine(line: string): string {
  return createHash("md5").update(line.trim()).digest("hex");
}

function normalizeCode(code: string): string[] {
  return code.split("\n").map(l => l.trim()).filter(l => l.length > 0);
}

export function computeEditFingerprint(
  preEditScl: string,
  postEditScl: string
): EditFingerprint {
  const preLines = normalizeCode(preEditScl);
  const postLines = normalizeCode(postEditScl);

  const preSet = new Set(preLines.map(hashLine));
  const changedLineHashes = new Set<string>();
  const keyPatterns: string[] = [];

  for (const line of postLines) {
    const h = hashLine(line);
    if (!preSet.has(h)) {
      changedLineHashes.add(h);
      const trimmed = line.trim();
      if (trimmed.length > 3 && !trimmed.startsWith("//")) {
        keyPatterns.push(trimmed);
      }
    }
  }

  return { changedLineHashes, keyPatterns };
}

export function verifyEditFingerprint(
  fingerprint: EditFingerprint,
  repairedScl: string
): { preserved: boolean; missingPatterns: string[] } {
  if (fingerprint.keyPatterns.length === 0) {
    return { preserved: true, missingPatterns: [] };
  }

  const repairedNormalized = normalizeCode(repairedScl);
  const repairedSet = new Set(repairedNormalized);
  const missingPatterns: string[] = [];

  for (const pattern of fingerprint.keyPatterns) {
    const found = repairedNormalized.some(line => line.includes(pattern) || pattern.includes(line));
    if (!found) {
      missingPatterns.push(pattern);
    }
  }

  const threshold = Math.ceil(fingerprint.keyPatterns.length * 0.5);
  const preserved = missingPatterns.length < threshold;

  return { preserved, missingPatterns };
}
