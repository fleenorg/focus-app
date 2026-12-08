"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useGuestApp } from "@/features/app/GuestAppProvider";
import { cn } from "@/lib/cn";
import { ChevronDown, ChevronUp } from "lucide-react";
import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { loadYoutubeIframeApi } from "./loadYoutubeApi";
import { parseYouTubeUrl, playerErrorMessage } from "./youtube";

export function FocusMusic({ showSavedLibrary = true }: { showSavedLibrary?: boolean }) {
  const pathname = usePathname();
  const showLibrary = showSavedLibrary && pathname !== "/";
  const [dock, setDock] = useState<HTMLElement | null>(null);
  const {
    musicUrl,
    musicCollapsed,
    savedMusic,
    setMusicUrl,
    setMusicCollapsed,
    saveMusic,
    deleteSavedMusic,
  } = useGuestApp();
  const [draft, setDraft] = useState(musicUrl);
  const [loadedUrl, setLoadedUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [suggestSave, setSuggestSave] = useState(false);
  const hostId = useId().replace(/:/g, "");
  const playerRef = useRef<YT.Player | null>(null);

  useEffect(() => {
    // Keep this component mounted in the app shell while placing its card in
    // the Focus page's right column when that slot exists.
    const frame = requestAnimationFrame(() => {
      setDock(document.getElementById("music-dock"));
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(musicUrl);
  }, [musicUrl]);

  useEffect(() => {
    return () => {
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, []);

  const loadSource = async (url: string) => {
    const parsed = parseYouTubeUrl(url);
    if (!parsed.ok) {
      setError(parsed.message);
      setBusy(false);
      setTitle(null);
      playerRef.current?.destroy();
      playerRef.current = null;
      setLoadedUrl("");
      return;
    }

    setError(null);
    setBusy(true);
    setSuggestSave(false);
    setMusicUrl(url);

    if (parsed.value.kind === "playlist") {
      playerRef.current?.destroy();
      playerRef.current = null;
      setTitle("YouTube playlist");
      setLoadedUrl(url);
      setBusy(false);
      return;
    }

    try {
      await loadYoutubeIframeApi();
      playerRef.current?.destroy();
      playerRef.current = new YT.Player(hostId, {
        height: "100%",
        width: "100%",
        videoId: parsed.value.kind === "video" ? parsed.value.videoId : undefined,
        playerVars: {
          autoplay: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            const videoTitle = event.target.getVideoData().title;
            setTitle(videoTitle || (parsed.value.kind === "playlist" ? "YouTube playlist" : null));
            setSuggestSave(
              parsed.value.kind === "video" &&
                (event.target as YT.Player & { getDuration: () => number }).getDuration() >=
                  45 * 60,
            );
            setBusy(false);
          },
          onError: (event) => {
            setError(playerErrorMessage(event.data));
            setTitle(null);
            setBusy(false);
          },
        },
      });
      setLoadedUrl(url);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "The YouTube player could not start.",
      );
      setBusy(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void loadSource(draft);
  };

  const loadedParsed = loadedUrl ? parseYouTubeUrl(loadedUrl) : null;
  const loadedSaved = savedMusic.some((item) => item.url === loadedUrl);
  const saveCurrent = () => {
    if (!loadedParsed?.ok) {
      return;
    }
    saveMusic({
      kind: loadedParsed.value.kind,
      url: loadedUrl,
      title:
        loadedParsed.value.kind === "playlist"
          ? window.prompt("Name this playlist", title ?? "YouTube playlist")?.trim() ||
            "YouTube playlist"
          : title ?? "YouTube video",
    });
    setSuggestSave(false);
  };

  const card = (
    <Card className={`mx-auto w-full ${pathname === "/music" ? "max-w-3xl" : "max-w-md"} p-5`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-foreground">
            Focus Music
          </h2>
          <p className="mt-1 text-xs text-muted">YouTube playback, independent of the timer</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-expanded={!musicCollapsed}
          aria-label={musicCollapsed ? "Expand music panel" : "Collapse music panel"}
          onClick={() => setMusicCollapsed(!musicCollapsed)}
        >
          {musicCollapsed ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronUp className="h-4 w-4" />
          )}
        </Button>
      </div>

      {musicCollapsed ? (
        <p className="mt-3 truncate text-sm text-muted">
          {title ?? (musicUrl || "No YouTube link loaded")}
        </p>
      ) : null}

      <div className={cn(musicCollapsed && "hidden")}>
        <form onSubmit={onSubmit} className="mt-4 flex gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Paste a YouTube or YouTube Music URL"
            aria-label="YouTube URL"
            aria-invalid={Boolean(error)}
          />
          <Button type="submit" variant="primary" disabled={busy}>
            Load
          </Button>
        </form>
        {error ? (
          <p className="mt-3 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        {title ? <p className="mt-3 text-sm text-foreground">{title}</p> : null}
        {loadedUrl ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={saveCurrent} disabled={loadedSaved}>
              {loadedSaved ? "Saved" : "Save for later"}
            </Button>
            {suggestSave ? (
              <span className="text-xs text-muted">
                This is a long video. Save it for an easy return?
              </span>
            ) : null}
          </div>
        ) : null}
        <div className="relative mt-4 aspect-video overflow-hidden rounded-xl bg-background">
          {loadedParsed?.ok && loadedParsed.value.kind === "playlist" ? (
            <iframe
              className="h-full w-full border-0"
              src={`https://www.youtube.com/embed?listType=playlist&list=${encodeURIComponent(loadedParsed.value.playlistId)}&controls=1&origin=${encodeURIComponent(window.location.origin)}`}
              title="YouTube playlist player"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div id={hostId} className="h-full w-full" />
          )}
          {!loadedUrl ? (
            <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm leading-6 text-muted">
              Paste a YouTube video, mix, podcast, or playlist. Some videos cannot be
              embedded, and ads or restrictions are controlled by YouTube.
            </p>
          ) : null}
        </div>
        {loadedUrl ? (
          <Button
            className="mt-3"
            variant="ghost"
            onClick={() => {
              playerRef.current?.destroy();
              playerRef.current = null;
              setLoadedUrl("");
              setBusy(false);
              setTitle(null);
              setDraft("");
              setMusicUrl("");
              setError(null);
              setSuggestSave(false);
            }}
          >
            Clear
          </Button>
        ) : null}
        {showLibrary && savedMusic.length > 0 ? (
          <div className="mt-5 border-t border-border pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
              Saved music
            </h3>
            <div className="mt-2 space-y-2">
              {savedMusic.map((item) => (
                <div key={item.id} className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2">
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left text-sm text-foreground hover:underline"
                    onClick={() => {
                      setDraft(item.url);
                      void loadSource(item.url);
                    }}
                  >
                    <span className="mr-2 text-xs uppercase text-muted">{item.kind}</span>
                    {item.title}
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${item.title} from saved music`}
                    onClick={() => deleteSavedMusic(item.id)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  );

  if (pathname === "/") {
    return dock ? createPortal(card, dock) : card;
  }

  // Keep the player mounted across navigation so playback can continue, while
  // showing its controls only on Focus and Music.
  return pathname === "/music" ? card : <div className="hidden">{card}</div>;
}
