import type { Metadata } from "next";
import { AnswerPage } from "@/components/answer-page";

// The questions are in the link after the #, which never reaches a server, so search engines have nothing to keep.
export const metadata: Metadata = { title: "Your answers", robots: { index: false } };

export default function Page() {
  return <AnswerPage />;
}
