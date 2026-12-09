"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

type PlayerControls = { play: () => void; pause: () => void; next: () => void; previous: () => void; shuffle: (enabled: boolean) => void; loadUrl: (url: string) => void; playQueue: (videoIds: string[]) => void };

interface MusicPlaybackValue {
  title: string | null;
  playing: boolean;
  hasMedia: boolean;
  canSkip: boolean;
  shuffled: boolean;
  setTrack: (title: string | null, playing: boolean, hasMedia: boolean, canSkip: boolean) => void;
  setShuffled: (shuffled: boolean) => void;
  registerControls: (controls: PlayerControls | null) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  shuffle: () => void;
  loadUrl: (url: string) => void;
  playQueue: (videoIds: string[]) => void;
}

const MusicPlaybackContext = createContext<MusicPlaybackValue | null>(null);

export function MusicPlaybackProvider({ children }: { children: React.ReactNode }) {
  const [track, setTrackState] = useState({ title: null as string | null, playing: false, hasMedia: false, canSkip: false, shuffled: false });
  const [controls, setControls] = useState<PlayerControls | null>(null);
  const setTrack = useCallback((title: string | null, playing: boolean, hasMedia: boolean, canSkip: boolean) => {
    setTrackState((current) => ({ title, playing, hasMedia, canSkip, shuffled: canSkip ? current.shuffled : false }));
  }, []);
  const setShuffled = useCallback((shuffled: boolean) => setTrackState((current) => ({ ...current, shuffled })), []);
  const registerControls = useCallback((value: PlayerControls | null) => setControls(() => value), []);
  const toggle = useCallback(() => {
    if (track.playing) controls?.pause();
    else controls?.play();
  }, [controls, track.playing]);
  const shuffle = useCallback(() => {
    if (!track.canSkip) return;
    const next = !track.shuffled;
    controls?.shuffle(next);
    setShuffled(next);
  }, [track.canSkip, track.shuffled, controls, setShuffled]);
  const value = useMemo(() => ({ ...track, setTrack, setShuffled, registerControls, toggle, next: () => controls?.next(), previous: () => controls?.previous(), shuffle, loadUrl: (url: string) => controls?.loadUrl(url), playQueue: (ids: string[]) => controls?.playQueue(ids) }), [track, setTrack, setShuffled, registerControls, toggle, controls, shuffle]);
  return <MusicPlaybackContext.Provider value={value}>{children}</MusicPlaybackContext.Provider>;
}

export function useMusicPlayback() {
  const value = useContext(MusicPlaybackContext);
  if (!value) throw new Error("useMusicPlayback must be used within MusicPlaybackProvider");
  return value;
}
