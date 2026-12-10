import { CHECKLISTS, SLOTS } from "./checklists.ts";
import { approxRe, clauseAt, clientOnly, findHedges, findVague } from "./lexicon.ts";
import { createDraft, mask } from "./review.ts";
import { SAMPLES } from "./samples.ts";
import type { Draft, ExtractedPoint, Extraction, ProjectType } from "./types.ts";

export const MAX_INPUT = 6000;

/** Set NEXT_PUBLIC_ANALYSE_URL=/api/analyse once the backend route exists. */
const API = process.env.NEXT_PUBLIC_ANALYSE_URL;

const GUESS: [ProjectType, RegExp][] = [
  ["webapp", /\b(?:web ?app|dashboard|portal|saas|crm)\b/i],
  ["website", /\b(?:web\s?site|site|landing page|web ?page)\b/i],
  ["mobile", /\b(?:app|android|ios)\b/i],
  ["video", /\b(?:videos?|reels?|footage|youtube)\b/i],
  ["branding", /\b(?:logo|brand|branding|packaging)\b/i],
  ["content", /\b(?:articles?|blogs?|copywriting|writer|newsletter)\b/i],
];

// Mentions that say one exact thing. Everything else needs reading before it can be confirmed.
const ANY = /./;
const PLAIN: Record<string, RegExp> = {
  deliverable: ANY, pages: ANY, budget: ANY, platforms: ANY, length: ANY, volume: ANY, concepts: ANY, assets: ANY,
  deadline: /\d.*\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|month|days?|weeks?)/i,
};
const DOUBT = /\b(?:no|not|never|without|instead|old|existing|current|last time|nahi|if)\b|n['’]t\b/i;

/** Rules only mode. Flags what is vague or mentioned and, on purpose, confirms nothing. */
export function scan(whole: string): Extraction {
  const text = clientOnly(whole);
  const projectType = GUESS.find(([, re]) => re.test(text))?.[0] ?? "website";
  const vague = findVague(text);
  const points = CHECKLISTS[projectType].flatMap((slot): ExtractedPoint[] => {
    const soft = vague.filter((v) => v.slot === slot);
    const plain = new Set<string>(), rough = new Set<string>(), open = new Set(soft.map((v) => v.quote));
    for (const m of text.matchAll(SLOTS[slot].cue ?? /$^/g)) {
      const end = m.index + m[0].length;
      const near = [...text.matchAll(approxRe)].find((a) => a.index < end && a.index + a[0].length > m.index);
      const clause = clauseAt(text, m.index, end);
      const sure = PLAIN[slot]?.test(m[0]) && !clause.question && !DOUBT.test(clause.text) && !findHedges(clause.text).length;
      if (near) rough.add(text.slice(near.index, Math.max(end, near.index + near[0].length)));
      else (sure ? plain : open).add(m[0].trim());
    }
    const point = (quotes: Set<string>, more: Partial<ExtractedPoint>): ExtractedPoint[] =>
      quotes.size ? [{ slot, label: SLOTS[slot].label, status: "unclear", quotes: [...quotes].slice(0, 5), ...more }] : [];
    return [
      ...point(plain, { plain: true }),
      ...point(rough, { reason: "An approximate figure. It does not say how far it can move." }),
      ...point(open, {
        reason: soft.length ? `${[...new Set(soft.map((v) => `"${v.quote}"`))].join(" and ")} can be read more than one way.` : undefined,
        meanings: [...new Set(soft.flatMap((v) => v.meanings))].slice(0, 6),
      }),
    ];
  });
  const hedges = [...new Set(findHedges(text.replace(approxRe, " ")))];
  if (hedges.length) points.push({ slot: "own:constraints", label: "Hedged wording", status: "unclear", quotes: hedges, reason: "These words leave the detail next to them open." });
  return { engine: "rules", projectType, points };
}

export async function analyse(text: string): Promise<Draft> {
  const sample = SAMPLES.find((s) => s.text === text.trim());
  if (sample) return createDraft(sample.text, sample.extraction);
  if (API) {
    try {
      const request = mask(text);
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request }),
        signal: AbortSignal.timeout(25_000),
      });
      if (!res.ok) throw new Error(`Analyse returned ${res.status}`);
      const data: Extraction = await res.json();
      if (!CHECKLISTS[data.projectType] || !Array.isArray(data.points)) throw new Error("Analyse returned an unexpected shape");
      return createDraft(text, { ...data, engine: "model" }, clientOnly(request));
    } catch (e) {
      console.warn("Falling back to rules only mode.", e);
    }
  }
  return createDraft(text, scan(text));
}
