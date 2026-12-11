"use client";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useGuestApp } from "@/features/app/GuestAppProvider";
import { parseYouTubeUrl } from "@/features/music/youtube";
import { Check, ChevronDown, ExternalLink, LoaderCircle, Search, Video } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface YouTubePlaylist {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  videoCount: number | null;
  url: string;
}

interface PlaylistResponse {
  playlists?: YouTubePlaylist[];
  nextPageToken?: string | null;
  error?: string;
  reconnect?: boolean;
}

function playlistIdFromUrl(url: string) {
  const parsed = parseYouTubeUrl(url);
  return parsed.ok && parsed.value.kind === "playlist" ? parsed.value.playlistId : null;
}

function startYouTubeConnect() {
  // OAuth starts at the server callback, so this must be a full-document navigation.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/api/youtube/connect");
}

export function YouTubePlaylistImporter({ open, onOpen, onClose }: { open: boolean; onOpen: () => void; onClose: () => void }) {
  const { savedMusic, saveMusic } = useGuestApp();
  const { notify } = useToast();
  const [playlists, setPlaylists] = useState<YouTubePlaylist[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const handledCallback = useRef(false);

  const importedIds = useMemo(() => new Set(savedMusic.flatMap((item) => {
    if (item.kind !== "playlist") return [];
    const id = item.playlistId ?? playlistIdFromUrl(item.url);
    return id ? [id] : [];
  })), [savedMusic]);
  const visiblePlaylists = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return query ? playlists.filter((item) => item.title.toLocaleLowerCase().includes(query)) : playlists;
  }, [playlists, search]);
  const importableVisible = visiblePlaylists.filter((item) => !importedIds.has(item.id));
  const selectedCount = [...selected].filter((id) => !importedIds.has(id)).length;
  const allVisibleSelected = importableVisible.length > 0 && importableVisible.every((item) => selected.has(item.id));

  const fetchPage = useCallback(async (pageToken?: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const url = new URL("/api/youtube/playlists", window.location.origin);
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      const response = await fetch(url, { cache: "no-store" });
      const data = await response.json() as PlaylistResponse;
      if (!response.ok) throw new Error(data.error ?? "Could not load YouTube playlists.");
      setPlaylists((current) => pageToken ? [...current, ...(data.playlists ?? [])] : data.playlists ?? []);
      setNextPageToken(data.nextPageToken ?? null);
      setConnected(true);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load YouTube playlists.");
      setConnected(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (handledCallback.current) return;
    const params = new URLSearchParams(window.location.search);
    const result = params.get("youtube");
    if (!result) return;
    handledCallback.current = true;
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.hash}`);
    // Consume the OAuth callback after hydration, then fetch playlist data server-side.
    setTimeout(() => {
      onOpen();
      if (result === "connected") void fetchPage();
      else if (result === "denied") setError("You canceled Google authorization. You can connect whenever you’re ready.");
      else if (result === "configuration") setError("YouTube import needs Google credentials configured on the server. See the setup guide in the project README.");
      else if (result === "state-error") setError("The sign-in request expired or could not be verified. Please connect again.");
      else setError("Google could not complete authorization. Please try again.");
    }, 0);
  }, [fetchPage, onOpen]);

  const close = () => {
    onClose();
    setPlaylists([]);
    setSelected(new Set());
    setSearch("");
    setNextPageToken(null);
    setError(null);
    setConnected(false);
    void fetch("/api/youtube/disconnect", { method: "POST", cache: "no-store" });
  };

  const toggleSelected = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllVisible = () => {
    setSelected((current) => {
      const next = new Set(current);
      if (allVisibleSelected) importableVisible.forEach((item) => next.delete(item.id));
      else importableVisible.forEach((item) => next.add(item.id));
      return next;
    });
  };

  const importSelected = () => {
    const chosen = playlists.filter((item) => selected.has(item.id) && !importedIds.has(item.id));
    chosen.forEach((item) => saveMusic({
      kind: "playlist",
      url: item.url,
      title: item.title,
      playlistId: item.id,
      thumbnailUrl: item.thumbnailUrl,
      description: item.description,
      videoCount: item.videoCount,
    }));
    if (chosen.length) notify(`Imported ${chosen.length} playlist${chosen.length === 1 ? "" : "s"} to your library.`);
    setSelected(new Set());
    close();
  };

  return (
    <Dialog open={open} title="Import from YouTube" description="Browse playlists owned by the Google account you connect. Saved playlists remain in this browser’s Lumen library." onClose={close} className="max-h-[min(88dvh,900px)] max-w-3xl overflow-hidden p-0" footer={
      <div className="flex w-full items-center justify-between gap-3"><span className="text-xs text-muted">{selectedCount} selected</span><div className="flex gap-2"><Button variant="ghost" onClick={close}>Cancel</Button><Button variant="primary" disabled={!selectedCount || loading} onClick={importSelected}>Import selected</Button></div></div>
    }>
      <div className="flex max-h-[calc(88dvh-11rem)] flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2 text-sm">{connected ? <><span className="h-2 w-2 rounded-full bg-accent" /><span className="text-foreground">YouTube connected for this import</span></> : <><span className="h-2 w-2 rounded-full bg-muted/50" /><span className="text-muted">Not connected</span></>}</div>
          {!connected ? <Button variant="secondary" size="sm" onClick={startYouTubeConnect}><Video className="h-4 w-4 text-red-400" />Connect YouTube<ExternalLink className="h-3.5 w-3.5" /></Button> : null}
        </div>

        {!connected && !loading ? <div className="px-5 py-5 sm:px-6"><p className="text-xs leading-5 text-muted">We only request read-only access to playlists owned by your account. YouTube’s API does not provide access to every playlist you have saved from other creators; you can still add those by pasting their links into the existing player.</p></div> : null}

        {error ? <div className="mx-5 mt-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm leading-5 text-danger sm:mx-6" role="alert">{error}{error.includes("expired") ? <Button className="ml-2" variant="ghost" size="sm" onClick={startYouTubeConnect}>Reconnect</Button> : null}</div> : null}

        {connected ? <>
          <div className="flex flex-wrap items-center gap-3 px-5 pt-4 sm:px-6">
            <div className="relative min-w-48 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input className="pl-9" aria-label="Search playlists" placeholder="Search your playlists" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
            <Button variant="ghost" size="sm" disabled={!importableVisible.length} onClick={toggleAllVisible}><span className="grid h-4 w-4 place-items-center rounded border border-border">{allVisibleSelected ? <Check className="h-3 w-3" /> : null}</span>Select all visible</Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
            {loading && !playlists.length ? <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted"><LoaderCircle className="h-4 w-4 animate-spin" />Loading your playlists…</div> : null}
            {!loading && !playlists.length && !error ? <div className="flex min-h-48 flex-col items-center justify-center text-center"><Video className="h-8 w-8 text-muted" /><p className="mt-3 font-medium">No owned playlists found</p><p className="mt-1 max-w-sm text-sm leading-5 text-muted">If you’re looking for playlists made by other creators, paste their playlist links into the existing music player.</p></div> : null}
            {playlists.length && !visiblePlaylists.length ? <p className="py-8 text-center text-sm text-muted">No playlists match “{search}”.</p> : null}
            <ul className="space-y-2">{visiblePlaylists.map((playlist) => {
              const alreadyImported = importedIds.has(playlist.id);
              return <li key={playlist.id}><label className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition-colors ${alreadyImported ? "border-border bg-background/50 opacity-75" : selected.has(playlist.id) ? "border-accent/50 bg-accent/5" : "border-border bg-surface-2 hover:border-border-strong"}`}>
                <input type="checkbox" checked={alreadyImported || selected.has(playlist.id)} disabled={alreadyImported} onChange={() => toggleSelected(playlist.id)} className="h-4 w-4 shrink-0 accent-[var(--accent)]" aria-label={`Select ${playlist.title}`} />
                <span className="relative h-14 w-24 shrink-0 overflow-hidden rounded-xl bg-surface-3">{playlist.thumbnailUrl ? <Image src={playlist.thumbnailUrl} alt="" fill unoptimized sizes="96px" className="object-cover" /> : <span className="grid h-full place-items-center text-accent"><Video className="h-5 w-5" /></span>}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-foreground">{playlist.title}</span><span className="mt-1 block truncate text-xs text-muted">{playlist.videoCount === null ? "Playlist" : `${playlist.videoCount} videos`}{playlist.description ? ` · ${playlist.description}` : ""}</span></span>
                {alreadyImported ? <span className="shrink-0 rounded-full bg-accent/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-accent">Already imported</span> : null}
              </label></li>;
            })}</ul>
            {loading && playlists.length ? <p className="py-4 text-center text-xs text-muted"><LoaderCircle className="mr-2 inline h-3.5 w-3.5 animate-spin" />Loading more playlists…</p> : null}
          </div>
          {nextPageToken ? <div className="border-t border-border px-5 py-3 text-center sm:px-6"><Button variant="ghost" size="sm" disabled={loading} onClick={() => void fetchPage(nextPageToken)}>Load more playlists<ChevronDown className="h-4 w-4" /></Button></div> : null}
        </> : null}
      </div>
    </Dialog>
  );
}
