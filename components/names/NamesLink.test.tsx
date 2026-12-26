// Criterion 1 of docs/features/name-register.md: the look of the way in.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import styles from "../draft/draft.module.css";
import { NamesLink } from "./NamesLink";

describe("NamesLink", () => {
  it("is a link to `/names` with the secondary look and a hidden icon", () => {
    render(<NamesLink />);
    const link = screen.getByRole("link", { name: "Nomes de famosos" });
    expect(link.getAttribute("href")).toBe("/names");
    expect(link.className).toBe(styles.secondary);
    expect(link.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
});
