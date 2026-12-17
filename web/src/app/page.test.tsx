import { render } from "@testing-library/react";
import { toHaveNoViolations } from "jest-axe";
import { expect, it, describe, vi } from "vitest";
import { axe } from "../test/setup";
import HomePage from "./page";

expect.extend(toHaveNoViolations);

// Next.js Link renders an <a> tag; stub it so it works outside the Next.js runtime.
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("HomePage accessibility", () => {
  it("has no axe violations", async () => {
    const { container } = render(<HomePage />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
