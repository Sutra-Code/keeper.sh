import { describe, expect, it } from "vitest";
import { handleConnectAccountRoute } from "../../../../../src/routes/api/v1/accounts/connect-route";
import type { ConnectRouteDependencies } from "../../../../../src/routes/api/v1/accounts/connect-route";
import { parseReturnToOrigins, resolveReturnTo } from "../../../../../src/utils/oauth-return-to";
import type { SourceAuthorizationRequest } from "../../../../../src/utils/source-authorization";

const createDependencies = (origins = "https://notes.example.com") => {
  const calls: { request: SourceAuthorizationRequest; userId: string }[] = [];
  const dependencies: ConnectRouteDependencies = {
    allowedReturnToOrigins: parseReturnToOrigins(origins),
    createAuthorizationUrl: (userId, request) => {
      calls.push({ request, userId });
      return Promise.resolve({ url: "https://accounts.google.com/o/oauth2/v2/auth?state=s" });
    },
    resolveReturnTo,
  };
  return { calls, dependencies };
};

describe("handleConnectAccountRoute", () => {
  it("answers with the consent URL and carries the allowed return address", async () => {
    const { calls, dependencies } = createDependencies();

    const response = await handleConnectAccountRoute(
      { provider: "google", returnTo: "https://notes.example.com/?view=cuentas" },
      "user-1",
      dependencies,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: "https://accounts.google.com/o/oauth2/v2/auth?state=s" });
    expect(calls).toEqual([{
      request: {
        accountId: null,
        credentialId: null,
        microsoftApp: null,
        provider: "google",
        returnTo: "https://notes.example.com/?view=cuentas",
      },
      userId: "user-1",
    }]);
  });

  it("passes the account being reconnected", async () => {
    const { calls, dependencies } = createDependencies();

    await handleConnectAccountRoute({ accountId: "acc-1", provider: "outlook" }, "user-1", dependencies);

    expect(calls[0]?.request).toMatchObject({ accountId: "acc-1", provider: "outlook", returnTo: null });
  });

  it.each([
    "https://evil.example.org/",
    "//evil.example.org",
    ["java", "script:alert(1)"].join(""),
    "https://notes.example.com.evil.example.org/",
  ])("refuses a return address off the allow-list: %s", async (returnTo) => {
    const { calls, dependencies } = createDependencies();

    const response = await handleConnectAccountRoute({ provider: "google", returnTo }, "user-1", dependencies);

    expect(response.status).toBe(400);
    expect(calls).toEqual([]);
  });

  it("refuses every return address while the allow-list is empty", async () => {
    const { calls, dependencies } = createDependencies("");

    const response = await handleConnectAccountRoute(
      { provider: "google", returnTo: "https://notes.example.com/" },
      "user-1",
      dependencies,
    );

    expect(response.status).toBe(400);
    expect(calls).toEqual([]);
  });

  it.each([
    [null],
    ["google"],
    [{}],
    [{ provider: "caldav" }],
    [{ provider: "google", extra: true }],
    [{ provider: "google", accountId: 5 }],
    [{ provider: "google", credentialId: "cred-1" }],
  ])("refuses a malformed body %j", async (body) => {
    const { calls, dependencies } = createDependencies();

    const response = await handleConnectAccountRoute(body, "user-1", dependencies);

    expect(response.status).toBe(400);
    expect(calls).toEqual([]);
  });

  it("passes on the authorization failure response unchanged", async () => {
    const { dependencies } = createDependencies();
    dependencies.createAuthorizationUrl = () =>
      Promise.resolve({ response: Response.json({ error: "Calendar account not found" }, { status: 404 }) });

    const response = await handleConnectAccountRoute({ accountId: "other", provider: "google" }, "user-1", dependencies);

    expect(response.status).toBe(404);
  });
});
