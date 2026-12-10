"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState, type ComponentProps } from "react";

const Go = createContext<(href: string) => boolean>(() => false);
const COVERED = 820;
const DELAYS = [0.06, 0.2, 0, 0.14, 0.26, 0.1, 0.22];
const LAST = DELAYS.indexOf(Math.max(...DELAYS));

export function PageWipe({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  // The path we are leaving. Once the path changes, the strokes pull back.
  const [from, setFrom] = useState<string | null>(null);

  const go = (href: string) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || href.split("?")[0] === path) return false;
    setFrom(path);
    setTimeout(() => router.push(href), COVERED);
    return true;
  };

  const phase = from === path ? "cover" : "reveal";
  return (
    <Go value={go}>
      {children}
      {from !== null && (
        <div className="wipe" data-phase={phase} key={phase} aria-hidden>
          {DELAYS.map((d, i) => (
            <div key={i} style={{ "--d": `${d}s` } as React.CSSProperties}>
              <i onAnimationEnd={() => phase === "reveal" && i === LAST && setFrom(null)} />
              <i />
            </div>
          ))}
        </div>
      )}
    </Go>
  );
}

/** A normal link that plays the wipe. Modified clicks and reduced motion behave as usual. */
export function WipeLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const go = useContext(Go);
  return <Link href={href} onNavigate={(e) => { if (go(href)) e.preventDefault(); }} {...props} />;
}
