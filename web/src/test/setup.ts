/**
 * Global Vitest setup for the web package.
 *
 * jest-axe / axe-core rule exemptions
 * ────────────────────────────────────
 * Exemptions are listed below with a justification comment.
 * Each exemption should reference the GitHub issue that tracks the fix.
 *
 *   "heading-order" (pages: HomePage)
 *     The HomePage currently uses <h1> for the page title and <h3> for the
 *     feature-card headings, skipping h2.  This is a pre-existing markup
 *     issue tracked separately.  Per the issue guidance for #573,
 *     "do not fix existing violations — create separate PRs for each."
 *     The exemption will be removed once the heading hierarchy is corrected.
 */

import "@testing-library/jest-dom";
import { configureAxe } from "jest-axe";

// Configure axe-core globally.  Rules disabled here are documented above.
export const axe = configureAxe({
  globalOptions: {
    rules: [
      // Exempted: pre-existing h1→h3 skip in HomePage; fix tracked separately.
      { id: "heading-order", enabled: false },
    ],
  },
});
