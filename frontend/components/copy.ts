/** In-app browsers such as WhatsApp's often refuse the clipboard API but still allow this. */
function copyBySelection(text: string) {
  const back = document.activeElement as HTMLElement | null;
  const area = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
  area.style.cssText = "position:fixed;top:0;opacity:0";
  document.body.append(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  back?.focus();
  return ok;
}

export async function copy(text: string, done: string, notify: (m: string) => void) {
  const ok = await navigator.clipboard?.writeText(text).then(() => true, () => false) || copyBySelection(text);
  notify(ok ? done : "The browser blocked copying. Allow clipboard access for this site and try again.");
  return ok;
}
