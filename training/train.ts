// Trains BriefReady's own reader from phrases.txt and writes src/lib/brain-weights.ts. Run: npm run train
// Lessons that people share as a code (My terms, What BriefReady learned) go in lessons.txt, one per line.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { BUCKETS, features, ROWS, softmax, type Features } from "../src/lib/brain.ts";
import { unpackLessons } from "../src/lib/code.ts";
import { TOPIC_IDS, TYPE_IDS } from "../src/lib/topics.ts";
import type { ProjectType } from "../src/lib/types.ts";

const here = (name: string) => new URL(name, import.meta.url);

// The same phrases always give the same model. It is the average of one training run for each seed: a single run
// depends on the order it saw the examples in, and its odds decide where messages are cut. SEEDS=11 trains one run.
const SEEDS = (process.env.SEEDS ?? "11,12,13,14,15").split(",").map(Number);
let seed = SEEDS[0];
const random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)];

const FILL: Record<string, string[]> = {
  biz: "bakery,dental clinic,gym,yoga studio,restaurant,cafe,boutique,school,coaching centre,travel agency,salon,law firm,hotel,furniture shop,grocery store,tiffin service,photography studio,real estate agency,startup,ngo,factory,hospital,pet shop,jewellery store,event company,software company,book shop,car workshop,clothing brand,consultancy,music school,pharmacy,farm,construction company,spa,kirana shop,coffee brand,trust,cleaning service,nursery".split(","),
  city: "Pune,Kochi,Delhi,Mumbai,Jaipur,Chennai,London,Bangalore,Hyderabad,Dubai,Goa,Kolkata,Indore,Toronto,Ahmedabad,Surat,Lucknow,New York".split(","),
  money: "25k,₹30,000,Rs 15000,2 lakh,$500,50k,1.5 lakh,₹8,000,40-50k,10000 rupees,$2,000,80 thousand,five thousand,3000 INR,£400,€900".split(/,(?!\d{3})/),
  date: "5 March,20 January,Diwali,next month,15th of next month,10 Dec,Friday,the end of March,June,1st April,new year,12/05,Christmas,Monday,next week,mid August".split(","),
  n: "2,3,4,5,6,8,10,12,15,20,25,30,40,50,100,200,500,two,three,four,five,ten,twenty".split(","),
  person: "Priya,Rahul,Meera,John,Sarah,Amit,Fatima,David,Anita,Karan,Lakshmi,Maria,Vikram,Neha,Tom".split(","),
  app: "Starbucks,Uber,Swiggy,Apple,Airbnb,Zomato,Nike,Instagram,Amazon,Netflix,Urban Company,Canva,Spotify".split(","),
  // What a business shows on its own site
  item: "menu,price list,rate card,room tariffs,class timetable,batch timings,fee structure,course list,results,toppers list,faculty profiles,doctor profiles,treatment list,service charges,membership plans,packages,tour itineraries,floor plans,project brochures,product catalogue,opening hours,offers,combo deals,bridal packages,event packages,daily specials,school calendar,admission process".split(","),
};
const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k) => pick(FILL[k]));

const BEFORE = ["", "", "", "", "", "and ", "also ", "please note that ", "so ", "plus ", "but ", "aur ", "well ", "basically ", "I think ", "just to add ", "we ", "for this "];
const AFTER = ["", "", "", "", "", " please", " for us", " thanks", " as well", " bhi", " ok", " for now", " in this project", " basically"];
// Polite padding says nothing about the topic. Seeing it everywhere teaches the model to look past it.
const PADDING = ["as we discussed", "in terms of the project", "to be honest", "as you may know", "as I mentioned", "at this stage", "from our side", "on top of that", "if you are available", "for this project", "I wanted to mention that", "we were hoping that", "I would like to say that", "it is important that", "we think that", "you should know that", "first of all", "finally", "additionally", "to give you an idea", "regarding this", "one more thing", "ek baat aur", "waise", "dekho", "I'd appreciate it if", "we are happy to say", "in our case", "right now", "to confirm"];
const padded = (s: string) => (random() < 0.5 ? `${pick(PADDING)} ${s}` : `${s} ${pick(PADDING)}`);
const LABEL: Record<string, string[]> = { budget: ["budget", "compensation", "price"], deadline: ["deadline", "timeline", "delivery", "date"], features: ["features", "functionality", "requirements"], quantity: ["quantity", "length", "word count", "duration"], audience: ["audience", "target audience", "users"], style: ["style", "design", "tone"], pages: ["pages"], platforms: ["platform"], topics: ["topics", "topic"], files: ["deliverables", "file format"], language: ["language"], goals: ["goal", "objective", "purpose"], format: ["format", "size"], payterms: ["payment", "payment terms"], deliverable: ["project", "subject", "requirement"], channels: ["channels", "platforms"], revisions: ["approval", "revisions"], place: ["location"], material: ["materials"], media: ["images"] };
function typo(s: string) {
  const words = s.split(" "), i = Math.floor(random() * words.length), w = words[i];
  if (w.length > 4) { const j = 1 + Math.floor(random() * (w.length - 2)); words[i] = random() < 0.5 ? w.slice(0, j) + w.slice(j + 1) : w.slice(0, j) + w[j + 1] + w[j] + w.slice(j + 2); }
  return words.join(" ");
}
const drop = (s: string) => { const w = s.split(" "); if (w.length > 4) w.splice(Math.floor(random() * w.length), 1); return w.join(" "); };

