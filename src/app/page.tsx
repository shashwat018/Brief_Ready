import { Example, Phrases, toCheck } from "@/components/landing";
import { Logo } from "@/components/marks";
import { WipeLink } from "@/components/page-wipe";
import { Privacy } from "@/components/privacy";
import { Workflow } from "@/components/workflow";

const NAV = [["#steps", "How it works"], ["#example", "Example"], ["#privacy", "Privacy"]];

export default function Home() {
  return (
    <>
      <header className="veil fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-4 bg-linear-to-b from-beige/45 to-transparent px-5 py-4 md:px-10 md:py-6 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <a href="#top" aria-label="BriefReady, back to top" className="justify-self-start"><Logo /></a>
        <nav aria-label="Sections" className="hidden rounded-[0.65rem] border border-line bg-linen/55 backdrop-blur-md lg:block">
          <ul className="flex px-3">
            {NAV.map(([href, name]) => <li key={href}><a href={href} className="block px-4 py-2.5 transition-colors hover:text-sea">{name}</a></li>)}
          </ul>
        </nav>
        <WipeLink href="/workspace" className="btn btn-sage justify-self-end max-sm:px-4">Paste a client message</WipeLink>
      </header>

      <main id="top">
        <section className="lit flood flex min-h-svh flex-col">
          <div className="flex flex-1 flex-col items-center justify-center px-5 pb-10 pt-28 text-center">
            <h1 className="title text-[clamp(2.5rem,6.9vw,6rem)]">
              <span className="rise"><span>They said <span className="said whitespace-nowrap">“make it modern.”</span></span></span>
              <span className="rise"><span>Find out what they meant.</span></span>
            </h1>
            <p className="appear mt-7 max-w-xl text-lg text-forest/85 md:text-xl">
              Paste the message your client sent. You get back what they actually said, what they left out, and the questions to ask them before you give a price.
            </p>
            <p className="appear mt-4 max-w-xl text-base text-olive md:text-lg">
              A chatbot fills a client’s gaps with guesses. BriefReady shows you the gaps, backs every confirmed point with the client’s own words, and gets their answers back.
            </p>
            <WipeLink href="/workspace" className="btn btn-sage appear mt-9">Paste a client message</WipeLink>
          </div>
          <Phrases />
        </section>

        <section id="steps" className="mx-auto max-w-6xl overflow-x-clip px-5 py-24 md:px-10 md:py-28"><Workflow /></section>

        <section id="example" className="mx-auto max-w-[88rem] px-5 py-24 md:px-10 md:py-28">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
            <div className="max-w-2xl">
              <h2 className="title text-[2.6rem] md:text-6xl">One short message. {toCheck} things to check before you start.</h2>
              <p className="mt-5 text-lg text-olive">Tap or hover over any underlined words to see what they decided. Nothing on this page assumes five pages, WordPress or a price, because this client never said any of it.</p>
            </div>
            <WipeLink href="/workspace?sample=bakery" className="btn btn-beige">Try this example</WipeLink>
          </div>
          <Example />
        </section>

        <Privacy />
      </main>

      <footer className="relative overflow-hidden bg-[radial-gradient(120%_130%_at_0%_100%,#315f89_0%,#254c70_28%,#1f4262_54%,#1b2f45_84%)] px-5 text-beige [--logo-tick:var(--color-sage)] pb-8 pt-28 md:px-10">
        <p className="max-w-md text-2xl font-semibold tracking-tight">The reply you want before you start work:</p>
        <p className="said mt-6 text-balance text-[clamp(3.2rem,10.6vw,14rem)] leading-[0.95] tracking-[-0.04em]">“Yes, that’s exactly it.”</p>
        <WipeLink href="/workspace" className="btn btn-beige mx-auto mt-12 flex w-fit">Paste a client message</WipeLink>
        <div className="mt-24 flex flex-wrap justify-between gap-4 text-beige">
          <Logo />
          <p>Made by Team Codegasm</p>
        </div>
      </footer>
    </>
  );
}
