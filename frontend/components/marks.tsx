import type { Status } from "@/lib/types";
import { LOGO, LOGO_BOX, TONES } from "./logo-shapes";

export const Logo = () => (
  <svg viewBox={`${LOGO_BOX.x} ${LOGO_BOX.y} ${LOGO_BOX.w} ${LOGO_BOX.h}`} role="img" aria-label="BriefReady" className="h-10 w-auto">
    {LOGO.map((p) => <path key={p.d} d={p.d} fill={p.tone === "forest" ? "currentColor" : p.tone === "leaf" ? `var(--logo-tick, ${TONES.leaf})` : TONES[p.tone]} fillRule="evenodd" />)}
  </svg>
);

export const STATUS: Record<Status, { name: string; color: string; icon: React.ReactNode }> = {
  confirmed: { name: "Confirmed", color: "text-leaf", icon: <path d="M3 8.500 6.500 12 13 4.500" /> },
  unclear: { name: "Unclear", color: "text-ochre", icon: <path d="M1.500 9.500c2-4 4-4 6.500-1.500s4.500 2.500 6.500-1.500" /> },
  missing: { name: "Missing", color: "text-brick", icon: <circle cx="8" cy="8" r="5.500" strokeDasharray="2.600 3.160" /> },
  added: { name: "Added by you", color: "text-plum", icon: <path d="M8 3v10M3 8h10" /> },
};

export const StatusIcon = ({ status, className = "size-4" }: { status: Status; className?: string }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className={`${STATUS[status].color} shrink-0 ${className}`}>
    {STATUS[status].icon}
  </svg>
);
