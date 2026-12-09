import { describe, expect, it } from "vitest";
import { createGoogleOAuthService } from "../../../src/core/oauth/google";
import { createMicrosoftOAuthService } from "../../../src/core/oauth/microsoft";
import { validateState } from "../../../src/core/oauth/state";

const MS_PER_SECOND = 1000;
const CALLBACK_URL = "https://calendar.test.invalid/api/sources/callback/google";
const RETURN_TO = "https://notes.test.invalid/?view=calendario-cuentas";

const createTestStateStore = () => {
  const store = new Map<string, { value: string; expiresAt: number }>();
  return {
    set: (key: string, value: string, ttlSeconds: number) => {
      store.set(key, { value, expiresAt: Date.now() + ttlSeconds * MS_PER_SECOND });
      return Promise.resolve();
    },
    consume: (key: string) => {
      const entry = store.get(key);
      if (!entry) {
        return Promise.resolve(null);
      }
      store.delete(key);
      return Promise.resolve(entry.value);
    },
  };
};

const readState = (authorizationUrl: string): string =>
  new URL(authorizationUrl).searchParams.get("state") ?? "";

describe("oauth state return address", () => {
  it("carries a Google return address through to the callback", async () => {
    const store = createTestStateStore();
    const service = createGoogleOAuthService({ clientId: "id", clientSecret: "secret" }, store);

    const url = await service.getAuthorizationUrl("user-1", { callbackUrl: CALLBACK_URL, returnTo: RETURN_TO });
    const state = await validateState(store, readState(url));

    expect(state?.returnTo).toBe(RETURN_TO);
    expect(new URL(url).searchParams.get("redirect_uri")).toBe(CALLBACK_URL);
  });

  it("carries a Microsoft return address through to the callback", async () => {
    const store = createTestStateStore();
    const service = createMicrosoftOAuthService({ clientId: "id", clientSecret: "secret" }, store);

    const url = await service.getAuthorizationUrl("user-1", { callbackUrl: CALLBACK_URL, returnTo: RETURN_TO });
    const state = await validateState(store, readState(url));

    expect(state?.returnTo).toBe(RETURN_TO);
  });

  it("leaves the return address empty when none was asked for", async () => {
    const store = createTestStateStore();
    const service = createGoogleOAuthService({ clientId: "id", clientSecret: "secret" }, store);

    const url = await service.getAuthorizationUrl("user-1", { callbackUrl: CALLBACK_URL });
    const state = await validateState(store, readState(url));

    expect(state?.returnTo).toBeNull();
  });
});
