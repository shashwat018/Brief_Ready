import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkspaceLoader } from "@/components/workspace-loader";
import { WorkspaceOpening } from "@/components/workspace-opening";

export const metadata: Metadata = { title: "Workspace" };

export default function Page() {
  // The fallback is what the server sends: without it a slow connection saw a blank page until the script came.
  return <Suspense fallback={<WorkspaceOpening />}><WorkspaceLoader /></Suspense>;
}
