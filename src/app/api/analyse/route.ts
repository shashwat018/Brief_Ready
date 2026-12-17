import { MAX_INPUT } from "@/lib/checklists";
import { readMessage, readsOnServer } from "@/lib/model";
import { mask } from "@/lib/review";
import { serve } from "@/lib/serve";

// The Vercel Hobby plan allows 60 seconds. serve() ends every AI job before that.
export const maxDuration = 60;

/** POST { request } and get what the client said, as a Reading. */
export const POST = (req: Request) =>
  serve(req, "analyse", MAX_INPUT, (body) => {
    const request = (body as { request?: unknown } | null)?.request;
    return typeof request === "string" && request.trim() && request.length <= MAX_INPUT ? request : null;
    // The browser masks first. This repeats it in case something else calls the route.
  }, (request, signal, found) => readMessage(mask(request), signal, found), readsOnServer);
