"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useGuestApp } from "@/features/app/GuestAppProvider";
import { cn } from "@/lib/cn";
import { ChevronDown, ChevronUp, Pause, Play, SkipBack, SkipForward, Shuffle } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { loadYoutubeIframeApi } from "./loadYoutubeApi";
import { parseYouTubeUrl, playerErrorMessage } from "./youtube";
import { useMusicPlayback } from "./MusicPlaybackContext";

export function FocusMusic({ showSavedLibrary = true }: { showSavedLibrary?: boolean }) {
  const pathname = usePathname();
  const showLibrary = showSavedLibrary && pathname !== "/";
  const [portalMount, setPortalMount] = useState<HTMLElement | null>(null);
  const portalMountRef = useRef<HTMLElement | null>(null);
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
  const playerRef = useRef<YT.Player | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const reservedSlotRef = useRef<{ element: HTMLElement; originalMinHeight: string } | null>(null);
  const { setTrack, setShuffled, registerControls, playing, hasMedia, canSkip, shuffled, toggle, next, previous, shuffle } = useMusicPlayback();

  const syncPlayer = (player: YT.Player) => {
    const videoTitle = player.getVideoData().title;
    const state = player.getPlayerState();
    const playlist = player.getPlaylist();
    setTitle(videoTitle || null);
    setTrack(videoTitle || null, state === YT.PlayerState.PLAYING || state === YT.PlayerState.BUFFERING, true, Boolean(playlist && playlist.length > 1));
  };

  useEffect(() => {
    const mount = document.createElement("div");
    document.getElementById("music-portal-root")?.appendChild(mount);
    portalMountRef.current = mount;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPortalMount(mount);
    return () => {
      mount.remove();
      portalMountRef.current = null;
    };
  }, []);

  useEffect(() => {
    const mount = portalMountRef.current;
    if (!mount) return;
    let activeSlot: HTMLElement | null = null;
    const updatePosition = () => {
      const slot = pathname === "/"
        ? document.getElementById("music-dock")
        : pathname === "/music"
          ? document.getElementById("music-page-player")
          : null;
      if (reservedSlotRef.current && reservedSlotRef.current.element !== slot) {
        reservedSlotRef.current.element.style.minHeight = reservedSlotRef.current.originalMinHeight;
        reservedSlotRef.current = null;
      }
      activeSlot = slot;
      if (!slot) {
        mount.style.visibility = "hidden";
        mount.style.left = "-10000px";
        return;
      }
      const rect = slot.getBoundingClientRect();
      mount.style.visibility = "visible";
      mount.style.left = `${rect.left}px`;
      mount.style.top = `${rect.top}px`;
      mount.style.width = `${rect.width}px`;
      mount.style.position = "fixed";
      if (cardRef.current) {
        const height = cardRef.current.getBoundingClientRect().height;
        if (!reservedSlotRef.current) {
          reservedSlotRef.current = { element: slot, originalMinHeight: slot.style.minHeight };
        }
        slot.style.minHeight = `${height}px`;
      }
    };
    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    if (cardRef.current) observer.observe(cardRef.current);
    if (activeSlot) observer.observe(activeSlot);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      if (reservedSlotRef.current) {
        reservedSlotRef.current.element.style.minHeight = reservedSlotRef.current.originalMinHeight;
        reservedSlotRef.current = null;
      }
    };
  }, [pathname, portalMount, musicCollapsed, loadedUrl, savedMusic.length]);

  useEffect(() => () => {
    playerRef.current?.destroy();
    playerRef.current = null;
    setTrack(null, false, false, false);
    setShuffled(false);
    registerControls(null);
  }, [registerControls, setShuffled, setTrack]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(musicUrl);
  }, [musicUrl]);

  const loadSource = async (url: string) => {
    const parsed = parseYouTubeUrl(url);
    if (!parsed.ok) {
      setError(parsed.message);
      setBusy(false);
      setTitle(null);
      playerRef.current?.destroy();
      playerRef.current = null;
      playerContainerRef.current?.replaceChildren();
      setTrack(null, false, false, false);
      registerControls(null);
      setLoadedUrl("");
      return;
    }

    setError(null);
    setBusy(true);
    setSuggestSave(false);
    setMusicUrl(url);
    setTrack(null, false, false, false);
    setShuffled(false);
    registerControls(null);
    setTitle(null);

    try {
      await loadYoutubeIframeApi();
      playerRef.current?.destroy();
      const container = playerContainerRef.current;
      if (!container) throw new Error("The YouTube player could not be mounted.");
      const target = document.createElement("div");
      target.className = "h-full w-full";
      container.replaceChildren(target);
      playerRef.current = new YT.Player(target, {
        height: "100%",
        width: "100%",
        ...(parsed.value.kind === "video" ? { videoId: parsed.value.videoId } : {}),
        playerVars: {
          autoplay: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          origin: window.location.origin,
          ...(parsed.value.kind === "playlist" ? { listType: "playlist" as const, list: parsed.value.playlistId } : {}),
        },
        events: {
          onReady: (event) => {
            syncPlayer(event.target);
            setSuggestSave(
              parsed.value.kind === "video" &&
                (event.target as YT.Player & { getDuration: () => number }).getDuration() >=
                  45 * 60,
            );
            setBusy(false);
            registerControls({
              play: () => event.target.playVideo(),
              pause: () => event.target.pauseVideo(),
              next: () => event.target.nextVideo(),
              previous: () => event.target.previousVideo(),
              shuffle: (enabled) => event.target.setShuffle(enabled),
              loadUrl: (nextUrl) => void loadSource(nextUrl),
              playQueue: (videoIds) => event.target.loadPlaylist({ listType: "playlist", list: videoIds }),
            });
          },
          onStateChange: (event) => syncPlayer(event.target),
          onError: (event) => {
            setError(playerErrorMessage(event.data));
            setTitle(null);
            setBusy(false);
            setTrack(null, false, false, false);
            registerControls(null);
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

  const transportControls = hasMedia ? (
    <div className="flex shrink-0 items-center gap-1">
      {canSkip ? <Button variant="ghost" size="icon" aria-label="Previous track" onClick={previous}><SkipBack className="h-4 w-4" /></Button> : null}
      <Button variant="secondary" size="icon" aria-label={playing ? "Pause music" : "Play music"} onClick={toggle}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </Button>
      {canSkip ? <Button variant="ghost" size="icon" aria-label="Next track" onClick={next}><SkipForward className="h-4 w-4" /></Button> : null}
      {canSkip ? <Button variant={shuffled ? "secondary" : "ghost"} size="icon" aria-label={shuffled ? "Turn shuffle off" : "Turn shuffle on"} aria-pressed={shuffled} onClick={shuffle}><Shuffle className="h-4 w-4" /></Button> : null}
    </div>
  ) : null;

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
        <div className="mt-3 flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-sm text-muted">
            {hasMedia ? title ?? "YouTube playback" : musicUrl || "No YouTube link loaded"}
          </p>
          {transportControls}
        </div>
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
        {transportControls ? <div className="mt-2">{transportControls}</div> : null}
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
          <div ref={playerContainerRef} className="absolute inset-0" />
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
              playerContainerRef.current?.replaceChildren();
              registerControls(null);
              setTrack(null, false, false, false);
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

  return portalMount ? createPortal(<div ref={cardRef} className="pointer-events-auto">{card}</div>, portalMount) : null;
}
