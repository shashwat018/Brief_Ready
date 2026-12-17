import { clientOnly } from "./lexicon.ts";
import { mask, tidy } from "./review.ts";
import { tradeGaps } from "./trades.ts";
import type { Extraction, Guide, Point, ProjectType } from "./types.ts";

/**
 * What an experienced freelancer knows about common jobs. BriefReady's own reader finds what the client said,
 * and this adds the questions, plan and risks that go with it. It is advice, never something the client said.
 */

type Gap = NonNullable<Extraction["gaps"]>[number];
type Facts = Pick<Point, "slot" | "label" | "quotes" | "status" | "value" | "plain"> & Partial<Pick<Point, "source">>;

interface Feature {
  /** Finds it in the client's words */
  cue: RegExp;
  build: string;
  /** The same for the client, in English and Hinglish */
  say: { en: string; hi: string };
  needs?: string;
  out?: string;
  check: string;
  ask?: Gap & { /** The client already settled it */ unless?: RegExp };
}

const gap = (label: string, affects: Gap["affects"], why: string, text: string, options?: string[], unless?: RegExp, section: Gap["section"] = "features"): Feature["ask"] =>
  ({ section, label, affects, why, question: { text, options }, unless });

export const FEATURES: Feature[] = [
  { cue: /\b(?:appointments?|book(?:ing|ings)? (?:online|form|system|an?\b|a table|option|for)|online booking|can book|bookings?|reserv\w+|schedul\w+ appointments?|slots?)\b/i, build: "Booking: free times, the form and a message to both sides",
    say: { en: "For bookings, people see the free times, pick one and you both get a message.", hi: "Booking mein log free time dekhkar choose karenge, aur dono ko message milega." }, needs: "Opening hours, free times and how long each booking takes", out: "Moving bookings over from the old diary", check: "A test booking arrives, and the same time cannot be booked twice",
    ask: gap("How bookings are confirmed", "price", "Instant booking needs a live calendar. Approval by hand is much less work.", "Should a booking be confirmed at once, or after you approve it?", ["At once", "After we approve it"], /\bapprov\w+ (?:each|every|the) (?:booking|appointment)/i) },
  { cue: /\b(?:online orders?|order online|place (?:an )?orders?|pre-?orders?|order kar\w*|can order|able to order|order (?:\w+ ){1,3}online|cart|checkout|online (?:shop|store)|e-?commerce|sell online)\b/i, build: "Ordering: the product list, the basket and an order message to the client",
    say: { en: "For orders, people choose from your product list, fill a basket and you get the complete order.", hi: "Orders ke liye log product list se choose karke basket bharenge, aur pura order aapko milega." }, needs: "Product list with prices, sizes and photos", out: "Adding products after launch", check: "A test order arrives complete, with the right total",
    ask: gap("Delivery and pickup", "price", "Areas, charges and time slots change what has to be built.", "How do orders reach the customer, and are there delivery charges?", ["Pickup only", "Our own delivery", "A courier"], /\b(?:pick ?up|courier|shiprocket|delivery (?:charge|area|slot))/i) },
  { cue: /\b(?:online payments?|pay(?:ments?)? online|payment gateway|razorpay|stripe|upi|paytm|paypal|donat\w+|card payments?|take payments?|pay (?:by|through|with))\b/i, build: "Payments: set-up, a receipt and what happens when a payment fails",
    say: { en: "For payments, I connect the payment company, and each customer gets a receipt and a clear message if a payment fails.", hi: "Payments ke liye hum payment company connect karenge. Customer ko receipt milegi, aur payment fail ho toh saaf message aayega." }, needs: "A payment account in the client's name, with its business checks finished", out: "Payment company fees and disputes", check: "A small real payment goes through, arrives and can be refunded",
    ask: gap("Payment account and refunds", "start", "Approval by a payment company takes days and needs the client's own papers.", "Do you already have an account with a payment company, and who handles refunds?") },
  { cue: /\b(?:reminders?|notifications?|notify|alerts?|sms|whatsapp (?:message|reminder|notification|update)s?)\b/i, build: "Messages: what is sent, when, and a log of what was sent",
    say: { en: "For automatic messages, we agree what is sent and when, and you can see what went out.", hi: "Automatic messages mein hum decide karenge ki kya aur kab jaayega, aur aap dekh sakenge ki kya bheja gaya." }, needs: "The wording of each message", out: "The cost per message", check: "Each message arrives on a real phone at the right time",
    ask: gap("Who pays for messages", "price", "Automatic WhatsApp and SMS messages are charged for each message.", "Automatic messages have a small cost each. Is that fine, and roughly how many go out a month?") },
  { cue: /\b(?:bilingual|multi-?lingual|(?:two|2|both|three|3) languages|dono language|(?:english|hindi)\s*(?:,|and|&|aur|\+)\s*(?:hindi|english|tamil|malayalam|marathi|kannada|telugu|bengali|gujarati|punjabi|urdu|arabic|french|german|spanish))\b/i, build: "Languages: a way to switch, and a layout that fits both scripts",
    say: { en: "People can switch the language, and the layout fits each script.", hi: "Log language change kar sakenge, aur layout har script mein sahi dikhega." }, needs: "Approved text in every language", out: "Translation, unless agreed", check: "Every screen and message is right in every language",
    ask: gap("Who translates", "price", "Translation is separate work with its own cost and checking.", "Who writes and checks the text in each language?", ["We will", "You arrange it"], /\btranslat\w+/i, "content") },
  { cue: /\b(?:log ?in|sign ?up|user accounts?|own account|otp|roles?|members? only|password protected)\b/i, build: "Accounts: sign up, login, lost password and who may see what",
    say: { en: "For accounts, I build the login and a way to reset a lost password, and each person sees only what they should.", hi: "Accounts ke liye login aur password reset hoga, aur har person ko sirf wahi dikhega jo use dikhna chahiye." }, needs: "A list of the roles and what each one may do", check: "Each role sees only what it should",
    ask: gap("Roles", "price", "Every role with its own rights adds screens and testing.", "Which kinds of users are there, and what may each one see and change?", undefined, /\b(?:admin|manager)s?\b.*\b(?:staff|users?|teachers?|customers?)\b/i) },
  { cue: /\b(?:reports?|analytics|statistics|monthly sales|export to)\b/i, build: "Reports: the figures, the filters and the export",
    say: { en: "For reports, you choose the figures, filter them and export them.", hi: "Reports mein aap figures dekh sakenge, filter kar sakenge aur export kar sakenge." }, needs: "An example of each report as it is made today", check: "Each report matches one worked out by hand",
    ask: gap("Which reports", "price", "“Reports” can be one table or ten.", "Which reports do you need, and who reads them?") },
  { cue: /\b(?:integrat\w+|sync\w*|connect\w* (?:to|with)|tally|zoho|quickbooks|google (?:sheets?|calendar)|crm|erp|pos)\b/i, build: "Connections: test each one with a trial account before building on it",
    say: { en: "I test each connection to your other tools with a trial account before I build on it.", hi: "Aapke doosre tools ka connection hum pehle trial account se test karenge." }, needs: "Access to each tool, with permission to connect to it", out: "Fees of the other tools", check: "A change in one tool shows up in the other",
    ask: gap("Details of the connection", "price", "Some tools allow connections only on a paid plan, or not at all.", "Which tool and plan do you use, and what should pass between the two?", undefined, undefined, "constraints") },
  { cue: /\b(?:track(?:ing)?|live location|delivery status)\b/i, build: "Tracking: the steps, who updates them and what the customer sees",
    say: { en: "For tracking, we agree the steps, who updates them and what the customer sees.", hi: "Tracking mein hum steps decide karenge, kaun update karega aur customer ko kya dikhega." }, check: "The customer sees each step soon after it is updated",
    ask: gap("How tracking works", "price", "Live location costs far more than a status that staff update.", "Should people see a live map, or a status such as “out for delivery”?", ["Status only", "Live map"]) },
  { cue: /\b(?:stock|inventory|warehouses?|barcodes?)\b/i, build: "Stock: items, movements and low stock warnings",
    say: { en: "For stock, you see the items, every movement and a warning when something runs low.", hi: "Stock mein items, har movement aur kam stock ki warning dikhegi." }, needs: "The current stock list as a spreadsheet", out: "Counting the stock", check: "Stock on screen matches a hand count of ten items" },
  { cue: /^(?=.*\b(?:student|school|class|teacher|staff|track|manag)).*\b(?:attendance|fees?)\b/i, build: "Attendance and fees: daily entry, dues and receipts",
    say: { en: "For attendance and fees, staff make a quick daily entry, and dues and receipts follow from that.", hi: "Attendance aur fees ke liye staff daily entry karega, aur dues aur receipts usi se banenge." }, needs: "Class lists and the fee structure", check: "One class can be marked in under a minute" },
  { cue: /\b(?:gallery|portfolio (?:page|section)|showcase)\b/i, build: "Gallery: choose, sort and shrink the photos so it loads fast",
    say: { en: "For the gallery, I sort the photos and shrink them so that it opens fast.", hi: "Gallery ke liye hum photos sort karke chhoti karenge, taaki jaldi khule." }, needs: "Photos in original size, with permission to use them", out: "Photography and heavy retouching", check: "The gallery opens quickly on mobile data" },
  { cue: /\b(?:search|filters?)\b(?! engine)/i, build: "Search and filters, with a clear message when nothing is found",
    say: { en: "Search and filters show a clear message when nothing is found.", hi: "Search aur filters honge, aur kuch na mile toh saaf message dikhega." }, check: "Ten real searches give sensible results" },
  { cue: /\b(?:contact form|enquir\w+|inquir\w+ form|whatsapp button|call button|get in touch)\b/i, build: "Contact: the form or button, protection from spam and where messages go",
    say: { en: "For contact, messages reach you directly and spam is kept out.", hi: "Contact ke messages seedhe aapko milenge aur spam ruk jaayega." }, needs: "The email address or number that should receive enquiries", check: "A test enquiry reaches the client within a minute" },
  { cue: /\b(?:reviews?|testimonials?|ratings?)\b/i, build: "Reviews: collect them and decide who approves them",
    say: { en: "For reviews, only the ones you approve are shown.", hi: "Reviews mein sirf wahi dikhenge jo aap approve karenge." }, needs: "Real reviews, with permission to show the names", check: "Only approved reviews are shown" },
  { cue: /\bblog\b(?=.*\b(?:section|page|site|add)\b)|^(?:an?|our|the)? ?(?:small |simple )?blog$/i, build: "Blog: a page for posts and an editor the client can use",
    say: { en: "For the blog, you get a simple editor and can publish posts yourself.", hi: "Blog ke liye simple editor milega, jisse aap khud post kar sakenge." }, out: "Writing the posts", check: "The client publishes one post alone" },
  { cue: /\b(?:print(?:ing|ed)?|prnt)\b/i, build: "Print: set the size, bleed and colours for the printer",
    say: { en: "For print, I set the size, edges and colours the way the printer needs them.", hi: "Print ke liye size, edges aur colours printer ke hisaab se set karenge." }, needs: "The printer's file requirements", out: "Printing costs", check: "A printed proof is approved before the full run" },
  { cue: /\b(?:instagram feed|social (?:media )?feed)\b/i, build: "Instagram feed, with something to show when it cannot load",
    say: { en: "Your latest Instagram posts appear by themselves.", hi: "Aapke latest Instagram posts apne aap dikhenge." }, needs: "Access to the Instagram account", check: "A new post appears without anyone touching the site" },
];

