import { cookieOptions, openAccessToken, siteOrigin, YOUTUBE_TOKEN_COOKIE } from "@/features/music/youtubeOAuth";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface YouTubePlaylistItem {
  id?: string;
  snippet?: {
    title?: string;
    description?: string;
    thumbnails?: Record<string, { url?: string }>;
  };
  contentDetails?: { itemCount?: number };
}

interface YouTubePlaylistResponse {
  items?: YouTubePlaylistItem[];
  nextPageToken?: string;
  error?: { errors?: Array<{ reason?: string }> };
}

function apiErrorMessage(status: number, reason?: string) {
  if (status === 401) return "Your YouTube authorization expired. Connect again to continue.";
  if (reason === "quotaExceeded" || reason === "dailyLimitExceeded" || status === 429) {
    return "YouTube’s API quota is temporarily exhausted. Try again later.";
  }
  if (status === 403) return "Google did not allow playlist access. Check that YouTube Data API v3 is enabled and the requested permission was granted.";
  return "YouTube could not return your playlists. Please try again.";
}

export async function GET(request: Request) {
  const cookieStore = await cookies();
  const encryptedToken = cookieStore.get(YOUTUBE_TOKEN_COOKIE)?.value;
  const accessToken = encryptedToken ? openAccessToken(encryptedToken) : null;
  const response = (body: Record<string, unknown>, status: number, clearToken = false) => {
    const result = NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
    if (clearToken) {
      let secure = false;
      try { secure = siteOrigin(request.url).startsWith("https:"); } catch { /* local fallback */ }
      result.cookies.set(YOUTUBE_TOKEN_COOKIE, "", cookieOptions(secure, 0));
    }
    return result;
  };

  if (!accessToken) return response({ error: "Connect your YouTube account to browse its playlists." }, 401, true);
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) return response({ error: "YOUTUBE_API_KEY is not configured on the server." }, 503);

  const pageToken = new URL(request.url).searchParams.get("pageToken");
  if (pageToken && pageToken.length > 2048) return response({ error: "Invalid playlist page token." }, 400);
  const apiUrl = new URL("https://youtube.googleapis.com/youtube/v3/playlists");
  apiUrl.search = new URLSearchParams({
    part: "snippet,contentDetails",
    mine: "true",
    maxResults: "50",
    key: apiKey,
    ...(pageToken ? { pageToken } : {}),
  }).toString();

  try {
    const apiResponse = await fetch(apiUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    const data = await apiResponse.json() as YouTubePlaylistResponse;
    if (!apiResponse.ok) {
      const reason = data.error?.errors?.[0]?.reason;
      return response({ error: apiErrorMessage(apiResponse.status, reason), reconnect: apiResponse.status === 401 }, apiResponse.status === 401 ? 401 : 502, apiResponse.status === 401);
    }

    const playlists = (data.items ?? []).flatMap((item) => {
      const id = item.id;
      const title = item.snippet?.title;
      if (!id || !title) return [];
      const thumbnails = item.snippet?.thumbnails;
      const thumbnailUrl = thumbnails?.maxres?.url ?? thumbnails?.high?.url ?? thumbnails?.medium?.url ?? thumbnails?.default?.url ?? null;
      return [{
        id,
        title,
        description: item.snippet?.description ?? "",
        thumbnailUrl,
        videoCount: typeof item.contentDetails?.itemCount === "number" ? item.contentDetails.itemCount : null,
        url: `https://www.youtube.com/playlist?list=${encodeURIComponent(id)}`,
      }];
    });
    return response({ playlists, nextPageToken: data.nextPageToken ?? null }, 200, !data.nextPageToken);
  } catch {
    return response({ error: "Could not reach YouTube. Check your connection and try again." }, 502);
  }
}
