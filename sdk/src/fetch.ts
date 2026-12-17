/**
 * Utilities for fetching and validating a merkle-tree.json file
 * produced by the `merkle-airdrop generate` CLI command.
 */

/** A single entry in the serialised proof map. */
interface RawProofEntry {
  address: string;
  amount: string;
  proof: string[];
}

/** The shape of a merkle-tree.json file. */
export interface MerkleTreeFile {
  root: string;
  proofs: Record<string, RawProofEntry>;
}

/** Options accepted by {@link fetchMerkleTree}. */
export interface FetchMerkleTreeOptions {
  /**
   * Maximum time in milliseconds to wait for the server to respond.
   * Defaults to 30 000 ms (30 seconds).
   */
  timeoutMs?: number;
}

/**
 * Fetch a merkle-tree.json from `url`, validate its structure, and
 * return the parsed {@link MerkleTreeFile}.
 *
 * @param url       - Full URL to the merkle-tree.json file.
 * @param options   - Optional fetch settings (e.g. `timeoutMs`).
 *
 * @throws If the network request times out, fails, or the JSON does not
 *         pass structural validation.
 *
 * @example
 * ```ts
 * const tree = await fetchMerkleTree("https://example.com/tree.json");
 * const entry = tree.proofs["G..."];
 * ```
 */
export async function fetchMerkleTree(
  url: string,
  options?: FetchMerkleTreeOptions
): Promise<MerkleTreeFile> {
  const timeoutMs = options?.timeoutMs ?? 30_000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, { signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        `fetchMerkleTree timed out after ${timeoutMs} ms fetching ${url}`
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(
      `fetchMerkleTree: HTTP ${response.status} fetching ${url}`
    );
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new Error("fetchMerkleTree: response is not valid JSON");
  }

  return validateMerkleTreeFile(json);
}

/**
 * Validate that `raw` conforms to the {@link MerkleTreeFile} shape.
 *
 * Throws a descriptive {@link Error} when any field is missing or has
 * the wrong type.  Call this directly when you already have a parsed
 * JSON object (e.g. in tests or when reading from disk).
 */
export function validateMerkleTreeFile(raw: unknown): MerkleTreeFile {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("validateMerkleTreeFile: root value must be an object");
  }

  const obj = raw as Record<string, unknown>;

  if (typeof obj["root"] !== "string") {
    throw new Error(
      "validateMerkleTreeFile: missing or invalid field 'root' (expected string)"
    );
  }

  if (typeof obj["proofs"] !== "object" || obj["proofs"] === null || Array.isArray(obj["proofs"])) {
    throw new Error(
      "validateMerkleTreeFile: missing or invalid field 'proofs' (expected object)"
    );
  }

  const proofs = obj["proofs"] as Record<string, unknown>;

  for (const [address, entry] of Object.entries(proofs)) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new Error(
        `validateMerkleTreeFile: proof entry for '${address}' must be an object`
      );
    }

    const e = entry as Record<string, unknown>;

    if (typeof e["address"] !== "string") {
      throw new Error(
        `validateMerkleTreeFile: proof entry for '${address}' has missing or invalid field 'address' (expected string)`
      );
    }

    if (typeof e["amount"] !== "string") {
      throw new Error(
        `validateMerkleTreeFile: proof entry for '${address}' has missing or invalid field 'amount' (expected string)`
      );
    }

    if (!Array.isArray(e["proof"])) {
      throw new Error(
        `validateMerkleTreeFile: proof entry for '${address}' has missing or invalid field 'proof' (expected array)`
      );
    }

    if (!(e["proof"] as unknown[]).every((h) => typeof h === "string")) {
      throw new Error(
        `validateMerkleTreeFile: proof entry for '${address}' has invalid field 'proof' — every element must be a string`
      );
    }
  }

  return obj as unknown as MerkleTreeFile;
}
