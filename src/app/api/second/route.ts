import { MAX_INPUT } from "@/lib/checklists";
import { readSecond, secondReady } from "@/lib/model";
import { mask } from "@/lib/review";
import { serve } from "@/lib/serve";

export const maxDuration = 60;

/** POST { request } and get a second reading of what the client said. See merge in second.ts. */
export const POST = (req: Request) =>
  serve(req, "second", MAX_INPUT, (body) => {
    const request = (body as { request?: unknown } | null)?.request;
    return typeof request === "string" && request.trim() && request.length <= MAX_INPUT ? request : null;
    // The browser masks first. This repeats it in case something else calls the route.
  }, (request, signal) => readSecond(mask(request), signal), secondReady);
