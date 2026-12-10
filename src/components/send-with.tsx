"use client";

import { sendLinks } from "@/lib/send";
import { copy } from "./copy";
import type { Notify } from "./workspace";

interface Props { text: string; subject: string; notify: Notify; /** Remembers what the client was sent */ onSent?: () => void; className?: string }

/** Opens the text in the freelancer's own app. BriefReady itself sends nothing. */
export function SendWith({ text, subject, notify, onSent, className = "" }: Props) {
  const open = async (app: string, paste: boolean) => {
    const copied = await copy(text, "", () => {});
    onSent?.();
    notify(!paste ? `Opening ${app}. Choose the client there, read the text once more and press Send.`
      : copied ? `The text is too long to hand over to ${app}. It is copied, so paste it there.` : `The text is too long to hand over to ${app}. Copy it here and paste it there.`);
  };
  const share = () => navigator.share({ title: subject, text }).then(onSent, () => {});
  return (
    <div data-screen className={`flex flex-wrap items-center gap-3 ${className}`}>
      <span className="text-olive">Send it with</span>
      {sendLinks(text, subject, /Windows/.test(navigator.userAgent)).map(({ app, href, paste }) => (
        <a key={app} href={href} {...(!href.startsWith("mailto:") && { target: "_blank", rel: "noreferrer" })} className="btn btn-beige" onClick={() => open(app, paste)}>{app}</a>
      ))}
      {"share" in navigator && <button type="button" className="btn btn-beige" onClick={share}>Other apps</button>}
    </div>
  );
}
