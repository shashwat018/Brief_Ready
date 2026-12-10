import { familiesOf } from "./families.ts";
import { FEATURES, RISKS } from "./know.ts";
import type { ProjectType } from "./types.ts";

/**
 * What to look up before a message is read or a report is written. `lookUp` finds the notes that fit a project,
 * the model writes with those in front of it, and the report names the ones it used. It runs in the browser too,
 * so the notes are there when no model can be reached. Notes are advice, never something the client said.
 */
export interface Note { id: string; title: string; text: string; /** Only for these kinds of project */ types?: ProjectType[]; /** Other words a client may use for it */ words?: string }

const SCREENS: ProjectType[] = ["website", "webapp", "mobile"];

const WRITTEN: Note[] = [
  // ---------- The client's trade ----------
  { id: "food", title: "Food businesses", words: "bakery cake cakes cafe restaurant menu sweets mithai tiffin catering cloud kitchen dhaba food snacks order",
    text: "Menus and prices change often, so agree who updates them. Ask for the notice an order needs, the daily limit, delivery areas, and whether custom items need a photo or a message. Show allergens and whether food is vegetarian. Festival weeks bring most orders, so never launch during one." },
  { id: "health", title: "Clinics and health", words: "clinic doctor dentist dental hospital patient patients physiotherapy medicine lab therapist appointment",
    text: "Patient details are sensitive: collect as little as possible and agree who can see them. Claims of a cure or a guaranteed result can be against the rules, so the doctor approves every health text. Ask for opening times for each doctor and what happens when someone cancels." },
  { id: "school", title: "Schools and coaching", words: "school college coaching classes tuition teacher teachers students parents attendance fees admission academy course",
    text: "Parents, students and staff need different things, so list what each may see. Details and photos of children need consent from a parent. Admissions and exams decide the calendar: ask for those dates first. Fee dues are private to each family." },
  { id: "wellness", title: "Gyms, yoga and salons", words: "gym yoga fitness studio salon spa parlour beauty trainer class classes membership makeup",
    text: "Ask how many people fit in a class, how late someone can cancel, and whether memberships pause. A timetable that staff can change alone saves more calls than any other page. Before and after photos need the person's written consent." },
  { id: "property", title: "Property and interiors", words: "real estate property flats villa plots builder architect interior interiors construction broker rent",
    text: "Listings go out of date fast, so decide who adds and removes them. Adverts for housing projects may have to show a registration number: ask the client to check the rule. Large photos are the main cause of slow pages here." },
  { id: "retail", title: "Shops and online selling", words: "shop store boutique clothes clothing jewellery saree products product catalogue sell selling ecommerce stock sizes handmade",
    text: "The number of products and variants decides the work more than the number of pages. Ask for a product sheet with name, price, size, stock, weight and photo. Agree the return rule, delivery charges, tax on the bill and who packs orders. Real product photos matter more than design." },
  { id: "travel", title: "Hotels and travel", words: "hotel homestay resort travel tour tours trek trekking tourism rooms villa guests guide",
    text: "Rooms sold in two places get booked twice, so ask which booking sites they use today. Seasons change prices: ask for the full rate table. Foreign guests need another language, currency and way to pay. Cancellation terms belong next to the price." },
  { id: "events", title: "Weddings and events", words: "wedding weddings bride groom event events party anniversary birthday sangeet decorator planner photographer ceremony",
    text: "The event date cannot move, so plan backwards from it and keep a spare week. Several relatives may want changes: name one person who decides. Get names, spellings, dates and places in writing, because a mistake in an invitation cannot be taken back." },
  { id: "professional", title: "Lawyers, accountants and consultants", words: "lawyer advocate legal accountant ca tax consultant consultancy firm audit insurance finance",
    text: "Some professions limit advertising, so the client checks each claim with their own professional body. Trust comes from clear services, qualifications and an easy first contact. Never collect case papers through a plain contact form." },
  { id: "ngo", title: "NGOs and trusts", words: "ngo trust charity donate donation donations volunteers foundation nonprofit temple community",
    text: "Donors look for proof: registration details, where the money goes and real photos with consent. Ask which receipt a donor must get and whether donations from abroad are allowed. Decisions often wait for a committee, so ask when it meets." },
  { id: "factory", title: "Makers and business suppliers", words: "manufacturer manufacturing factory industrial machines exporter export supplier wholesale distributor b2b dealers",
    text: "Buyers want specifications, certificates, minimum quantity and a fast way to ask for a price, not a basket. Ask for data sheets and who answers enquiries. Export customers need units, time zones and shipping terms made clear." },
  { id: "startup", title: "New businesses and app ideas", words: "startup idea founder investors mvp launch new business app like platform marketplace",
    text: "Find the one thing that must be proven first and build only that. A marketplace needs both sides, so ask who brings the first sellers. Ask who will run it every day. A signed paper on who owns the code and the idea avoids the most expensive fight." },
  { id: "personal", title: "Personal sites and portfolios", words: "portfolio personal resume cv artist photographer model freelancer my work showcase musician",
    text: "Fewer, better pieces win: ask for the best eight to twelve. Each one needs a line on what the person did. Ask what a visitor should do next, such as write, book or download a CV. Check who holds the rights to client work that is shown." },

  // ---------- Website ----------
  { id: "web-content", title: "Content comes before design", types: ["website"], words: "text photos copy content pages write logo material",
    text: "Most late websites are late because of missing text and photos. Agree a date for receiving everything, start the clock on that day, and say what happens if it is late. Sample text hides problems, so design with real words." },
  { id: "web-redesign", title: "Replacing a website", types: ["website"], words: "redesign revamp existing current old site replace wordpress wix move migrate",
    text: "Get the logins for the domain, hosting and old site before giving a date. List the pages that bring visitors today and forward their old addresses, or the site can lose its place on Google. Keep a full copy of the old site. Email on the same domain can stop working if the domain settings are changed without care." },
  { id: "web-domain", title: "Who owns the domain", types: ["website", "webapp"], words: "domain hosting godaddy server email name renew",
    text: "The domain and hosting should be in the client's name and paid with their card, with you as a helper. Write down the renewal dates. A domain in the freelancer's name is the most common cause of a dispute years later." },
  { id: "web-google", title: "Being found on Google", types: ["website", "content", "marketing"], words: "seo google search ranking rank keywords first page map maps listing",
    text: "Nobody can promise a place on Google. What can be promised is clear titles, fast pages, a sitemap and text that answers real questions. For a local business, a complete Google business profile with reviews often brings more calls than the website. Results take months, so agree how progress is shown." },
  { id: "web-forms", title: "Forms that really arrive", types: ["website"], words: "contact form enquiry enquiries email whatsapp leads spam",
    text: "Ask who reads enquiries and how fast they answer. Each field that is not needed loses people. Send the message to two places, protect it from spam, and test it from a different email provider. Say in one line what the details are used for." },
  { id: "web-edit", title: "Who changes the site later", types: ["website"], words: "update updates edit change cms dashboard wordpress maintain maintenance blog",
    text: "An editor is worth building only for parts that change every month. Agree exactly which parts the client can edit, record a short video that shows how, and give a price for small changes so that they do not arrive for free." },
  { id: "web-phone", title: "Most visitors use a phone", types: ["website", "webapp"], words: "mobile phone responsive fast speed slow loading tablet",
    text: "Design the phone screen first and test on a cheap Android phone with mobile data. Agree which phones and browsers are tested. Text has to be readable without zooming, and the call or WhatsApp button reachable with a thumb." },

  // ---------- Web app ----------
  { id: "app-first", title: "A small first version", types: ["webapp", "mobile"], words: "features version mvp phase everything modules system full complete",
    text: "Long wish lists are the main cause of failed software. Ask which single task hurts most today and build that from start to finish. Put the rest in a numbered list for later, with no price yet. Show something that works every week." },
  { id: "app-sheet", title: "Replacing a spreadsheet", types: ["webapp"], words: "excel spreadsheet google sheets paper register manual sheet records tally",
    text: "Ask for the real sheet, with private details removed. Its odd columns and colours are rules nobody has written down. Import a copy early to find duplicates and missing values. Keep an export to Excel: people trust the new system when they can still get their data out." },
  { id: "app-roles", title: "Who may see and change what", types: ["webapp", "mobile"], words: "roles admin staff manager login permissions users access accounts approve",
    text: "Make one table: roles across the top, actions down the side, yes or no in each box. Ask who may delete, who may see money, and what happens to the account of someone who leaves. Keep a record of who changed important things. Every extra role adds screens and tests." },
  { id: "app-data", title: "Private data and backups", types: ["webapp", "mobile"], words: "data privacy private security secure backup records patients bank students aadhaar confidential",
    text: "Store only what is needed and agree how long it is kept. Privacy law can apply to names and phone numbers too, so the client should take advice on their duties. Agree where the data is stored, who gets a copy, and test that a backup can really be restored. Never build or test with real personal data." },
  { id: "app-cost", title: "Costs that never stop", types: ["webapp", "mobile"], words: "hosting server monthly cost sms whatsapp maps maintenance running fees support",
    text: "Servers, messages, maps, email and stores all have running costs, and they grow with use. List each one, open the accounts in the client's name, and show them before the price is agreed. Security updates are work too, so offer a monthly plan." },
  { id: "app-connect", title: "Connecting to other software", types: ["webapp", "mobile", "website"], words: "integration integrate connect api tally zoho sync crm erp google calendar software",
    text: "Before giving a price, check that the other tool allows a connection on the client's plan, and make one real test call. Decide which side is right when the two disagree. Plan what happens when the other tool is down. Price it separately, because other companies change their rules." },

  // ---------- Mobile app ----------
  { id: "mob-store", title: "Getting into the app stores", types: ["mobile"], words: "play store app store publish apple google account approval review rejected",
    text: "Open the developer accounts in the client's name in the first week, because identity checks can take long. Stores ask for a privacy policy, a list of the data collected, pictures and a test login. Apps with accounts usually need a way to delete the account. Leave time for one rejection." },
  { id: "mob-both", title: "Android, iPhone or both", types: ["mobile"], words: "android iphone ios both platforms flutter react native phones",
    text: "One shared code base usually covers both, but design, testing and publishing still happen twice. Ask which phones the customers really have: for many businesses in India, Android first is enough to learn from. Agree the oldest version that is supported." },
  { id: "mob-offline", title: "Working without internet", types: ["mobile"], words: "offline internet network signal sync village remote field drivers",
    text: "“Offline” can mean reading old data, or adding new data that is sent later. The second costs far more, because two people can change the same thing. Agree which screens work offline, how long data waits on the phone, and who wins when there is a conflict." },
  { id: "mob-need", title: "Does it have to be an app", types: ["mobile"], words: "app customers download install simple idea website booking",
    text: "People rarely install an app they use once a month. A website that works well on a phone may do the same job and needs no store. An app is worth it for daily use, notifications, camera, location or offline work. Saying this early earns trust, even if the job gets smaller." },
  { id: "mob-admin", title: "The other half of the app", types: ["mobile"], words: "admin panel manage orders dashboard backend content users operations",
    text: "Someone has to see orders, change prices, answer complaints and block a user. That needs an admin side, which clients rarely mention and which can be a third of the work. Ask who does it, on which device, and what they must be able to do on the first day." },

  // ---------- Branding ----------
  { id: "brand-brief", title: "Taste is not a brief", types: ["branding"], words: "logo modern premium unique style like classy elegant simple design",
    text: "Ask what customers should feel and remember, who the brand is compared with, and three logos they dislike. Two or three strong concepts are easier to choose from than ten. Show each on a sign, a phone and a package, because nobody judges a logo well on a white page." },
  { id: "brand-rights", title: "Names, fonts and rights", types: ["branding"], words: "name trademark copyright font fonts rights register original source files ownership",
    text: "A trademark check is work for a specialist and should come before anything is printed. Fonts and stock pictures need a licence that covers the client's use. Say in writing that rights to the chosen design pass over after full payment and that unused concepts stay yours." },
  { id: "brand-files", title: "Files that work everywhere", types: ["branding"], words: "files svg pdf png source cdr ai format print vector handover",
    text: "Hand over a vector file, a PDF for print, PNGs without a background, and versions in one colour and in white. Add a page with colour codes, fonts and the smallest size. Agree in the quote whether the editable source files are included." },
  { id: "brand-pack", title: "Packaging and labels", types: ["branding"], words: "packaging label labels box pouch bottle jar carton print printer sticker",
    text: "Get the exact template from the printer before designing. Some texts are required by law, such as weight, price, dates or a food licence number, and the client has to supply and approve them. Ask for a printed sample, because colours on a screen look different. Each size and flavour is an item of its own." },
  { id: "brand-change", title: "Changing a known logo", types: ["branding"], words: "rebrand redesign old logo refresh existing current change modernise",
    text: "List every place the old logo is used, such as signs, uniforms, bills, vehicles and online profiles. Ask what customers recognise today and keep that. A step by step change costs less than one big day. Old stock may have to be used up first." },

  // ---------- Video ----------
  { id: "vid-footage", title: "See the footage before the price", types: ["video"], words: "footage raw clips edit editing hours recorded phone camera drive files shoot",
    text: "Hours of raw footage take hours just to watch. Ask for the total length, the number of cameras and a sample clip with sound. Bad sound is harder to save than a bad picture. Agree how files are sent, who keeps a copy, and for how long you store them." },
  { id: "vid-hook", title: "Short videos for social media", types: ["video", "marketing"], words: "reel reels shorts instagram youtube tiktok vertical viral trend short",
    text: "The first two seconds decide whether people stay. Most watch without sound, so captions matter. Keep words away from the edges, where the app puts its buttons. Trending music may not be allowed for business accounts. Making several from one shoot is cheaper than making each alone." },
  { id: "vid-music", title: "Music, voices and rights", types: ["video"], words: "music song voice voiceover copyright licence bollywood background sound",
    text: "A film song in a business video can be muted, blocked or claimed. Use licensed music and keep the proof. Ask where the video will run and for how long, because paid adverts need a wider licence. A voice artist is paid for the use as well as for the recording." },
  { id: "vid-changes", title: "Changes to a video", types: ["video"], words: "changes revision revisions feedback cut edit approve versions",
    text: "Get the script approved before filming and the rough cut before effects. After that, each change means rendering again. Ask for all comments in one list with times, such as 0:42. New footage or a new story is a new job, not a round of changes." },
  { id: "vid-people", title: "Filming people and places", types: ["video"], words: "shoot filming interview customers staff location drone permission event wedding testimonial",
    text: "Everyone who can be recognised should agree in writing, and a parent signs for a child. Many places and most drones need permission. Make a list of shots, a plan for rain, and bring a second way to record sound. Travel and waiting time belong in the quote." },

  // ---------- Content ----------
  { id: "con-voice", title: "Finding the voice", types: ["content"], words: "tone voice style brand formal friendly write writer writing sample",
    text: "Write one piece first and settle the tone on it before writing the rest. Ask for a text they like and one they dislike, and for words they never use. One editor on the client's side keeps the voice steady. Three people editing one text make it worse each time." },
  { id: "con-facts", title: "Facts, sources and experts", types: ["content"], words: "research facts sources expert technical medical finance interview accurate statistics",
    text: "Ask for one person who knows the subject and half an hour of their time. Keep a link for each figure. Health, money and legal topics need a check by someone qualified, with their name on it. Agree who is responsible for a claim after it is published." },
  { id: "con-ai", title: "AI and original work", types: ["content", "branding", "marketing"], words: "ai chatgpt original plagiarism unique human written copied",
    text: "Ask about the client's rule on AI tools before starting, and say honestly how you work. Tests that claim to detect AI text make mistakes, so do not accept payment terms that depend on one. Promise original work, checked facts and a named human editor." },
  { id: "con-plan", title: "Regular articles", types: ["content", "marketing"], words: "monthly weekly blog articles posts calendar regular ongoing schedule",
    text: "Agree a calendar with topic, reader, length and dates for draft, comments and publishing. Say what happens when feedback is late, or the month ends with half the pieces. Updating an old article that already gets visitors often does more than a new one." },
  { id: "con-product", title: "Product descriptions", types: ["content"], words: "product products descriptions amazon flipkart catalogue listing ecommerce titles",
    text: "Get one sheet with every fact: size, material, care, use. Write five, get them approved, then do the rest. Marketplaces have limits on length and words. Price per product only after seeing how different they really are." },

  // ---------- Marketing ----------
  { id: "mkt-measure", title: "Measure before spending", types: ["marketing"], words: "leads sales results roi track measure goal enquiries conversion calls",
    text: "Write down today's numbers first, or nobody can tell what changed. Agree one main number, where it is counted, and what counts as a real lead. A slow website or an unanswered phone wastes the best campaign, so test the whole path as a customer." },
  { id: "mkt-ads", title: "Paid ads", types: ["marketing"], words: "ads ad facebook instagram google meta budget spend campaign boost advertising",
    text: "Keep the ad money apart from your fee and have it paid from the client's own card. Start with a small test of two or three versions and give it time before judging. Housing, jobs, credit, health and politics have special rules. Accounts stay in the client's name, so that the history stays with them." },
  { id: "mkt-social", title: "Running social media pages", types: ["marketing"], words: "instagram facebook linkedin posts page followers content stories reels manage handle",
    text: "Agree the number of posts, who supplies photos, who approves and by when. Say whether answering comments and messages is included, and at what hours. Bought followers harm the page. A few good posts a week that can be kept up beat a daily rush that stops." },
  { id: "mkt-access", title: "Access without passwords", types: ["marketing", "website"], words: "access password login admin account page manager share",
    text: "Use the role settings of each platform instead of sharing passwords, so that access can be taken back. Check on the first day that the client really is the owner: pages are often in the name of a former employee or agency, and getting them back takes weeks." },
  { id: "mkt-local", title: "Marketing in one town", types: ["marketing"], words: "local nearby city area neighbourhood shop footfall walk in visit opening",
    text: "For a local shop, start with the Google profile, reviews, WhatsApp and the people who already buy. Keep ads to the distance customers really travel. Offline still works: a code on the bill or the window shows which one brought people." },

  // ---------- Other work ----------
  { id: "oth-translate", title: "Translation", types: ["other", "content"], words: "translate translation translator hindi english language documents certified words pages",
    text: "Count the words in the source, not the pages. Ask who reads it, which spelling or region, and whether a certificate is needed, because only some people may give one. Fixed terms go in a list before the start. Scanned papers need typing first." },
  { id: "oth-slides", title: "Presentations", types: ["other"], words: "presentation slides ppt powerpoint pitch deck investor keynote",
    text: "Ask who presents, for how long, and whether it is shown or sent: a sent deck needs more words. Agree the number of slides and whether the text is final. Deliver an editable file, with fonts that exist on the client's computer." },
  { id: "oth-data", title: "Typing and data work", types: ["other"], words: "data entry typing excel pdf convert spreadsheet transcribe transcription audio records",
    text: "Do a paid sample of fifty rows or five minutes of audio to learn the real speed. Agree the format, what to do with unreadable parts, and how many mistakes are acceptable. Private lists need a written promise and a date for deleting them." },
  { id: "oth-draw", title: "Illustration and 3D", types: ["other", "branding"], words: "illustration illustrate drawing 3d model render character poster book cover sketch cad",
    text: "Approve a rough sketch, then the lines, then the colours, because going back a step means starting again. Ask for the size, the use and how many views. A drawing for a book cover and the same one for products are two different rights with two prices." },

  // ---------- Working together ----------
  { id: "pay", title: "Getting paid safely", words: "payment advance upfront pay invoice milestone installment deposit later completion gst",
    text: "Take a part before starting and tie the rest to stages the client can see, not to “completion”. Hand over final files and logins after the last payment. Say what happens when the client goes quiet for a month. Put tax and payment fees in the quote." },
  { id: "range", title: "Fitting the work to the budget", words: "budget tight low cheap affordable limited estimate price cost range negotiate around",
    text: "Offer less work, not the same work for less money. A first version with a clear edge lets the client begin and keeps the rest for later. If no budget is given, ask what result would make it worth the money, then offer two sizes to choose from." },
  { id: "rush", title: "Short deadlines", words: "urgent asap deadline soon quickly tomorrow week fast diwali launch jaldi date",
    text: "Ask what happens on that date. Often only a part has to be ready. Fix the order in which things can be dropped, limit changes to one round, and agree answers within a day. The finish date moves with the day the last material arrives." },
  { id: "changes", title: "Extra wishes after the start", words: "changes revisions unlimited extra add also small scope more rounds modify",
    text: "Say how many rounds are included and that a round is one complete list. Answer a new wish with “yes, and it adds this much time and money”, in writing, before doing it. A list of what is not included prevents most arguments." },
  { id: "decide", title: "Many people decide", words: "partner husband wife boss committee board approve approval family director team founder",
    text: "Ask who can say the final yes and get that person into the first call. One contact collects all comments and settles contradictions before they reach you. Show early sketches to the decider, because a late no costs the most." },
  { id: "abroad", title: "Clients in other countries", words: "usa uk dubai canada australia dollars usd pounds euro time zone abroad foreign international",
    text: "Agree the currency, who pays the transfer fees, and two hours a day when both are awake. Ask an accountant about tax on income from abroad. Write dates with the name of the month, because 5/3 means two different days." },
  { id: "rescue", title: "Taking over someone's work", words: "previous developer designer agency left disappeared unfinished incomplete fix bad experience old",
    text: "Offer a small paid check first: what exists, what works, who owns it. Do not promise to finish by the old date or price. Get the files and logins before the old supplier is told. Ask what went wrong, because part of it may happen to you." },
];

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** The same knowledge the built-in plans use, as notes */
export const LIBRARY: Note[] = [
  ...WRITTEN,
  ...FEATURES.map((f): Note => {
    const [name, rest] = f.build.split(/: |, (?=with)/);
    return { id: `do-${name.toLowerCase().replace(/\W+/g, "-")}`, title: name, types: /^Print/.test(name) ? undefined : /^Languages/.test(name) ? undefined : SCREENS,
      text: [rest && `Covers ${rest}.`, f.needs && `Needed: ${lower(f.needs)}.`, f.out && `Usually not included: ${lower(f.out)}.`, f.ask && `${f.ask.why} Ask: ${f.ask.question.text}`, `Finished when: ${lower(f.check)}.`].filter(Boolean).join(" ") };
  }),
  ...RISKS.map((r): Note => ({ id: `risk-${r.title.toLowerCase().replace(/\W+/g, "-")}`, title: r.title, text: `${r.why} ${r.action}` })),
];

