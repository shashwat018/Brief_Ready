"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { WorkspaceOpening } from "./workspace-opening";

// Browser only: the first render reads the saved draft from localStorage.
const Workspace = dynamic(() => import("./workspace").then((m) => m.Workspace), {
  ssr: false,
  // The same screen the server sent, so nothing jumps while the script finishes loading.
  loading: () => <WorkspaceOpening />,
});

export function WorkspaceLoader() {
  const sample = useSearchParams().get("sample");
  return <Workspace key={sample} sample={sample} />;
}
