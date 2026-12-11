import { cookieOptions, siteOrigin, YOUTUBE_OAUTH_COOKIE, YOUTUBE_TOKEN_COOKIE } from "@/features/music/youtubeOAuth";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  let origin: string;
  try {
    origin = siteOrigin(request.url);
  } catch {
    return NextResponse.json({ error: "YouTube import is not configured." }, { status: 503 });
  }
  if (request.headers.get("origin") !== origin) {
    return NextResponse.json({ error: "Request origin did not match." }, { status: 403 });
  }

  const secure = origin.startsWith("https:");
  const response = NextResponse.json({ disconnected: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(YOUTUBE_TOKEN_COOKIE, "", cookieOptions(secure, 0));
  response.cookies.set(YOUTUBE_OAUTH_COOKIE, "", cookieOptions(secure, 0));
  return response;
}
