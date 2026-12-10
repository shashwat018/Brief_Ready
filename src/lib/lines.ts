/** Reads a stream with one JSON object per line. */
export async function eachLine(body: ReadableStream<Uint8Array>, onLine: (line: any) => void) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const reader = body.getReader(), decoder = new TextDecoder();
  for (let rest = ""; ;) {
    const { value, done } = await reader.read();
    const lines = (rest + decoder.decode(value, { stream: !done })).split("\n");
    rest = done ? "" : lines.pop()!;
    for (const line of lines) if (line.trim()) onLine(JSON.parse(line));
    if (done) return;
  }
}
