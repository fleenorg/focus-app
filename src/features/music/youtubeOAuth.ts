import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const YOUTUBE_SCOPE = "https://www.googleapis.com/auth/youtube.readonly";
export const YOUTUBE_TOKEN_COOKIE = "lumen_youtube_import";
export const YOUTUBE_OAUTH_COOKIE = "lumen_youtube_oauth";

export function siteOrigin(requestUrl: string) {
  const configured = process.env.APP_URL?.trim();
  const origin = configured ? new URL(configured) : new URL(requestUrl);
  if (origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("APP_URL must contain only the site origin, such as https://example.com.");
  }
  if (process.env.NODE_ENV === "production" && origin.protocol !== "https:") {
    throw new Error("APP_URL must use HTTPS in production.");
  }
  return origin.origin;
}

export function cookieOptions(secure: boolean, maxAge: number) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/api/youtube",
    maxAge,
  };
}

function encryptionKey() {
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!secret) throw new Error("GOOGLE_CLIENT_SECRET is not configured.");
  return createHash("sha256").update(`lumen-youtube-import:${secret}`).digest();
}

export function sealAccessToken(accessToken: string, expiresInSeconds: number) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const expiresAt = Date.now() + Math.max(1, expiresInSeconds) * 1000;
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify({ accessToken, expiresAt }), "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
}

export function openAccessToken(value: string) {
  try {
    const [ivPart, tagPart, encryptedPart] = value.split(".");
    if (!ivPart || !tagPart || !encryptedPart) return null;
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivPart, "base64url"));
    decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedPart, "base64url")),
      decipher.final(),
    ]).toString("utf8");
    const payload: unknown = JSON.parse(decrypted);
    if (
      typeof payload !== "object" || payload === null ||
      !("accessToken" in payload) || typeof payload.accessToken !== "string" ||
      !("expiresAt" in payload) || typeof payload.expiresAt !== "number" ||
      payload.expiresAt <= Date.now()
    ) return null;
    return payload.accessToken;
  } catch {
    return null;
  }
}

export function createPkcePair() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}
