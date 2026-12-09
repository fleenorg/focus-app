"use client";

import { Button } from "@/components/ui/button";
import { useGuestApp } from "@/features/app/GuestAppProvider";
import { useMusicPlayback } from "@/features/music/MusicPlaybackContext";
import { parseYouTubeUrl } from "@/features/music/youtube";
import { ListMusic, PanelLeftClose, PanelLeftOpen, Shuffle, Theater } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type MusicView = "library" | "theater";
const VIEW_KEY = "lumen.music.view";

export default function MusicPage() {
  const { savedMusic, deleteSavedMusic } = useGuestApp();
  const { hasMedia, title, loadUrl, playQueue } = useMusicPlayback();
  const [view, setView] = useState<MusicView>("library");
  const [libraryOpen, setLibraryOpen] = useState(true);
  const videoIds = useMemo(() => savedMusic.flatMap((item) => {
    if (item.kind !== "video") return [];
    const parsed = parseYouTubeUrl(item.url);
    return parsed.ok && parsed.value.kind === "video" ? [parsed.value.videoId] : [];
  }), [savedMusic]);

  useEffect(() => {
    const stored = window.localStorage.getItem(VIEW_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored === "theater" || stored === "library") setView(stored);
  }, []);

  const changeView = (next: MusicView) => {
    setView(next);
    window.localStorage.setItem(VIEW_KEY, next);
  };

  return (
    <section className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Your listening space</p>
          <h1 className="mt-1 text-2xl font-semibold text-foreground">Music</h1>
          <p className="mt-2 text-sm text-muted">Pick something to watch or listen to while you work.</p>
        </div>
        <div className="flex rounded-full border border-border bg-surface p-1" aria-label="Music page layout">
          <Button size="sm" variant={view === "library" ? "secondary" : "ghost"} aria-pressed={view === "library"} onClick={() => changeView("library")}><ListMusic className="h-4 w-4" /> Library</Button>
          <Button size="sm" variant={view === "theater" ? "secondary" : "ghost"} aria-pressed={view === "theater"} onClick={() => changeView("theater")}><Theater className="h-4 w-4" /> Theater</Button>
        </div>
      </header>

      <div className={view === "library" ? "grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)_260px]" : "grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]"}>
        {(view === "library" || libraryOpen) ? (
          <aside className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <div><h2 className="font-semibold text-foreground">Your library</h2><p className="mt-1 text-xs text-muted">Saved videos and playlists</p></div>
              {videoIds.length > 1 ? <Button variant="ghost" size="icon" aria-label="Shuffle saved videos" title="Shuffle saved videos" onClick={() => playQueue([...videoIds].sort(() => Math.random() - 0.5))}><Shuffle className="h-4 w-4" /></Button> : null}
            </div>
            {savedMusic.length ? <ul className="mt-4 space-y-2">{savedMusic.map((item) => (
              <li key={item.id} className="flex items-center gap-2 rounded-xl bg-surface-2 p-2">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => loadUrl(item.url)}>
                  <span className="block text-[10px] uppercase tracking-wider text-muted">{item.kind}</span>
                  <span className="block truncate text-sm text-foreground">{item.title}</span>
                </button>
                <Button size="sm" variant="ghost" aria-label={`Remove ${item.title}`} onClick={() => deleteSavedMusic(item.id)}>×</Button>
              </li>
            ))}</ul> : <p className="mt-5 text-sm leading-6 text-muted">Your library is empty. Load a YouTube video or playlist, then choose “Save for later.”</p>}
          </aside>
        ) : null}

        <div className="min-w-0 space-y-4">
          {view === "theater" ? <Button variant="ghost" size="sm" onClick={() => setLibraryOpen(!libraryOpen)}>{libraryOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}{libraryOpen ? "Hide library" : "Show library"}</Button> : null}
          <div id="music-page-player" />
          {!hasMedia ? <div className="rounded-2xl border border-dashed border-border-strong bg-surface/70 p-6 text-center"><h2 className="font-medium text-foreground">Ready when you are</h2><p className="mt-2 text-sm text-muted">Paste a YouTube link in the player or choose something from your library.</p></div> : <p className="truncate px-1 text-sm text-muted">Now playing: <span className="text-foreground">{title ?? "YouTube video"}</span></p>}
        </div>

        {view === "library" ? <aside className="rounded-2xl border border-border bg-surface p-4"><h2 className="font-semibold text-foreground">Up next</h2><p className="mt-1 text-xs text-muted">Choose a saved item to start it.</p><div className="mt-4 space-y-2">{savedMusic.filter((item) => item.kind === "playlist").map((item) => <button key={item.id} type="button" className="block w-full truncate rounded-xl bg-surface-2 p-3 text-left text-sm text-foreground hover:bg-surface-3" onClick={() => loadUrl(item.url)}>▶ {item.title}</button>)}{!savedMusic.some((item) => item.kind === "playlist") ? <p className="text-sm text-muted">Saved playlists will appear here.</p> : null}</div></aside> : null}
      </div>
    </section>
  );
}
