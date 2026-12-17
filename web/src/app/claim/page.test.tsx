import { render } from "@testing-library/react";
import { toHaveNoViolations } from "jest-axe";
import { expect, it, describe, vi } from "vitest";
import { axe } from "../../test/setup";
import ClaimPage from "./page";

expect.extend(toHaveNoViolations);

// Stub the SDK so the page renders without network activity.
vi.mock("@soroban-merkle-airdrop/sdk", () => ({
  createAirdropClient: vi.fn(() => ({
    isClaimed: vi.fn(async () => false),
  })),
  verifyProof: vi.fn(() => true),
  NETWORKS: {
    testnet: {
      rpcUrl: "https://soroban-testnet.stellar.org",
      networkPassphrase: "Test SDF Network ; September 2015",
    },
  },
}));

describe("ClaimPage accessibility", () => {
  it("has no axe violations in its initial (idle) state", async () => {
    const { container } = render(<ClaimPage />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
