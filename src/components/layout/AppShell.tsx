"use client";

import { Header } from "./Header";
import { FocusMusic } from "@/features/music/FocusMusic";
import { TabPresence } from "@/features/timer/TabPresence";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <TabPresence />
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <div id="music-portal-root" className="pointer-events-none fixed inset-0 z-40" />
      <div className="contents">
        <FocusMusic />
      </div>
    </div>
  );
}
