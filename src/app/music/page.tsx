"use client";

import { Button } from "@/components/ui/button";
import { useGuestApp } from "@/features/app/GuestAppProvider";
import { useMusicPlayback } from "@/features/music/MusicPlaybackContext";
import { parseYouTubeUrl } from "@/features/music/youtube";
import { YouTubePlaylistImporter } from "@/features/music/YouTubePlaylistImporter";
import { cn } from "@/lib/cn";
import { ArrowUpRight, AudioLines, Bookmark, ChevronLeft, ChevronRight, Disc3, Headphones, Library, ListMusic, Music2, Play, Radio, Video } from "lucide-react";
import Image from "next/image";
import { useMemo, useState } from "react";

type Shelf = "home" | "library" | "playlists" | "videos";

const collections = [
  { title: "Deep Work", description: "Long-form focus sessions", icon: Headphones, tone: "from-teal-500/20 to-cyan-950/10" },
  { title: "Lo-Fi", description: "Soft beats for steady progress", icon: AudioLines, tone: "from-violet-500/20 to-indigo-950/10" },
  { title: "Ambient", description: "Atmosphere without distraction", icon: Radio, tone: "from-sky-500/20 to-blue-950/10" },
  { title: "Classical", description: "Instrumental focus listening", icon: Disc3, tone: "from-amber-500/15 to-orange-950/10" },
  { title: "Rain & Nature", description: "Gentle soundscapes from outside", icon: Music2, tone: "from-emerald-500/20 to-green-950/10" },
  { title: "Coffee Shop", description: "A little room tone for your desk", icon: AudioLines, tone: "from-rose-500/15 to-amber-950/10" },
];

function artworkUrl(url: string) {
  const parsed = parseYouTubeUrl(url);
  return parsed.ok && parsed.value.kind === "video" ? `https://i.ytimg.com/vi/${parsed.value.videoId}/hqdefault.jpg` : null;
}