interface Kind { noun: string; plan: Guide["plan"]; needs: string[]; out: string[]; checks: string[] }

/** Where the work for the features goes */
const HERE = "{features}";

const KINDS: Record<ProjectType, Kind> = {
  website: {
    noun: "Website",
    plan: [
      { stage: "Collect content", tasks: ["Agree the list of pages", "Get the text, photos and logo in one folder", "Get access to the domain, or decide on one"] },
      { stage: "Design", tasks: ["Design one page for a phone first", "Get that page approved before the others"] },
      { stage: "Build", tasks: ["Build the approved pages", HERE] },
      { stage: "Test and launch", tasks: ["Test on a small phone and on a computer", "Connect the domain", "Hand over the logins and show how to make changes"] },
    ],
    needs: ["Final text for each page", "Logo and photos in original size", "Domain login, or a decision to buy one", "One person who approves the work"],
    out: ["Domain and hosting fees", "Photography", "New pages after the list is approved", "Changes after launch"],
    checks: ["Every agreed page is live on the client's own domain", "All pages can be read on a small phone without zooming", "Every link, button and form works"],
  },
  webapp: {
    noun: "Web app",
    plan: [
      { stage: "Understand the work", tasks: ["Watch how the job is done today, step by step", "Write down each role and its three most common tasks", "Agree what is in the first version"] },
      { stage: "Design", tasks: ["Sketch the main screens and walk through them with a real user", "Agree what data is kept"] },
      { stage: "Build", tasks: [HERE, "Show a working part every week"] },
      { stage: "Move and test", tasks: ["Bring in a copy of the real data", "Let a few users do real work in it", "Fix what they trip over"] },
      { stage: "Launch", tasks: ["Set up backups", "Train the users", "Run the old way alongside for a short time"] },
    ],
    needs: ["Someone who knows the daily work and can answer questions", "Samples of the forms or sheets used today", "A list of users and their roles", "A server or hosting account in the client's name"],
    out: ["Hosting fees", "Cleaning up old data", "Mobile apps", "New features after the list is approved"],
    checks: ["Each role can finish its main tasks without help", "Nobody can see data that is not theirs", "A backup has been restored once as a test"],
  },
  mobile: {
    noun: "Mobile app",
    plan: [
      { stage: "Agree the first version", tasks: ["Pick the few things the app must do on day one", "Decide which phones it supports", "Open the app store accounts early, because approval takes time"] },
      { stage: "Design", tasks: ["Design the main path from opening the app to finishing the task", "Test it as a clickable mock-up with two customers"] },
      { stage: "Build", tasks: [HERE, "Build the admin side that the client uses", "Share a test version on real phones often"] },
      { stage: "Test and publish", tasks: ["Test on an old phone with slow data", "Prepare store pictures, text and a privacy policy", "Send it for store review and leave time for a rejection"] },
    ],
    needs: ["App store accounts in the client's name", "App name, icon and store text", "A privacy policy", "Someone to run the admin side every day"],
    out: ["App store fees", "Server costs", "Versions for other kinds of phones", "Updates for new phone systems after the support period"],
    checks: ["The app installs from the store on a phone that never had it", "The main task works on slow mobile data", "The client can run the admin side alone"],
  },
  branding: {
    noun: "Branding",
    plan: [
      { stage: "Learn the brand", tasks: ["Ask what the brand should be known for", "Look at three competitors so the result stands apart", "Check that the name is final"] },
      { stage: "First concepts", tasks: ["Sketch widely, then show only the agreed number", "Show each one in real use, not on a blank page"] },
      { stage: "Refine", tasks: ["Develop the chosen concept", "Test it very small and in one colour"] },
      { stage: "Deliver", tasks: ["Apply it to the agreed items", HERE, "Prepare the files and a short guide to using them"] },
    ],
    needs: ["The exact name and spelling", "All text that goes on the items", "Sizes from the printer or packaging maker", "One person who makes the final choice"],
    out: ["Trademark search and registration", "Printing costs", "Items that are not on the list", "Concepts that were not chosen"],
    checks: ["The logo is readable at the size of an app icon", "Every item on the list is delivered in the agreed formats", "The client has approved each text word for word"],
  },
  video: {
    noun: "Video",
    plan: [
      { stage: "Check the material", tasks: ["Open every file and check picture and sound", "Note the best moments with their times", "Say at once if something is missing"] },
      { stage: "Agree the direction", tasks: ["Get one reference video", "Agree the story and the music"] },
      { stage: "First cut", tasks: ["Cut the full length without effects", "Get the order approved before polishing"] },
      { stage: "Finish", tasks: [HERE, "Add captions and graphics if agreed", "Balance colour and sound", "Export in the agreed shapes"] },
    ],
    needs: ["All footage in original quality", "Logo and any text shown on screen", "One reference video", "Permission from people who can be recognised"],
    out: ["Filming new shots", "Music licences that cost extra", "Other lengths or shapes", "Project files"],
    checks: ["The length and shape are as agreed", "Every name and word on screen is spelled right", "It plays with good sound on a phone"],
  },
  content: {
    noun: "Content writing",
    plan: [
      { stage: "Set the direction", tasks: ["Agree the reader, the tone and one sample they like", "Agree the topics in order"] },
      { stage: "First piece", tasks: ["Write an outline and get it approved", "Write one full piece and settle the tone on it"] },
      { stage: "Write", tasks: ["Research and write the rest", HERE, "Check facts and keep the sources"] },
      { stage: "Hand over", tasks: ["Make the agreed changes", "Deliver in the agreed format"] },
    ],
    needs: ["Topics, or agreement that you propose them", "Two pieces they like", "Someone who can answer questions on the subject", "Rules on words and claims to avoid"],
    out: ["Pictures and design", "Uploading and publishing", "A promised place on Google", "New topics after the outline is approved"],
    checks: ["Each piece has the agreed length", "Every claim has a source", "The text is original"],
  },
  marketing: {
    noun: "Marketing",
    plan: [
      { stage: "Set the goal", tasks: ["Agree one main result and how it is counted", "Write down today's numbers"] },
      { stage: "Prepare", tasks: ["Get access to every account", "Check that results can be measured", "Plan the first month"] },
      { stage: "Run", tasks: ["Make the posts or ads and get them approved", HERE, "Start small and compare versions"] },
      { stage: "Report and improve", tasks: ["Send one short report a month", "Stop what does not work and repeat what does"] },
    ],
    needs: ["Admin access to the pages and ad accounts", "Logo, photos and offers for each month", "A payment card on the ad account", "One person who approves posts quickly"],
    out: ["The money spent on ads", "A promised number of sales or followers", "Photo and video shoots", "Replying to comments and messages"],
    checks: ["The agreed number of posts or campaigns went out", "The report shows the agreed result each month", "The client still owns every account"],
  },
  other: {
    noun: "Project",
    plan: [
      { stage: "Agree the job", tasks: ["Write down exactly what will be delivered and how many", "Get everything you have to work from"] },
      { stage: "Show a sample", tasks: ["Finish one small part first", "Get it approved before doing the rest"] },
      { stage: "Do the work", tasks: ["Work through the rest in agreed parts", HERE] },
      { stage: "Check and deliver", tasks: ["Check it against the list", "Make the agreed changes", "Deliver the final files"] },
    ],
    needs: ["All source material in its final version", "One example of a good result", "One person who approves the work"],
    out: ["Work on material that changes after the start", "Extra copies or formats", "Costs of other companies, such as printing"],
    checks: ["Everything on the agreed list is delivered", "The final files open for the client", "The approver has confirmed it in writing"],
  },
};

