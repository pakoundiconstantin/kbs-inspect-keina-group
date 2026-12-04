import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function KeinaLogo() {
  return (
    <img
      src="/logos/keinagroup.jpeg"
      alt="Keina Group"
      className="h-9 w-24 object-contain sm:h-12 sm:w-36"
    />
  );
}

export function KbsLogo() {
  return (
    <img
      src="/logos/kbsc.jpg"
      alt="KBS Construct"
      className="h-9 w-24 object-contain sm:h-12 sm:w-36"
    />
  );
}

export function AppHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto grid max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-2">
        <Link to="/" aria-label="Accueil KBS Inspect" className="col-start-1 row-start-1">
          <KeinaLogo />
        </Link>
        <div className="col-start-3 row-start-1 justify-self-end">
          <KbsLogo />
        </div>
        {children ? (
          <div className="col-span-3 col-start-1 row-start-2 flex justify-end sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:justify-center">
            {children}
          </div>
        ) : null}
      </div>
    </header>
  );
}
