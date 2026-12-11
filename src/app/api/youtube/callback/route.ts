import { cookieOptions, sealAccessToken, siteOrigin, YOUTUBE_OAUTH_COOKIE, YOUTUBE_SCOPE, YOUTUBE_TOKEN_COOKIE } from "@/features/music/youtubeOAuth";
import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

interface OAuthTransaction {
  state: string;
  verifier: string;
}

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
}

function stateMatches(expected: string, received: string) {
  const expectedBytes = Buffer.from(expected);
  const receivedBytes = Buffer.from(received);
  return expectedBytes.length === receivedBytes.length && timingSafeEqual(expectedBytes, receivedBytes);
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const cookieStore = await cookies();
  const rawTransaction = cookieStore.get(YOUTUBE_OAUTH_COOKIE)?.value;
  let transaction: OAuthTransaction | null = null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(rawTransaction ?? "", "base64url").toString("utf8"));
    if (
      typeof parsed === "object" && parsed !== null &&
      "state" in parsed && typeof parsed.state === "string" &&
      "verifier" in parsed && typeof parsed.verifier === "string"
    ) transaction = parsed as OAuthTransaction;
  } catch {
    transaction = null;
  }

  let origin: string;
  try {
    origin = siteOrigin(request.url);
  } catch {
    origin = requestUrl.origin;
  }
  const redirect = (result: string) => {
    const response = NextResponse.redirect(new URL(`/music?youtube=${result}&shelf=library`, origin));
    response.cookies.set(YOUTUBE_OAUTH_COOKIE, "", cookieOptions(origin.startsWith("https:"), 0));
    return response;
  };

  const state = requestUrl.searchParams.get("state") ?? "";
  if (!transaction || !stateMatches(transaction.state, state)) return redirect("state-error");
  const providerError = requestUrl.searchParams.get("error");
  if (providerError) return redirect(providerError === "access_denied" ? "denied" : "error");

  const code = requestUrl.searchParams.get("code");
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!code || !clientId || !clientSecret || !process.env.YOUTUBE_API_KEY) return redirect("configuration");

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/youtube/callback`,
        grant_type: "authorization_code",
        code_verifier: transaction.verifier,
      }),
      cache: "no-store",
    });
    const tokenData = await tokenResponse.json() as GoogleTokenResponse;
    const returnedScopes = tokenData.scope?.split(" ") ?? [];
    if (
      !tokenResponse.ok || !tokenData.access_token ||
      (tokenData.scope && !returnedScopes.includes(YOUTUBE_SCOPE))
    ) return redirect("error");

    const expiresIn = Math.max(1, Math.min(tokenData.expires_in ?? 3600, 3600));
    const response = NextResponse.redirect(new URL("/music?youtube=connected&shelf=library", origin));
    response.cookies.set(YOUTUBE_OAUTH_COOKIE, "", cookieOptions(origin.startsWith("https:"), 0));
    response.cookies.set(
      YOUTUBE_TOKEN_COOKIE,
      sealAccessToken(tokenData.access_token, expiresIn),
      cookieOptions(origin.startsWith("https:"), expiresIn),
    );
    return response;
  } catch {
    return redirect("error");
  }
}
