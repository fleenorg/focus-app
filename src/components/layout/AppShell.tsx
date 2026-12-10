"use client";

import { Header } from "./Header";
import { FocusMusic } from "@/features/music/FocusMusic";
import { TabPresence } from "@/features/timer/TabPresence";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <TabPresence />
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-36 pt-6 sm:px-6 sm:pt-8">
        {children}
      </main>
      <div className="contents">
        <FocusMusic />
      </div>
    </div>
  );
}