const COMMON = new Set("a an the and or but if so to of in on at by for from with as is are was be been it its this that these those i we you they he she my our your their me us them can could will would should may have has had do does did not no need want like also just very more some any all one get make please hi hello hey thanks hai hain ka ke ki ko se mein aur ek bhi toh kar karna chahiye what which who how when where there here about into than then out up".split(" "));
const stem = (w: string) => (w.length > 4 ? w.replace(/(?:ies)$/, "y").replace(/(?:ing|ed|es|s)$/, "") : w);
const tokens = (s: string) => (s.toLowerCase().match(/[\p{L}\p{M}\d]+/gu) ?? []).filter((w) => w.length > 1 && !COMMON.has(w));

/** The words that carry meaning, without their endings */
export const terms = (s: string) => tokens(s).map(stem);

/** Words count fully. Their families ("banwana" and "build") only help a little. */
const count = (s: string, into = new Map<string, number>(), weight = 1) => {
  for (const w of tokens(s)) {
    into.set(stem(w), (into.get(stem(w)) ?? 0) + weight);
    for (const f of familiesOf(w)) into.set(`#${f}`, (into.get(`#${f}`) ?? 0) + weight * 0.2);
  }
  return into;
};

const INDEX = LIBRARY.map((note) => {
  const terms = count(note.words ?? "", count(note.title, count(note.text), 2), 2);
  return { note, terms, size: [...terms.values()].reduce((a, b) => a + b, 0) };
});
const MEAN = INDEX.reduce((a, d) => a + d.size, 0) / INDEX.length;
const SEEN = new Map<string, number>();
for (const { terms } of INDEX) for (const t of terms.keys()) SEEN.set(t, (SEEN.get(t) ?? 0) + 1);

/**
 * The notes that fit best, best first (BM25). Notes for another kind of project are never returned.
 * ponytail: words, not meaning. 100 notes are scanned in about a millisecond. Use embeddings when there are thousands.
 */
export function lookUp(query: string, type?: ProjectType, most = 8): Note[] {
  const asked = count(query);
  const scored = INDEX.filter(({ note }) => !type || !note.types || note.types.includes(type)).map(({ note, terms, size }) => {
    let score = 0;
    for (const [t, n] of asked) {
      const f = terms.get(t);
      if (!f) continue;
      const rare = Math.log(1 + (INDEX.length - SEEN.get(t)! + 0.5) / (SEEN.get(t)! + 0.5));
      score += rare * ((f * 2.2) / (f + 1.2 * (0.4 + 0.6 * (size / MEAN)))) * Math.min(n, 2) * (t.startsWith("#") ? 0.3 : 1);
    }
    return { note, score: score * (note.types && type ? 1.25 : 1) };
  }).filter((s) => s.score > 1).sort((a, b) => b.score - a.score);
  // Far behind the best one means it only shares a word by chance.
  return scored.filter((s) => s.score >= scored[0].score * 0.12).slice(0, most).map((s) => s.note);
}