export default function MusicPage() {
  const { savedMusic, deleteSavedMusic } = useGuestApp();
  const music = useMusicPlayback();
  const [shelf, setShelf] = useState<Shelf>("home");
  const [collapsed, setCollapsed] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const videos = useMemo(() => savedMusic.filter((item) => item.kind === "video"), [savedMusic]);
  const playlists = useMemo(() => savedMusic.filter((item) => item.kind === "playlist"), [savedMusic]);
  const navigation: { id: Shelf; label: string; icon: typeof Music2 }[] = [
    { id: "home", label: "Music home", icon: Music2 },
    { id: "library", label: "Your library", icon: Library },
    { id: "playlists", label: "Playlists", icon: ListMusic },
    { id: "videos", label: "Saved videos", icon: Video },
  ];

  const play = (url: string) => music.loadUrl(url);
  const savedCard = (item: (typeof savedMusic)[number]) => {
    const image = item.thumbnailUrl ?? artworkUrl(item.url);
    return <article key={item.id} className="group rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-border-strong hover:bg-surface-2">
      <button type="button" className="relative block aspect-video w-full overflow-hidden rounded-xl bg-gradient-to-br from-accent/20 via-surface-3 to-surface-2 text-left" onClick={() => play(item.url)} aria-label={`Play ${item.title}`}>
        {image ? <Image src={image} alt="" fill unoptimized sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" className="object-cover transition-transform duration-300 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center text-accent"><ListMusic className="h-8 w-8" /></div>}
        <span className="absolute bottom-2 right-2 grid h-10 w-10 translate-y-1 place-items-center rounded-full bg-accent text-accent-foreground opacity-0 shadow-lg transition-all group-hover:translate-y-0 group-hover:opacity-100"><Play className="ml-0.5 h-4 w-4" /></span>
      </button>
      <div className="mt-3 flex items-start gap-2"><button type="button" className="min-w-0 flex-1 text-left" onClick={() => play(item.url)}><h3 className="truncate text-sm font-semibold text-foreground">{item.title}</h3><p className="mt-1 text-xs capitalize text-muted">Saved {item.kind}</p></button><Button variant="ghost" size="icon" aria-label={`Remove ${item.title}`} onClick={() => deleteSavedMusic(item.id)} className="h-8 w-8"><span aria-hidden="true">×</span></Button></div>
    </article>;
  };

  return (
    <section className="mx-auto max-w-7xl">
      <div className="grid gap-5 lg:grid-cols-[auto_minmax(0,1fr)]">
        <aside className={cn("hidden self-start rounded-3xl border border-border bg-surface/70 p-3 transition-all lg:block", collapsed ? "w-[76px]" : "w-60")}>
          <div className={cn("mb-4 flex items-center", collapsed ? "justify-center" : "justify-between px-2")}>
            {!collapsed ? <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">Listen</p><p className="mt-1 text-sm font-semibold">Your music</p></div> : null}
            <Button variant="ghost" size="icon" aria-label={collapsed ? "Expand music navigation" : "Collapse music navigation"} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}</Button>
          </div>
          <nav aria-label="Music navigation" className="space-y-1">{navigation.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setShelf(id)} aria-current={shelf === id ? "page" : undefined} title={collapsed ? label : undefined} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors", shelf === id ? "bg-accent/10 text-accent" : "text-muted hover:bg-surface-2 hover:text-foreground", collapsed && "justify-center px-0")}><Icon className="h-4 w-4 shrink-0" />{collapsed ? null : <span>{label}</span>}</button>)}</nav>
          <div className={cn("my-4 border-t border-border", collapsed ? "mx-2" : "mx-2")} />
          {!collapsed ? <><div className="flex items-center justify-between px-2"><p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-muted">Playlists</p><span className="text-[10px] text-muted">{playlists.length}</span></div><div className="mt-2 space-y-1">{playlists.length ? playlists.slice(0, 5).map((item) => <button key={item.id} type="button" onClick={() => play(item.url)} className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left text-xs text-muted hover:bg-surface-2 hover:text-foreground"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-accent"><ListMusic className="h-4 w-4" /></span><span className="truncate">{item.title}</span></button>) : <p className="px-2 py-2 text-xs leading-5 text-muted">Saved playlists will show up here.</p>}</div></> : <div className="text-center text-xs text-muted">{playlists.length}</div>}
        </aside>

        <div className="min-w-0 space-y-8 pb-28">
          <nav aria-label="Music navigation" className="flex gap-2 overflow-x-auto pb-1 lg:hidden">{navigation.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setShelf(id)} aria-current={shelf === id ? "page" : undefined} className={cn("flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs", shelf === id ? "border-accent/40 bg-accent/10 text-accent" : "border-border bg-surface text-muted")}><Icon className="h-3.5 w-3.5" />{label}</button>)}</nav>
          <header id="music-home" className="relative overflow-hidden rounded-3xl border border-border bg-[radial-gradient(ellipse_at_top_right,_rgba(94,194,179,.16),_transparent_45%),linear-gradient(135deg,var(--surface),var(--background))] p-6 sm:p-9">
            <div className="relative z-10 max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Your listening space</p><h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Make room to focus.</h1><p className="mt-3 max-w-lg text-sm leading-6 text-muted sm:text-base">A quieter place for the sound that helps you settle in. Pick up where you left off or bring in something new.</p><div className="mt-6 flex flex-wrap gap-3"><Button variant="primary" onClick={() => document.getElementById("music-player-expand")?.click()}><Play className="h-4 w-4" />Open player</Button><Button variant="secondary" onClick={() => setShelf("library")}><Bookmark className="h-4 w-4" />Your library <ArrowUpRight className="h-3.5 w-3.5" /></Button></div></div>
            <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 hidden h-72 w-72 rounded-full border border-accent/10 sm:block"><div className="absolute inset-7 rounded-full border border-accent/10" /><div className="absolute inset-14 rounded-full border border-accent/10" /><div className="absolute inset-0 m-auto h-28 w-28 rounded-full bg-accent/10 blur-2xl" /></div>
          </header>

          {shelf === "home" ? <>
            <section aria-labelledby="recent-title"><div className="mb-4 flex items-end justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Pick up where you left off</p><h2 id="recent-title" className="mt-1 text-xl font-semibold">Recently played</h2></div></div>{music.hasMedia ? <button type="button" onClick={() => music.toggle()} className="flex w-full items-center gap-4 rounded-2xl border border-border bg-surface p-3 text-left hover:bg-surface-2 sm:max-w-xl"><div className="relative grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-3 text-accent">{music.videoId ? <Image src={`https://i.ytimg.com/vi/${music.videoId}/mqdefault.jpg`} alt="" fill unoptimized sizes="80px" className="object-cover" /> : <Play className="h-5 w-5" />}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{music.title ?? "YouTube playback"}</p><p className="mt-1 text-xs text-muted">{music.channel ?? "Currently loaded"}</p></div><span className="grid h-10 w-10 place-items-center rounded-full bg-accent text-accent-foreground"><Play className="ml-0.5 h-4 w-4" /></span></button> : <div className="rounded-2xl border border-dashed border-border bg-surface/40 p-5"><p className="text-sm font-medium">Nothing in your listening history yet</p><p className="mt-1 text-sm text-muted">Your current session will appear here while it is loaded.</p></div>}</section>
            <section aria-labelledby="collections-title"><div className="mb-4"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Find your kind of quiet</p><h2 id="collections-title" className="mt-1 text-xl font-semibold">Focus collections</h2><p className="mt-1 text-sm text-muted">Ideas for the soundtrack to your next session.</p></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{collections.map(({ title, description, icon: Icon, tone }) => <article key={title} className={`rounded-2xl border border-border bg-gradient-to-br ${tone} p-4`}><div className="flex items-center justify-between"><span className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-background/30 text-accent"><Icon className="h-5 w-5" /></span><span className="text-[10px] uppercase tracking-wider text-muted">Collection idea</span></div><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-1 text-xs text-muted">{description}</p><p className="mt-3 border-t border-white/10 pt-3 text-xs text-muted">Add matching saved music to build this collection.</p></article>)}</div></section>
            <section aria-labelledby="saved-title"><div className="mb-4 flex items-end justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Saved for later</p><h2 id="saved-title" className="mt-1 text-xl font-semibold">Your library</h2></div><button type="button" className="text-sm text-accent hover:underline" onClick={() => setShelf("library")}>See all</button></div>{savedMusic.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{savedMusic.slice(0, 3).map(savedCard)}</div> : <div className="rounded-2xl border border-dashed border-border bg-surface/40 p-5"><p className="text-sm font-medium">Your library is ready for something good</p><p className="mt-1 text-sm text-muted">Load a YouTube video or playlist, then save it from the player.</p></div>}</section>
          </> : null}

          {shelf === "library" ? <section id="music-library"><div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Your saved listening</p><h1 className="mt-1 text-2xl font-semibold">Your library</h1><p className="mt-1 text-sm text-muted">Saved music stays on this device with your guest profile.</p></div><Button variant="secondary" onClick={() => setImportOpen(true)}><Video className="h-4 w-4 text-red-400" />Import from YouTube</Button></div>{savedMusic.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{savedMusic.map(savedCard)}</div> : <div className="rounded-3xl border border-dashed border-border bg-surface/40 p-8 text-center"><Library className="mx-auto h-8 w-8 text-accent" /><h2 className="mt-3 font-semibold">Your library is empty</h2><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">Load a YouTube video or playlist from the player and save it here for easy access.</p></div>}</section> : null}
          {shelf === "playlists" ? <section><div className="mb-5"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Long-form listening</p><h1 className="mt-1 text-2xl font-semibold">Saved playlists</h1></div>{playlists.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{playlists.map(savedCard)}</div> : <div className="rounded-3xl border border-dashed border-border bg-surface/40 p-8 text-center"><ListMusic className="mx-auto h-8 w-8 text-accent" /><h2 className="mt-3 font-semibold">No saved playlists yet</h2><p className="mt-2 text-sm text-muted">Playlists you save from the player will appear here.</p></div>}</section> : null}
          {shelf === "videos" ? <section><div className="mb-5"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Return to a favorite session</p><h1 className="mt-1 text-2xl font-semibold">Saved videos</h1></div>{videos.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{videos.map(savedCard)}</div> : <div className="rounded-3xl border border-dashed border-border bg-surface/40 p-8 text-center"><Video className="mx-auto h-8 w-8 text-accent" /><h2 className="mt-3 font-semibold">No saved videos yet</h2><p className="mt-2 text-sm text-muted">Videos you save from the player will appear here.</p></div>}</section> : null}
        </div>
      </div>
      <YouTubePlaylistImporter open={importOpen} onOpen={() => { setShelf("library"); setImportOpen(true); }} onClose={() => setImportOpen(false)} />
    </section>
  );
}
