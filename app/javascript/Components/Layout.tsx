import React, { useRef } from "react";
import { ErrorBanner } from "../Errors";
import { useAuth } from "../Auth";
import { Rail, BottomTabs, MobileHeader } from "./Shell";
import useScrollMemory from "./Shell/scrollMemory";

const Layout = ({ children }: { children: React.ReactNode }) => {
  const auth = useAuth();
  const main = useRef<HTMLElement>(null);
  useScrollMemory(main);

  // Signed-out visitors (Home / Login / Sign-up) get no shell chrome.
  if (!auth.user) {
    return (
      <>
        <ErrorBanner />
        <main className="mx-auto min-h-screen w-full max-w-7xl px-4 py-6">
          {children}
        </main>
      </>
    );
  }

  return (
    // Phones: the shell is pinned to the screen's edges (not sized with vh/dvh
    // units, which disagree with mobile browser toolbars) and only <main>
    // scrolls, so the top bar and the bottom tabs never move. Desktop: the
    // page scrolls as usual next to the sticky rail. Printing drops the
    // chrome and lets the page flow onto as many sheets as it needs.
    <div className="fixed inset-0 overflow-hidden bg-background lg:static lg:flex lg:min-h-screen lg:overflow-visible print:static print:block print:overflow-visible print:bg-transparent">
      <div className="contents print:hidden">
        <Rail />
      </div>
      <div className="flex h-full flex-1 flex-col lg:h-auto lg:min-h-screen print:block print:h-auto">
        <div className="contents print:hidden">
          <MobileHeader />
          <ErrorBanner />
        </div>
        <main
          ref={main}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 lg:overflow-visible lg:px-8 lg:py-6 print:overflow-visible print:p-0"
        >
          {children}
        </main>
        <div className="contents print:hidden">
          <BottomTabs />
        </div>
      </div>
    </div>
  );
};

export default Layout;
