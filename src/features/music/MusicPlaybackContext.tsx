"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

type PlayerControls = {
  play: () => void;
  pause: () => void;
  next: () => void;
  previous: () => void;
  shuffle: (enabled: boolean) => void;
  loadUrl: (url: string) => void;
  playQueue: (videoIds: string[]) => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
};

interface MusicPlaybackValue {
  title: string | null;
  channel: string | null;
  videoId: string | null;
  playing: boolean;
  hasMedia: boolean;
  canSkip: boolean;
  shuffled: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  queue: string[];
  setTrack: (title: string | null, channel: string | null, videoId: string | null, playing: boolean, hasMedia: boolean, canSkip: boolean, currentTime: number, duration: number, volume: number, queue: string[]) => void;
  setShuffled: (shuffled: boolean) => void;
  registerControls: (controls: PlayerControls | null) => void;
  registerLoadUrl: (loader: ((url: string) => void) | null) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  shuffle: () => void;
  loadUrl: (url: string) => void;
  playQueue: (videoIds: string[]) => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
}

const MusicPlaybackContext = createContext<MusicPlaybackValue | null>(null);

const emptyTrack = {
  title: null as string | null,
  channel: null as string | null,
  videoId: null as string | null,
  playing: false,
  hasMedia: false,
  canSkip: false,
  shuffled: false,
  currentTime: 0,
  duration: 0,
  volume: 70,
  queue: [] as string[],
};

export function MusicPlaybackProvider({ children }: { children: React.ReactNode }) {
  const [track, setTrackState] = useState(emptyTrack);
  const [controls, setControls] = useState<PlayerControls | null>(null);
  const [loadHandler, setLoadHandler] = useState<((url: string) => void) | null>(null);
  const setTrack = useCallback((title: string | null, channel: string | null, videoId: string | null, playing: boolean, hasMedia: boolean, canSkip: boolean, currentTime: number, duration: number, volume: number, queue: string[]) => {
    setTrackState((current) => ({ ...current, title, channel, videoId, playing, hasMedia, canSkip, currentTime, duration, volume, queue: [...queue], shuffled: canSkip ? current.shuffled : false }));
  }, []);
  const setShuffled = useCallback((shuffled: boolean) => setTrackState((current) => ({ ...current, shuffled })), []);
  const registerControls = useCallback((value: PlayerControls | null) => setControls(() => value), []);
  const registerLoadUrl = useCallback((loader: ((url: string) => void) | null) => setLoadHandler(() => loader), []);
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
  const seek = useCallback((seconds: number) => controls?.seek(seconds), [controls]);
  const setVolume = useCallback((volume: number) => controls?.setVolume(volume), [controls]);
  const value = useMemo(() => ({
    ...track,
    setTrack,
    setShuffled,
    registerControls,
    registerLoadUrl,
    toggle,
    next: () => controls?.next(),
    previous: () => controls?.previous(),
    shuffle,
    loadUrl: (url: string) => loadHandler ? loadHandler(url) : controls?.loadUrl(url),
    playQueue: (ids: string[]) => controls?.playQueue(ids),
    seek,
    setVolume,
  }), [track, setTrack, setShuffled, registerControls, registerLoadUrl, toggle, controls, loadHandler, shuffle, seek, setVolume]);
  return <MusicPlaybackContext.Provider value={value}>{children}</MusicPlaybackContext.Provider>;
}

export function useMusicPlayback() {
  const value = useContext(MusicPlaybackContext);
  if (!value) throw new Error("useMusicPlayback must be used within MusicPlaybackProvider");
  return value;
}
