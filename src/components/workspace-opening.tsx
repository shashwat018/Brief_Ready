import Link from "next/link";
import { Logo } from "./marks";

// Shown while the workspace's script is on its way. The server sends it with the page, so a slow
// connection sees this at once instead of a blank page. The lines change with CSS alone, because
// no script has run yet; with reduced motion the first line stays.
export function WorkspaceOpening() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-line px-5 py-3 md:px-8">
        <Link href="/" aria-label="BriefReady home" className="inline-block"><Logo /></Link>
      </header>
      <main className="mx-auto w-full max-w-2xl px-5 py-16 md:px-8">
        <div role="status">
          <h1 className="title text-4xl md:text-5xl">Opening the workspace</h1>
          <p className="opening mt-4 text-lg text-olive">
            <span>Loading the reader. It runs in your browser.</span>
            <span aria-hidden="true">Setting up your workspace</span>
            <span aria-hidden="true">Almost ready</span>
          </p>
        </div>
        <div className="reading mt-6 max-w-xs" aria-hidden="true" />
      </main>
    </div>
  );
}
