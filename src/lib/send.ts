/** Links that open a message, already written, in the freelancer's own apps. They choose the client and press Send there.
 *  A link that is too long would open nothing, so it leaves the text out (`paste`): the text is on the clipboard too. */
export function sendLinks(text: string, subject: string, windows: boolean) {
  // Half an emoji, left by an edit, cannot be put in a link.
  const enc = (s: string) => encodeURIComponent(s.replace(/\p{Surrogate}/gu, ""));
  const body = enc(text), title = enc(subject);
  const link = (app: string, full: string, bare: string, max: number) => ({ app, href: full.length > max ? bare : full, paste: full.length > max });
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&su=${title}`;
  return [
    link("WhatsApp", `https://wa.me/?text=${body}`, "https://web.whatsapp.com/", 8000),
    link("Gmail", `${gmail}&body=${body}`, gmail, 8000),
    // Windows hands at most about 2,000 characters to another program.
    link("Email app", `mailto:?subject=${title}&body=${enc(text.replace(/\r?\n/g, "\r\n"))}`, `mailto:?subject=${title}`, windows ? 2000 : 8000),
  ];
}
