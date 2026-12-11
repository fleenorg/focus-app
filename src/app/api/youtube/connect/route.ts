import { cookieOptions, createPkcePair, siteOrigin, YOUTUBE_OAUTH_COOKIE, YOUTUBE_SCOPE } from "@/features/music/youtubeOAuth";
import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET || !process.env.YOUTUBE_API_KEY) {
    const response = NextResponse.redirect(new URL("/music?youtube=configuration&shelf=library", request.url));
    return response;
  }

  try {
    const origin = siteOrigin(request.url);
    const secure = origin.startsWith("https:");
    const state = randomBytes(32).toString("base64url");
    const { verifier, challenge } = createPkcePair();
    const transaction = Buffer.from(JSON.stringify({ state, verifier })).toString("base64url");
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: `${origin}/api/youtube/callback`,
      response_type: "code",
      scope: YOUTUBE_SCOPE,
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
      access_type: "online",
      include_granted_scopes: "true",
    }).toString();

    const response = NextResponse.redirect(authUrl);
    response.cookies.set(YOUTUBE_OAUTH_COOKIE, transaction, cookieOptions(secure, 600));
    return response;
  } catch {
    return NextResponse.redirect(new URL("/music?youtube=configuration&shelf=library", request.url));
  }
}
