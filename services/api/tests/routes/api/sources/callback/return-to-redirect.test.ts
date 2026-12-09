import { describe, expect, it, vi } from "vitest";

const BASE_URL = "https://keeper.test.invalid";
const RETURN_TO = "https://notes.test.invalid/?view=calendario-cuentas";

interface TestState {
  microsoftApp: string | null;
  returnTo: string | null;
  sourceCredentialId: string | null;
  userId: string;
}

let state: TestState | null = null;
let importOutcome: "ok" | "fail" = "ok";

vi.mock("@/utils/logging", () => ({
  widelog: {
    errorFields: () => null,
    set: () => null,
  },
}));

vi.mock("@/utils/middleware", () => ({
  withWideEvent: (handler: unknown) => handler,
}));

vi.mock("@/context", async () => {
  const { parseReturnToOrigins } = await import("../../../../../src/utils/oauth-return-to");
  return {
    baseUrl: BASE_URL,
    oauthReturnToOrigins: parseReturnToOrigins("https://notes.test.invalid"),
  };
});

vi.mock("@/utils/destinations", () => ({
  exchangeCodeForTokens: () => Promise.resolve({
    access_token: "access",
    expires_in: 3600,
    refresh_token: "refresh",
  }),
  fetchUserInfo: () => Promise.resolve({ email: "person@example.com", id: "provider-user" }),
  validateState: () => Promise.resolve(state),
}));

vi.mock("@/utils/oauth-source-credentials", () => ({
  createOAuthSourceCredential: () => Promise.resolve("credential-1"),
  discardUnusedOAuthSourceCredential: () => Promise.resolve(),
}));

vi.mock("@/utils/user-milestones", () => ({
  noteUserMilestone: () => Promise.resolve(),
}));

vi.mock("@/utils/oauth-sources", () => ({
  importOAuthAccountCalendars: () => {
    if (importOutcome === "fail") {
      return Promise.reject(new Error("provider listing failed"));
    }
    return Promise.resolve("account-9");
  },
}));

const { GET: handleCallback } = await import("@/routes/api/sources/callback/[provider]");

const callbackRoute = handleCallback as unknown as (ctx: {
  params: Record<string, string>;
  request: Request;
}) => Promise<Response>;

const readRedirect = async (query: string): Promise<URL> => {
  const response = await callbackRoute({
    params: { provider: "google" },
    request: new Request(`${BASE_URL}/api/sources/callback/google?${query}`),
  });
  return new URL(response.headers.get("location") ?? "");
};

const withState = (returnTo: string | null): void => {
  state = { microsoftApp: null, returnTo, sourceCredentialId: null, userId: "user-1" };
};

describe("source callback return address", () => {
  it("sends a client connection back to the client with the new account", async () => {
    withState(RETURN_TO);
    importOutcome = "ok";

    const location = await readRedirect("code=code-1&state=s");

    expect(location.origin).toBe("https://notes.test.invalid");
    expect(location.searchParams.get("view")).toBe("calendario-cuentas");
    expect(location.searchParams.get("calendar_connected")).toBe("account-9");
  });

  it("sends a declined consent back to the client with the reason", async () => {
    withState(RETURN_TO);

    const location = await readRedirect("error=access_denied&state=s");

    expect(location.origin).toBe("https://notes.test.invalid");
    expect(location.searchParams.get("calendar_error")).toBe("access-declined");
  });

  it("sends a failed import back to the client", async () => {
    withState(RETURN_TO);
    importOutcome = "fail";

    const location = await readRedirect("code=code-1&state=s");
    importOutcome = "ok";

    expect(location.origin).toBe("https://notes.test.invalid");
    expect(location.searchParams.get("calendar_error")).toBe("unknown");
  });

  it("keeps the dashboard for a connection started there", async () => {
    withState(null);

    const location = await readRedirect("code=code-1&state=s");

    expect(location.origin).toBe(BASE_URL);
    expect(location.pathname).toBe("/dashboard/accounts/account-9/setup");
  });

  it("ignores a stored address that is no longer on the allow-list", async () => {
    withState("https://evil.test.invalid/");

    const location = await readRedirect("code=code-1&state=s");

    expect(location.origin).toBe(BASE_URL);
    expect(location.pathname).toBe("/dashboard/accounts/account-9/setup");
  });

  it("never reads a return address from the callback query", async () => {
    withState(null);

    const location = await readRedirect("error=access_denied&state=s&returnTo=https://notes.test.invalid/");

    expect(location.origin).toBe(BASE_URL);
  });
});
