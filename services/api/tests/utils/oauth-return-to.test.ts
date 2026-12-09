import { describe, expect, it } from "vitest";
import {
  buildReturnToRedirect,
  parseReturnToOrigins,
  resolveReturnTo,
} from "../../src/utils/oauth-return-to";

const ALLOWED = parseReturnToOrigins("https://notes.example.com, http://localhost:5173");

describe("parseReturnToOrigins", () => {
  it("keeps bare http(s) origins", () => {
    expect([...ALLOWED]).toEqual(["https://notes.example.com", "http://localhost:5173"]);
  });

  it("is empty, and so off, when unset or blank", () => {
    expect(parseReturnToOrigins("").size).toBe(0);
    expect(parseReturnToOrigins(" , ").size).toBe(0);
  });

  it("drops entries that are not bare origins instead of widening them", () => {
    const origins = parseReturnToOrigins(
      "https://notes.example.com/app,mailto:a@example.com,ftp://files.example.com,https://user:pw@notes.example.com,not a url,*",
    );
    expect(origins.size).toBe(0);
  });
});

describe("resolveReturnTo", () => {
  it("accepts an address on an allowed origin and drops its fragment", () => {
    expect(resolveReturnTo("https://notes.example.com/?view=cuentas#top", ALLOWED))
      .toBe("https://notes.example.com/?view=cuentas");
  });

  it("refuses everything when no origin is allowed", () => {
    expect(resolveReturnTo("https://notes.example.com/", new Set())).toBeNull();
  });

  it.each([
    "https://evil.example.org/",
    "https://notes.example.com.evil.example.org/",
    "https://evil.example.org/?next=https://notes.example.com",
    "https://notes.example.com@evil.example.org/",
    "https://user:pw@notes.example.com/",
    "http://notes.example.com/",
    "https://notes.example.com:8443/",
    "//evil.example.org/",
    "/dashboard",
    ["java", "script:alert(document.domain)"].join(""),
    "data:text/html,<script>alert(1)</script>",
    " https://evil.example.org",
    "",
  ])("refuses %s", (candidate) => {
    expect(resolveReturnTo(candidate, ALLOWED)).toBeNull();
  });

  it.each([null, 42, { href: "https://notes.example.com/" }, ["https://notes.example.com/"]])(
    "refuses a non-string %j",
    (candidate) => {
      expect(resolveReturnTo(candidate, ALLOWED)).toBeNull();
    },
  );

  it("refuses an address too long to be a real return page", () => {
    expect(resolveReturnTo(`https://notes.example.com/?q=${"a".repeat(3000)}`, ALLOWED)).toBeNull();
  });
});

describe("buildReturnToRedirect", () => {
  it("names the connected account and keeps the page's own query", () => {
    const url = new URL(buildReturnToRedirect("https://notes.example.com/?view=cuentas", { connectedAccountId: "acc-1" }));
    expect(url.origin).toBe("https://notes.example.com");
    expect(url.searchParams.get("view")).toBe("cuentas");
    expect(url.searchParams.get("calendar_connected")).toBe("acc-1");
    expect(url.searchParams.has("calendar_error")).toBe(false);
  });

  it("replaces an earlier outcome with the new error", () => {
    const url = new URL(buildReturnToRedirect(
      "https://notes.example.com/?calendar_connected=old&calendar_error=old",
      { error: "access-declined" },
    ));
    expect(url.searchParams.get("calendar_error")).toBe("access-declined");
    expect(url.searchParams.has("calendar_connected")).toBe(false);
  });
});
