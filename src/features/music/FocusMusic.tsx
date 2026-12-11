"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGuestApp } from "@/features/app/GuestAppProvider";
import { useMusicPlayback } from "@/features/music/MusicPlaybackContext";
import { parseYouTubeUrl, playerErrorMessage } from "@/features/music/youtube";
import { cn } from "@/lib/cn";
import { ArrowDown, ListMusic, Maximize2, Pause, Play, Plus, Repeat2, SkipBack, SkipForward, Shuffle, Volume2, X } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { loadYoutubeIframeApi } from "./loadYoutubeApi";

function formatTime(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

export function FocusMusic() {
  const { musicUrl, savedMusic, setMusicUrl, saveMusic } = useGuestApp();
  const music = useMusicPlayback();
  const [draft, setDraft] = useState(musicUrl);
  const [loadedUrl, setLoadedUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [suggestSave, setSuggestSave] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [position, setPosition] = useState(0);
  const repeatRef = useRef(repeat);
  const playerRef = useRef<YT.Player | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<string | null>(null);

  const syncPlayer = (player: YT.Player) => {
    const data = player.getVideoData();
    const state = player.getPlayerState();
    const queue = player.getPlaylist() ?? [];
    const title = data.title || titleRef.current;
    titleRef.current = title ?? null;
    const currentTime = player.getCurrentTime();
    const duration = player.getDuration();
    const volume = player.getVolume();
    setPosition(currentTime);
    music.setTrack(title ?? null, data.author ?? null, data.video_id ?? null, state === YT.PlayerState.PLAYING || state === YT.PlayerState.BUFFERING, Boolean(data.video_id || loadedUrl), queue.length > 1, currentTime, duration, volume, queue);
  };

  useEffect(() => {
    // Keep the input draft in sync with guest storage after it hydrates.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(musicUrl);
  }, [musicUrl]);

  useEffect(() => {
    repeatRef.current = repeat;
  }, [repeat]);

  useEffect(() => {
    if (!music.hasMedia) return;
    const timer = window.setInterval(() => {
      const player = playerRef.current;
      if (player) syncPlayer(player);
    }, 1000);
    return () => window.clearInterval(timer);
    // syncPlayer intentionally reads current player values, not React state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [music.hasMedia]);

  useEffect(() => () => {
    playerRef.current?.destroy();
    playerRef.current = null;
    music.setTrack(null, null, null, false, false, false, 0, 0, 70, []);
    music.setShuffled(false);
    music.registerControls(null);
    music.registerLoadUrl(null);
    // The shell owns this player for the lifetime of the application.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadSource = async (url: string) => {
    const parsed = parseYouTubeUrl(url);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    setError(null);
    setBusy(true);
    setSuggestSave(false);
    setMusicUrl(url);
    music.setTrack(null, null, null, false, false, false, 0, 0, 70, []);
    music.setShuffled(false);
    music.registerControls(null);
    titleRef.current = null;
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
            const player = event.target;
            syncPlayer(player);
            setSuggestSave(parsed.value.kind === "video" && player.getDuration() >= 45 * 60);
            setBusy(false);
            music.registerControls({
              play: () => player.playVideo(),
              pause: () => player.pauseVideo(),
              next: () => player.nextVideo(),
              previous: () => player.previousVideo(),
              shuffle: (enabled) => player.setShuffle(enabled),
              loadUrl: (nextUrl) => void loadSource(nextUrl),
              playQueue: (videoIds) => player.loadPlaylist({ listType: "playlist", list: videoIds }),
              seek: (seconds) => player.seekTo(seconds, true),
              setVolume: (volume) => player.setVolume(volume),
            });
          },
          onStateChange: (event) => {
            syncPlayer(event.target);
            if (event.data === YT.PlayerState.ENDED && repeatRef.current) event.target.playVideo();
          },
          onError: (event) => {
            setError(playerErrorMessage(event.data));
            setBusy(false);
            music.setTrack(null, null, null, false, false, false, 0, 0, 70, []);
            music.registerControls(null);
          },
        },
      });
      setLoadedUrl(url);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "The YouTube player could not start.");
      setBusy(false);
    }
  };

  useEffect(() => {
    music.registerLoadUrl((url) => void loadSource(url));
    return () => music.registerLoadUrl(null);
    // The shell player lives for the full application lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [music.registerLoadUrl]);

  const clearPlayer = () => {
    playerRef.current?.destroy();
    playerRef.current = null;
    playerContainerRef.current?.replaceChildren();
    music.registerControls(null);
    music.setTrack(null, null, null, false, false, false, 0, 0, 70, []);
    setLoadedUrl("");
    setBusy(false);
    setDraft("");
    setMusicUrl("");
    setError(null);
    setSuggestSave(false);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void loadSource(draft);
  };

  const saveCurrent = () => {
    const parsed = parseYouTubeUrl(loadedUrl);
    if (!parsed.ok) return;
    const name = parsed.value.kind === "playlist" && !music.title
      ? window.prompt("Name this playlist", "YouTube playlist")?.trim() || "YouTube playlist"
      : music.title ?? "YouTube video";
    saveMusic({ kind: parsed.value.kind, url: loadedUrl, title: name });
    setSuggestSave(false);
  };
  const saved = savedMusic.some((item) => item.url === loadedUrl);
  const thumbnail = music.videoId ? `https://i.ytimg.com/vi/${music.videoId}/hqdefault.jpg` : null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-2 pb-2 sm:px-4 sm:pb-4">
      <section className={cn("pointer-events-auto mx-auto mb-3 flex max-h-[calc(100dvh-7rem)] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-border bg-background/95 shadow-2xl backdrop-blur-xl", !expanded && "hidden")} aria-label="Expanded music player" aria-hidden={!expanded}>
          <header className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-accent/15 text-accent"><ListMusic className="h-4 w-4" /></span><div><p className="text-xs uppercase tracking-[0.18em] text-accent">Deep Mind Focus</p><p className="text-sm font-medium">Now playing</p></div></div>
            <div className="flex items-center gap-1"><Button variant="ghost" size="sm" onClick={() => setQueueOpen(!queueOpen)}><ListMusic className="h-4 w-4" />Queue</Button><Button variant="ghost" size="icon" aria-label="Minimize player" onClick={() => setExpanded(false)}><ArrowDown className="h-4 w-4" /></Button></div>
          </header>
          <div className="grid min-h-0 gap-5 overflow-y-auto p-4 sm:p-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(250px,.8fr)]">
            <div className="min-w-0 space-y-4">
              {error ? <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{error}</p> : null}
              <form onSubmit={onSubmit} className="flex gap-2"><Input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Paste a YouTube or YouTube Music link" aria-label="YouTube URL" aria-invalid={Boolean(error)} /><Button type="submit" variant="primary" disabled={busy}>{busy ? "Loading" : "Load"}</Button></form>
              <div className="relative aspect-video overflow-hidden rounded-2xl border border-border bg-black">
                <div ref={playerContainerRef} className={cn("absolute inset-0", loadedUrl ? "" : "hidden")} />
                {!loadedUrl ? <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(ellipse_at_center,_rgba(94,194,179,.14),_transparent_60%)] p-6 text-center"><span className="grid h-14 w-14 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent"><Play className="ml-1 h-6 w-6" /></span><p className="max-w-sm text-sm leading-6 text-muted">Add a YouTube video, mix, podcast, or playlist to create your listening space.</p></div> : null}
              </div>
              {music.hasMedia ? <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><p className="truncate font-semibold text-foreground">{music.title ?? "YouTube video"}</p><p className="mt-1 text-sm text-muted">{music.channel ?? "YouTube"}</p></div><Button variant="secondary" size="sm" disabled={saved} onClick={saveCurrent}><Plus className="h-4 w-4" />{saved ? "Saved" : "Save to library"}</Button></div> : null}
              {loadedUrl ? <Button variant="ghost" size="sm" onClick={clearPlayer}>Clear player</Button> : null}
              {suggestSave ? <p className="text-xs text-muted">Save this long video for a faster return.</p> : null}
            </div>
            {queueOpen ? <aside className="rounded-2xl border border-border bg-surface/70 p-4 sm:p-5">
              <div className="flex items-center justify-between"><div><h2 className="font-semibold">Up next</h2><p className="mt-1 text-xs text-muted">{music.queue.length ? `${music.queue.length} items in this playlist` : "Your queue will appear here"}</p></div><Button variant="ghost" size="icon" aria-label="Close queue" onClick={() => setQueueOpen(false)}><X className="h-4 w-4" /></Button></div>
              {music.queue.length ? <ol className="mt-4 space-y-2">{music.queue.map((id, index) => <li key={`${id}-${index}`} className="flex items-center gap-3 rounded-xl bg-surface-2 p-2"><span className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg"><Image src={`https://i.ytimg.com/vi/${id}/default.jpg`} alt="" fill unoptimized sizes="56px" className="object-cover" /></span><span className="text-xs text-muted">{String(index + 1).padStart(2, "0")}</span><span className="min-w-0 flex-1 truncate text-sm">{id === music.videoId ? music.title ?? "Now playing" : "YouTube playlist item"}</span></li>)}</ol> : <div className="mt-6 rounded-xl border border-dashed border-border p-5 text-center"><p className="text-sm text-muted">Start a playlist or saved video to build a queue.</p></div>}
            </aside> : null}
          </div>
      </section>
      <section className="pointer-events-auto mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-surface/95 px-3 py-2 shadow-2xl backdrop-blur-xl sm:grid-cols-[minmax(180px,1fr)_minmax(200px,1.2fr)_minmax(160px,1fr)] sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          {thumbnail ? <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl"><Image src={thumbnail} alt="" fill unoptimized sizes="44px" className="object-cover" /></span> : <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"><ListMusic className="h-5 w-5" /></div>}
          <div className="min-w-0"><p className="truncate text-sm font-medium text-foreground">{music.title ?? "Your focus soundtrack"}</p><p className="truncate text-xs text-muted">{music.hasMedia ? music.channel ?? "YouTube" : "Ready when you are"}</p></div>
        </div>
        <div className="flex items-center justify-center gap-1 sm:col-auto">
          <div className="hidden items-center gap-1 sm:flex">{music.canSkip ? <Button variant="ghost" size="icon" aria-label="Previous track" onClick={music.previous}><SkipBack className="h-4 w-4" /></Button> : null}</div>
          <Button variant="primary" size="icon" aria-label={music.playing ? "Pause music" : "Play music"} disabled={!music.hasMedia} onClick={music.toggle}>{music.playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}</Button>
          {music.canSkip ? <Button variant="ghost" size="icon" aria-label="Next track" onClick={music.next}><SkipForward className="h-4 w-4" /></Button> : null}
          <div className="hidden min-w-0 flex-1 items-center gap-2 md:flex"><span className="text-[10px] tabular-nums text-muted">{formatTime(position)}</span><input aria-label="Playback progress" type="range" min={0} max={Math.max(music.duration, 1)} step={1} value={Math.min(position, music.duration || position)} disabled={!music.hasMedia || music.duration <= 0} onChange={(event) => { const value = Number(event.target.value); setPosition(value); music.seek(value); }} className="h-1 w-full accent-[var(--accent)]" /><span className="text-[10px] tabular-nums text-muted">{formatTime(music.duration)}</span></div>
        </div>
        <div className="hidden items-center justify-end gap-1 sm:flex">
          {music.canSkip ? <Button variant={music.shuffled ? "secondary" : "ghost"} size="icon" aria-label={music.shuffled ? "Turn shuffle off" : "Turn shuffle on"} aria-pressed={music.shuffled} onClick={music.shuffle}><Shuffle className="h-4 w-4" /></Button> : null}
          {music.canSkip ? <Button variant={repeat ? "secondary" : "ghost"} size="icon" aria-label={repeat ? "Turn repeat off" : "Turn repeat on"} aria-pressed={repeat} onClick={() => setRepeat(!repeat)}><Repeat2 className="h-4 w-4" /></Button> : null}
          <div className="hidden items-center gap-2 lg:flex"><Volume2 className="h-4 w-4 text-muted" /><input aria-label="Volume" type="range" min={0} max={100} value={music.volume} onChange={(event) => music.setVolume(Number(event.target.value))} className="w-20 accent-[var(--accent)]" /></div>
          <Button variant="ghost" size="icon" aria-label="Open queue" aria-expanded={queueOpen} onClick={() => { setQueueOpen(!queueOpen); setExpanded(true); }}><ListMusic className="h-4 w-4" /></Button>
          <Button id="music-player-expand" variant="ghost" size="icon" aria-label={expanded ? "Minimize player" : "Expand player"} onClick={() => setExpanded(!expanded)}>{expanded ? <ArrowDown className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</Button>
        </div>
        <div className="flex items-center gap-1 sm:hidden">{music.canSkip ? <Button variant="ghost" size="icon" aria-label="Previous track" onClick={music.previous}><SkipBack className="h-4 w-4" /></Button> : null}{music.canSkip ? <Button variant={music.shuffled ? "secondary" : "ghost"} size="icon" aria-label={music.shuffled ? "Turn shuffle off" : "Turn shuffle on"} onClick={music.shuffle}><Shuffle className="h-4 w-4" /></Button> : null}{music.canSkip ? <Button variant={repeat ? "secondary" : "ghost"} size="icon" aria-label={repeat ? "Turn repeat off" : "Turn repeat on"} onClick={() => setRepeat(!repeat)}><Repeat2 className="h-4 w-4" /></Button> : null}<Button variant="ghost" size="icon" aria-label="Expand player" onClick={() => setExpanded(true)}><Maximize2 className="h-4 w-4" /></Button></div>
        <div className="col-span-2 flex min-w-0 items-center gap-2 px-1 md:hidden"><span className="text-[10px] tabular-nums text-muted">{formatTime(position)}</span><input aria-label="Playback progress" type="range" min={0} max={Math.max(music.duration, 1)} step={1} value={Math.min(position, music.duration || position)} disabled={!music.hasMedia || music.duration <= 0} onChange={(event) => { const value = Number(event.target.value); setPosition(value); music.seek(value); }} className="h-1 w-full accent-[var(--accent)]" /><span className="text-[10px] tabular-nums text-muted">{formatTime(music.duration)}</span></div>
      </section>
    </div>
  );
}
