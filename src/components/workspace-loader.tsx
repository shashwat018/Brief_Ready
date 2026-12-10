"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";

// Browser only: the first render reads the saved draft from localStorage.
const Workspace = dynamic(() => import("./workspace").then((m) => m.Workspace), {
  ssr: false,
  loading: () => <p className="p-10 text-olive">Opening the workspace</p>,
});

export function WorkspaceLoader() {
  const sample = useSearchParams().get("sample");
  return <Workspace key={sample} sample={sample} />;
}
