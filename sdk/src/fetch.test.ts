import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { validateMerkleTreeFile, fetchMerkleTree } from "../src/fetch.js";

// ─── Shared test fixtures ────────────────────────────────────────────────────

const ADDR = "GBTL47RTFR5EKMZSXWOQU735WBK7LRPPDIDK3JTNTCZZ7NUBBRDTVSK2";

const validFile = {
  root: "abcd1234",
  proofs: {
    [ADDR]: {
      address: ADDR,
      amount: "1000",
      proof: [
        "aabbcc00112233445566778899aabbcc00112233445566778899aabbcc001122",
        "ddeeff00112233445566778899aabbcc00112233445566778899aabbcc001122",
      ],
    },
  },
};

// ─── validateMerkleTreeFile ──────────────────────────────────────────────────

describe("validateMerkleTreeFile", () => {
  // ── happy path ──────────────────────────────────────────────────────────

  it("accepts a well-formed file", () => {
    expect(() => validateMerkleTreeFile(validFile)).not.toThrow();
  });

  it("returns the parsed file unchanged", () => {
    const result = validateMerkleTreeFile(validFile);
    expect(result.root).toBe("abcd1234");
    expect(result.proofs[ADDR].amount).toBe("1000");
  });

  it("accepts an empty proofs map", () => {
    expect(() =>
      validateMerkleTreeFile({ root: "abc", proofs: {} })
    ).not.toThrow();
  });

  // ── root field ──────────────────────────────────────────────────────────

  it("throws when root is missing", () => {
    expect(() => validateMerkleTreeFile({ proofs: {} })).toThrow("root");
  });

  it("throws when root is a number", () => {
    expect(() => validateMerkleTreeFile({ root: 42, proofs: {} })).toThrow(
      "root"
    );
  });

  // ── proofs field ────────────────────────────────────────────────────────

  it("throws when proofs is missing", () => {
    expect(() => validateMerkleTreeFile({ root: "abc" })).toThrow("proofs");
  });

  it("throws when proofs is an array instead of an object", () => {
    expect(() =>
      validateMerkleTreeFile({ root: "abc", proofs: [] })
    ).toThrow("proofs");
  });

  // ── per-entry address field ─────────────────────────────────────────────

  it("throws when an entry address is missing", () => {
    const bad = {
      root: "abc",
      proofs: {
        [ADDR]: { amount: "1000", proof: [] },
      },
    };
    expect(() => validateMerkleTreeFile(bad)).toThrow(`'${ADDR}'`);
    expect(() => validateMerkleTreeFile(bad)).toThrow("address");
  });

  // ── per-entry amount field ──────────────────────────────────────────────

  it("throws when an entry amount is a number instead of a string", () => {
    const bad = {
      root: "abc",
      proofs: {
        [ADDR]: { address: ADDR, amount: 1000, proof: [] },
      },
    };
    expect(() => validateMerkleTreeFile(bad)).toThrow(`'${ADDR}'`);
    expect(() => validateMerkleTreeFile(bad)).toThrow("amount");
  });

  // ── per-entry proof field — malformed arrays (issue #575) ───────────────

  it("throws when proof is not an array", () => {
    const bad = {
      root: "abc",
      proofs: {
        [ADDR]: { address: ADDR, amount: "1000", proof: "not-an-array" },
      },
    };
    expect(() => validateMerkleTreeFile(bad)).toThrow(`'${ADDR}'`);
    expect(() => validateMerkleTreeFile(bad)).toThrow("proof");
  });

  it("throws when proof array contains a number instead of a string", () => {
    const bad = {
      root: "abc",
      proofs: {
        [ADDR]: {
          address: ADDR,
          amount: "1000",
          proof: [
            "aabbcc00112233445566778899aabbcc00112233445566778899aabbcc001122",
            42, // ← number, not a string
          ],
        },
      },
    };
    expect(() => validateMerkleTreeFile(bad)).toThrow(`'${ADDR}'`);
    expect(() => validateMerkleTreeFile(bad)).toThrow("proof");
  });

  it("throws when proof array contains null instead of a string", () => {
    const bad = {
      root: "abc",
      proofs: {
        [ADDR]: {
          address: ADDR,
          amount: "1000",
          proof: [
            "aabbcc00112233445566778899aabbcc00112233445566778899aabbcc001122",
            null, // ← null, not a string
          ],
        },
      },
    };
    expect(() => validateMerkleTreeFile(bad)).toThrow(`'${ADDR}'`);
    expect(() => validateMerkleTreeFile(bad)).toThrow("proof");
  });

  it("throws when proof array contains an object instead of a string", () => {
    const bad = {
      root: "abc",
      proofs: {
        [ADDR]: {
          address: ADDR,
          amount: "1000",
          proof: [{ hash: "deadbeef" }], // ← object, not a string
        },
      },
    };
    expect(() => validateMerkleTreeFile(bad)).toThrow(`'${ADDR}'`);
    expect(() => validateMerkleTreeFile(bad)).toThrow("proof");
  });
});

// ─── fetchMerkleTree ─────────────────────────────────────────────────────────

describe("fetchMerkleTree", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns a validated MerkleTreeFile on success", async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => validFile,
    });

    const result = await fetchMerkleTree("https://example.com/tree.json");
    expect(result.root).toBe("abcd1234");
    expect(result.proofs[ADDR].address).toBe(ADDR);
  });

  it("throws on HTTP error response", async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      status: 404,
    });

    await expect(
      fetchMerkleTree("https://example.com/tree.json")
    ).rejects.toThrow("HTTP 404");
  });

  it("throws on invalid JSON", async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => { throw new SyntaxError("Unexpected token"); },
    });

    await expect(
      fetchMerkleTree("https://example.com/tree.json")
    ).rejects.toThrow("not valid JSON");
  });

  it("throws when the fetched JSON fails validation", async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ root: 999, proofs: {} }),
    });

    await expect(
      fetchMerkleTree("https://example.com/tree.json")
    ).rejects.toThrow("root");
  });

  // ── timeout (issue #565) ────────────────────────────────────────────────

  it("throws a timeout error when the request is aborted", async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockImplementationOnce(
      (_url: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            const err = new Error("The operation was aborted");
            err.name = "AbortError";
            reject(err);
          });
        })
    );

    await expect(
      fetchMerkleTree("https://example.com/tree.json", { timeoutMs: 50 })
    ).rejects.toThrow(/timed out after 50 ms/);
  });

  it("uses the caller-supplied timeoutMs", async () => {
    let capturedSignal: AbortSignal | undefined;

    (globalThis.fetch as ReturnType<typeof vi.fn>).mockImplementationOnce(
      (_url: string, { signal }: { signal: AbortSignal }) => {
        capturedSignal = signal;
        return new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            const err = new Error("aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      }
    );

    const promise = fetchMerkleTree("https://example.com/tree.json", {
      timeoutMs: 50,
    });

    await expect(promise).rejects.toThrow(/timed out after 50 ms/);
    expect(capturedSignal?.aborted).toBe(true);
  });

  it("does not throw when the request completes before the timeout", async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => validFile,
    });

    // 10 000 ms timeout — request returns instantly
    const result = await fetchMerkleTree("https://example.com/tree.json", {
      timeoutMs: 10_000,
    });
    expect(result.root).toBe("abcd1234");
  });
});
