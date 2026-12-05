export default function MusicPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-2xl border border-border bg-surface p-6">
        <h1 className="text-lg font-semibold text-foreground">Saved music</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Your saved videos and playlists are available in the Focus Music panel below.
          Playback stays active while you move between pages.
        </p>
      </div>
    </div>
  );
}
