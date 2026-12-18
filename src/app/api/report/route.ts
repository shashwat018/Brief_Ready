import { MAX_INPUT } from "@/lib/checklists";
import { writeReport } from "@/lib/model";
import { ReportInput } from "@/lib/report";
import { mask } from "@/lib/review";
import { serve } from "@/lib/serve";

// The Vercel Hobby plan allows 60 seconds. serve() ends every AI job before that.
export const maxDuration = 60;

/** POST a ReportInput and get the report. The browser checks it with checkReport before showing it. */
export const POST = (req: Request) =>
  serve(req, "report", MAX_INPUT * 4, (body) => {
    const read = ReportInput.safeParse(body);
    // The browser masks first. This repeats it in case something else calls the route.
    return read.success ? (JSON.parse(JSON.stringify(read.data), (_, v) => (typeof v === "string" ? mask(v) : v)) as ReportInput) : null;
  }, writeReport);