// Ways to leave something open. The rest of the phrases count as firm.
const OPEN: ((s: string) => string)[] = [
  (s) => `maybe ${s}`, (s) => `${s}?`, (s) => `not sure about ${s}`, (s) => `we are thinking ${s}`, (s) => `${s} if possible`, (s) => `${s} later`,
  (s) => `shayad ${s}`, (s) => `${s} but let me confirm`, (s) => `ideally ${s}`, (s) => `${s} or something like that`, (s) => `can ${s}?`, (s) => `${s} dekhte hai`,
  (s) => `it would be nice if ${s}`, (s) => `probably ${s}`, (s) => `I will tell you ${s}`, (s) => `hopefully ${s}`, (s) => `still deciding ${s}`, (s) => `${s} ho jayega na?`,
  (s) => `we might ${s}`, (s) => `either ${s} or not`, (s) => `perhaps ${s}`, (s) => `open to ${s}`, (s) => `${s} depending on cost`, (s) => `what if ${s}`, (s) => `we would prefer ${s}`,
];

// Topics that also say what kind of project it is
const HINT: Record<string, ProjectType> = {
  pages: "website", contact: "website", domain: "website", store: "mobile", platforms: "mobile", footage: "video", captions: "video", music: "video", script: "video", format: "video",
  assets: "branding", concepts: "branding", topics: "content", research: "content", channels: "marketing", adspend: "marketing", goals: "marketing", accounts: "webapp", data: "webapp", integrations: "webapp",
};

interface Example { x: Features; topic: number; type: number; firm: number }
const PER_PHRASE = 16;

export function examples(source: string, round = 0): Example[] {
  const out: Example[] = [];
  let topic = "", type: ProjectType | undefined;
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("//")) continue;
    if (line.startsWith("#")) {
      const [t, kind] = line.slice(1).trim().split("/");
      if (!TOPIC_IDS.includes(t)) throw new Error(`Unknown topic "${t}"`);
      topic = t;
      type = (kind as ProjectType) ?? HINT[t];
      continue;
    }
    // Each phrase draws its variants from its own stream, so adding a phrase does not change how the others are varied.
    seed = (round + [...line].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261)) & 0x7fffffff;
    for (let i = 0; i < PER_PHRASE; i++) {
      let s = fill(line);
      if (i) s = pick(BEFORE) + s + pick(AFTER);
      if (i % 5 === 3) s = padded(s);
      if (i % 8 === 4 && LABEL[topic]) s = `${pick(LABEL[topic])}: ${s}`;
      if (i % 4 === 1) s = typo(s);
      if (i % 4 === 2) s = drop(s);
      const open = i % 3 === 2 && topic !== "aside" && topic !== "ask";
      if (open) s = pick(OPEN)(s);
      out.push({ x: features(s), topic: TOPIC_IDS.indexOf(topic), type: type ? TYPE_IDS.indexOf(type) : -1, firm: open ? 0 : 1 });
    }
  }
  return out;
}

/** Softmax regression with Adagrad and a little weight decay */
export function train(data: Example[], epochs = 14) {
  const w = new Float32Array(ROWS * BUCKETS), seen = new Float32Array(ROWS * BUCKETS).fill(1e-4);
  const step = (x: Features, row: number, error: number) => {
    for (const [b, v] of x) { const at = row * BUCKETS + b, g = error * v + 2e-5 * w[at]; seen[at] += g * g; w[at] -= (0.35 * g) / Math.sqrt(seen[at]); }
  };
  const dot = (x: Features, row: number) => { let t = 0; for (const [b, v] of x) t += w[row * BUCKETS + b] * v; return t; };
  const fit = (x: Features, from: number, n: number, want: number) => {
    const p = softmax(Array.from({ length: n }, (_, i) => dot(x, from + i)));
    // A little doubt on every label keeps the odds honest.
    p.forEach((v, i) => { const error = v - (i === want ? 0.95 : 0.05 / (n - 1)); if (Math.abs(error) > 0.002) step(x, from + i, error); });
  };
  for (let e = 0; e < epochs; e++) {
    for (let i = data.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [data[i], data[j]] = [data[j], data[i]]; }
    for (const d of data) {
      fit(d.x, 0, TOPIC_IDS.length, d.topic);
      if (d.type >= 0) fit(d.x, TOPIC_IDS.length, TYPE_IDS.length, d.type);
      step(d.x, ROWS - 1, 1 / (1 + Math.exp(-dot(d.x, ROWS - 1))) - d.firm);
    }
  }
  return w;
}

export function quantise(w: Float32Array) {
  const top = w.reduce((m, v) => Math.max(m, Math.abs(v)), 0), scale = top / 127;
  return { scale, values: Int8Array.from(w, (v) => Math.round(v / scale)) };
}

if (process.argv[1]?.endsWith("train.ts")) {
  const source = readFileSync(here("phrases.txt"), "utf8");
  const w = new Float32Array(ROWS * BUCKETS);
  let data: Example[] = [];
  for (const s of SEEDS) {
    data = examples(source, s);
    seed = s;
    train(data).forEach((v, i) => (w[i] += v / SEEDS.length));
  }
  const shared = here("lessons.txt");
  let lessons = 0;
  for (const code of existsSync(shared) ? readFileSync(shared, "utf8").split(/\s+/).filter((l) => l.startsWith("BRL1.")) : []) {
    const l = await unpackLessons(code);
    if (!l) throw new Error(`Not a lesson code: ${code.slice(0, 30)}`);
    lessons += l.count;
    for (const [at, v] of Object.entries(l.change)) w[+at] += v;
  }
  const { scale, values } = quantise(w);
  writeFileSync(here("../src/lib/brain-weights.ts"), `// Made by training/train.ts. Do not edit by hand: change training/phrases.txt and run npm run train.\nexport const SCALE = ${scale};\nexport const VALUES =\n  "${Buffer.from(values.buffer).toString("base64")}";\n`);
  console.log(`${data.length} examples and ${lessons} lessons learned. ${values.filter(Boolean).length} of ${values.length} weights in use.`);
}
