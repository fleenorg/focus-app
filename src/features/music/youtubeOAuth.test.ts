import { afterEach, describe, expect, it } from "vitest";
import { createPkcePair, openAccessToken, sealAccessToken } from "./youtubeOAuth";

const originalClientSecret = process.env.GOOGLE_CLIENT_SECRET;

afterEach(() => {
  if (originalClientSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
  else process.env.GOOGLE_CLIENT_SECRET = originalClientSecret;
});

describe("YouTube OAuth helpers", () => {
  it("creates an S256 PKCE challenge from a private verifier", () => {
    const { verifier, challenge } = createPkcePair();
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).not.toBe(verifier);
  });

  it("encrypts access tokens and rejects tampered cookie values", () => {
    process.env.GOOGLE_CLIENT_SECRET = "test-only-google-client-secret";
    const accessToken = "private-access-token-value";
    const sealed = sealAccessToken(accessToken, 60);
    expect(sealed).not.toContain(accessToken);
    expect(openAccessToken(sealed)).toBe(accessToken);
    const [iv, tag, ciphertext] = sealed.split(".");
    const changedTag = `${tag[0] === "A" ? "B" : "A"}${tag.slice(1)}`;
    expect(openAccessToken(`${iv}.${changedTag}.${ciphertext}`)).toBeNull();
  });
});