interface Risk { cue: RegExp; /** Labels it must be filed under */ on?: RegExp; title: string; why: string; action: string }

export const RISKS: Risk[] = [
  { cue: /\b(?:unlimited|until (?:i|we)(?:'m| am| are|'re) (?:happy|satisfied)|jab tak pasand)\b/i, title: "Changes without an end", why: "Nothing says when the work is finished.", action: "State how many rounds are included and what an extra round costs." },
  { cue: /\b(?:equity|share of (?:the )?profits?|exposure|pay(?:ment)? (?:later|after)|after completion|advance nahi|kaam ke baad|no (?:payment )?upfront|at the end of the project)\b/i, title: "You carry the money risk", why: "All the work is done before any payment.", action: "Ask for a part before you start and a part at each stage." },
  { cue: /\b(?:password|login)\b.*\b(?:lost|forgot\w*|don['’]?t know|nobody knows|not know|old (?:developer|designer)|left)\b|\b(?:don['’]?t know|nobody knows|not sure)\b.*\b(?:password|login)\b/i, title: "Locked out", why: "Without the login, the launch can wait for days or weeks.", action: "Start recovering the access in the first week, before any design work." },
  { cue: /\b(?:husband|wife|partner|boss|board|director|committee|legal|manager|principal|ceo|head of|father|brother|compliance)\b.*\b(?:approv\w*|decid\w*|review\w*|sign\w*|agree\w*|final|check|denge|karega|dikhana)\b|\b(?:approv\w*|decid\w*|review|sign\w* off)\b.*\b(?:husband|wife|partner|boss|board|director|committee|legal|manager|principal|ceo|head|father|brother)\b/i, title: "The person who decides is not in the chat", why: "Work approved by one person can be turned down by another at the end.", action: "Get the approver to agree the direction early, and ask for all changes in one list." },
  { cue: /\b(?:like|similar to|same as|jaisa|jaisi)\s+(?:the\s+)?(?:uber|starbucks|apple|airbnb|swiggy|zomato|amazon|netflix|instagram|nike|flipkart|spotify|urban company|facebook|whatsapp|tiktok)\b|\buber[- ]like\b/i, title: "Compared with a giant", why: "The result may be judged against a product that had a large team and years of work.", action: "Ask which one or two things they like about it, and write only those down." },
  { cue: /\b(?:asap|urgent\w*|as soon as possible|tomorrow|jaldi|immediately|this week)\b/i, on: /deadline/i, title: "Rushed start", why: "“Urgent” often hides a fixed event, and missing content delays it more than the work does.", action: "Ask for the real date, and tie your finish date to the day you receive everything." },
  { cue: /\b(?:diwali|holi|eid|christmas|anniversary|wedding|event|opening|launch|exhibition|festival|new year|hearing)\b/i, on: /deadline/i, title: "The date cannot move", why: "After the event, the work has lost most of its value.", action: "Plan to finish at least a week before, and agree now what can be left out if time runs short." },
  { cue: /\b(?:travel\w*|not available|away|out of town|on leave|closed from|busy)\b/i, on: /available|deadline/i, title: "Waiting for answers", why: "Approvals stop while the client is away.", action: "Get decisions before they leave, or the name of someone who can decide." },
  { cue: /\b(?:tight|limited|small|low|less|not (?:a )?big|modest|kam|keep costs? down|lower end|cheap|affordable|concern)\b/i, on: /budget|pay/i, title: "More wishes than money", why: "A small budget with an open list leads to free extra work.", action: "Offer a first version that fits the budget, and list the rest as later phases with prices." },
  { cue: /\b(?:rank|first page|upar aana|top of google|guarantee\w*|double|viral|\d+ leads)\b/i, title: "A result nobody can promise", why: "Google, buyers and social networks decide this, not you.", action: "Promise the work and a report, not the result." },
  { cue: /\b(?:bad experience|disappeared|did not work|didn['’]?t work|another agency|previous (?:designer|developer|agency|freelancer)|last (?:designer|developer|agency|freelancer)|old developer)\b/i, title: "Someone failed here before", why: "Trust is low, and unfinished work may be handed to you.", action: "Ask what went wrong, and look at any old files before you give a price." },
  { cue: /\b(?:patients?|medical|health|clinic|legal|contracts?|court|bank\w*|financ\w+|fintech|students? (?:data|records)|aadhaar|certified|notari[sz]ed|confidential|nda)\b/i, title: "Private or regulated information", why: "Mistakes here can have legal results, for them and for you.", action: "Ask which rules apply and who checks them. Use made up data while you work." },
  { cue: /\b(?:you (?:can )?(?:write|decide|choose|pick|suggest)|up to you|aap (?:likh\w*|dekh lena|choose)|we don['’]?t have (?:any )?(?:photos|text|content|anyone))\b/i, title: "Content lands on you", why: "Writing and finding material is often more work than the job itself.", action: "Price it as its own item, or agree a date for receiving it." },
  { cue: /\b(?:existing|old|current)\b.*\b(?:data|records|orders|products|customers|software|system)\b/i, on: /data|connection|works today|feature/i, title: "Old data is never clean", why: "Moving it usually takes longer than anyone expects.", action: "Ask for a sample now, and price the move after you have seen it." },
];

const join = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0] ?? "");
const unique = (list: string[]) => [...new Set(list)];

const USED: ProjectType[] = ["website", "webapp", "mobile"];

/** Features the client wants. What they ruled out does not count. */
const wanted = (points: Facts[]) => points.filter((p) => !/^(?:Not wanted|For later|Paid before|How it works today|Asked of you|About the client|Topics)$/.test(p.label));
export const featuresIn = (points: Facts[], type: ProjectType) => {
  // "b" says nothing. The option it stands for does.
  const said = wanted(points).flatMap((p) => (p.source === "reply" && p.value && !/^Package /.test(p.label) ? [p.value] : p.quotes));
  // Only things people use have features, and "print the list" there is not work for a printing press.
  // Other work can still be printed or come in two languages.
  const fits = FEATURES.filter((f) => (USED.includes(type) ? !/^Print/.test(f.build) : /^Print|^Languages/.test(f.build)));
  return fits.filter((f) => said.some((q) => f.cue.test(q)));
};

/** Decisions that come with what the client asked for and that they did not mention */
export function gapsFor(type: ProjectType, points: Facts[], text: string): Gap[] {
  if (!USED.includes(type)) return [];
  const asked = featuresIn(points, type).flatMap(({ ask }) => {
    if (!ask || ask.unless?.test(text)) return [];
    const { section, label, affects, why, question } = ask;
    return [{ section, label, affects, why, question }];
  }).slice(0, 5);
  // What this kind of business needs and the client did not mention, such as a menu for a cafe.
  return [...asked, ...tradeGaps(clientOnly(text), type === "mobile").filter((g) => !asked.some((a) => a.label === g.label))];
}

const ROUGH = /^(?:Deadline|Budget)$/;

export function guideFor(type: ProjectType, all: Facts[]): Guide {
  const points = all.map((p) => ({ ...p, quotes: p.quotes.map(mask), value: p.value && mask(p.value) }));
  // Quote marks are for the client's own words. An answer such as "b" is given as the option it stands for.
  const say = (p: Facts) => (p.source === "reply" && p.value ? p.value : `“${p.quotes.map(tidy).join(" … ")}”`);
  const kind = KINDS[type];
  const built = featuresIn(points, type);
  const of = (label: RegExp) => points.filter((p) => label.test(p.label));
  const words = (list: Facts[], most: number) => {
    const all = unique(list.map(say));
    return all.slice(0, most).join(", ") + (all.length > most ? " and more" : "");
  };
  const open = unique(points.filter((p) => p.status === "unclear" && !p.plain).map((p) => p.label));

  const about = of(/^About the client$/), made = of(/^What is being made$/), does = of(/^(?:What visitors can do|Feature|Main things people do in it|Payments|Accounts|Items to design|Length|Number and length|How many)/);
  const place = about.flatMap((p) => p.quotes).map((q) => /\b(?:run|own|owner of|have|are|from|started|opening|at)\s+(?:an?|our|my|the|two|2)\s+(?:small |new |family |local )?([\p{L}][\p{L}' -]{2,38}?)(?=$|[,.;]| (?:with|and|that|which|since|for|based|specia))/iu.exec(q)?.[1]).find(Boolean);

  const line = (start: string, list: Facts[], most = 3) => (list.length ? [`${start} ${words(list, most)}.`] : []);
  const summary = [
    ...line("The client introduces themselves:", about, 2),
    ...line(made.length ? "They ask for" : "They ask about", made.length ? made : does, 2),
    ...line(made.length ? "It should include" : "", made.length ? does : [], 5),
    ...line("On time they say", of(/^Deadline$/), 2),
    ...line("On money they say", of(/^Budget$/), 2),
    open.length ? `Still open: ${join(open.slice(0, 6).map((l) => (ROUGH.test(l) ? l.toLowerCase() : l.charAt(0).toLowerCase() + l.slice(1))))}.` : "Everything they mention is clear.",
  ].join(" ");

  const risks = RISKS.flatMap((r) => {
    const hit = points.filter((p) => (!r.on || r.on.test(p.label)) && !/^(?:Asked of you|Not wanted)$/.test(p.label) && p.quotes.some((q) => r.cue.test(q)));
    return hit.length ? [{ title: r.title, why: r.why, action: r.action, quotes: unique(hit.flatMap((p) => p.quotes.filter((q) => r.cue.test(q)))).slice(0, 2) }] : [];
  });
  if (!risks.length) risks.push({ title: "Silent extras", why: "Small wishes arrive after the price is agreed.", action: "Send the list of what is not included together with your quote.", quotes: [] });

  return {
    title: place ? `${kind.noun} for ${/^[A-Z]/.test(place) ? place : `${/^[aeiou]/i.test(place) ? "an" : "a"} ${place}`}` : `${kind.noun} project`.replace("Project project", "Client project"),
    summary,
    plan: [
      { stage: "Settle the open points", tasks: [
        ...(open.length ? open.slice(0, 5).map((l) => `Get a clear answer on: ${l.charAt(0).toLowerCase() + l.slice(1)}`) : ["Confirm the brief with the client in writing"]),
        ...of(/^Asked of you$/).slice(0, 3).map((p) => `Answer them: “${p.quotes[0]}”`),
      ] },
      ...kind.plan.map((s) => ({ ...s, tasks: s.tasks.flatMap((t) => (t === HERE ? built.map((f) => f.build) : t)) })),
    ],
    needs: unique([...built.flatMap((f) => f.needs ?? []), ...kind.needs]),
    excluded: unique([...built.flatMap((f) => f.out ?? []), ...of(/^For later$/).map((p) => `Left for later by the client: ${say(p)}`), ...of(/^Not wanted$/).filter((p) => p.status === "confirmed").map((p) => `Not wanted by the client: ${say(p)}`), ...kind.out]),
    checks: unique([...built.map((f) => f.check), ...kind.checks]),
    risks: risks.slice(0, 6),
  };
}
