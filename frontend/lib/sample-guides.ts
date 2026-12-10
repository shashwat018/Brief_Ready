import type { Guide } from "./types.ts";

/** Work plans for the worked examples. Written with Claude, not by the clients. */
export const GUIDES: Record<string, Guide> = {
  bakery: {
    title: "Bakery website, Pune",
    summary: "A small bakery in Pune wants a website with its menu, a gallery and a contact page. They will share photos. The budget is around 25k and they ask for it before Diwali. Online orders may come later, and the style they want is still open.",
    plan: [
      { stage: "Settle the open points", tasks: ["Get one exact launch date", "Agree what “like Starbucks” refers to", "Decide whether online orders are in this job"] },
      { stage: "Collect content", tasks: ["Get the menu with prices as text, not as a photo", "Get the photos and choose the ones sharp enough to use", "Get the address, opening hours and map pin"] },
      { stage: "Design", tasks: ["Design the menu page for a phone first", "Get the style approved on one page before doing the rest"] },
      { stage: "Build", tasks: ["Menu, gallery and contact pages", "Order form or ordering, if confirmed"] },
      { stage: "Launch", tasks: ["Connect the domain", "Test calls, map and form on a real phone", "Hand over the logins"] },
    ],
    needs: ["Full menu with current prices", "Photos in original size", "Shop address, hours and phone number", "Domain login, or a decision to buy one", "One person who approves the design"],
    excluded: ["Online payment and order tracking", "Food photography", "Changing menu prices after launch", "Domain and hosting fees"],
    checks: ["Every item on the final menu is on the menu page with the right price", "Tapping the phone number starts a call and the map opens at the shop", "All pages can be read on a small phone without zooming", "The gallery shows only photos the bakery approved"],
    risks: [
      { title: "Online orders slip in for free", why: "They are raised as a maybe, then often expected at launch.", action: "Write “online ordering is a separate phase” in the quote.", quotes: ["maybe online orders later"] },
      { title: "Two deadlines", why: "A bakery is busiest just before Diwali, so a launch that week is too late for it and replies will be slow.", action: "Agree a launch date some weeks earlier, and a date for receiving all content.", quotes: ["ASAP", "before Diwali"] },
      { title: "Compared with Starbucks", why: "The finished site may be judged against one with a far larger budget.", action: "Get them to name one or two things to borrow, and write those down.", quotes: ["something simple like Starbucks"] },
    ],
  },
  "one-line": {
    title: "Professional website",
    summary: "The client wants a site that is professional. They have not said what it is for, what goes on it, when they need it or what they can spend.",
    plan: [
      { stage: "Ask before planning", tasks: ["Send the questions", "Ask for one site they consider professional"] },
      { stage: "Suggest a size", tasks: ["Offer two or three packages so they can react to something concrete"] },
      { stage: "Plan the work", tasks: ["Write the page list and the timeline once the purpose is known"] },
    ],
    needs: ["What the site is for", "One example they like", "A budget or a choice of package"],
    excluded: ["Everything, until the pages and features are agreed"],
    checks: ["To be written once the pages are known"],
    risks: [
      { title: "Quoting blind", why: "One sentence can mean a single page or a full shop.", action: "Do not give a figure until the purpose and pages are answered. Offer packages if they push for one.", quotes: ["professional site"] },
    ],
  },
  gym: {
    title: "Gym reel for Instagram",
    summary: "A gym wants one 60 second reel edited for Instagram, with captions. There are about 2 hours of raw footage on Drive. The editor can pick the music. They need it by 20 January with a budget of 8k. What “energetic” should look like is open.",
    plan: [
      { stage: "Check the footage", tasks: ["Download it and check that it opens, is sharp and is upright", "Note the best moments with their times", "Tell the client at once if key shots are missing"] },
      { stage: "Agree the direction", tasks: ["Get one reel that has the energy they want", "Share two music choices that a business account may use"] },
      { stage: "First cut", tasks: ["Put the strongest moment in the first 3 seconds", "Cut to the beat at full length, without captions"] },
      { stage: "Finish", tasks: ["Add captions inside Instagram's safe area", "Balance colour and sound", "Export after the agreed changes"] },
    ],
    needs: ["Drive access with download rights", "One reference reel", "Gym logo and the text for the last frame", "Agreement from members who can be recognised"],
    excluded: ["Filming new shots", "Other lengths or shapes", "Project files", "Posting it and writing the post"],
    checks: ["The video runs for 60 seconds or just under", "Captions match every spoken word and no Instagram button covers them", "It plays correctly when uploaded to a private test account"],
    risks: [
      { title: "Sorting takes longer than editing", why: "Two hours of unsorted footage is most of the work on a 60 second reel.", action: "Ask them to mark the parts they like, or price the sorting on its own.", quotes: ["about 2 hours of raw footage"] },
      { title: "Music gets muted", why: "Business accounts cannot use many popular songs.", action: "Use licensed music and write that the song depends on Instagram's rules.", quotes: ["You can pick the music"] },
      { title: "Endless changes", why: "“Energetic” is a matter of taste and no number of changes is set.", action: "Agree a reference first, and state how many rounds are included.", quotes: ["energetic"] },
    ],
  },
  cakes: {
    title: "Artisan bakery website, Pune",
    summary: "An artisan bakery in Pune wants a website with 5 pages, an online cake pre-order form and their Instagram feed. They have photos but need help writing the text. The budget is around ₹30,000 and they want to launch before Diwali. The exact date, the style and how much writing they need are open.",
    plan: [
      { stage: "Settle the open points", tasks: ["Get the launch date and the latest date for content", "Agree who writes which text", "List the fields of the pre-order form"] },
      { stage: "Write and collect", tasks: ["Interview the owner for the About text", "Get the menu with prices and sizes", "Choose photos for each page"] },
      { stage: "Design", tasks: ["Design Home and Menu for a phone first", "Get approval before the other pages"] },
      { stage: "Build", tasks: ["Home, Menu, About, Gallery and Contact", "Pre-order form with a message to the bakery for each order", "Instagram feed"] },
      { stage: "Test and launch", tasks: ["Place test orders, including one for a date that is too soon", "Connect the domain and hand over the logins"] },
    ],
    needs: ["Cake sizes, flavours, prices and notice needed", "Photos in original size", "Instagram login for connecting the feed", "Where orders should arrive", "Domain login, or a decision to buy one"],
    excluded: ["Online payment on the form", "Delivery booking", "Photography", "Monthly cost of an Instagram feed tool", "Menu changes after launch"],
    checks: ["A test order reaches the bakery with every field filled in", "The form refuses a date with too little notice", "A new Instagram post appears on the site", "All 5 pages can be read on a small phone without zooming"],
    risks: [
      { title: "The form grows into a shop", why: "Once orders come in, payment, stock and delivery are usually asked for next.", action: "Write down the form's fields and say that it takes requests, not payments.", quotes: ["online cake pre-order form"] },
      { title: "Writing without a limit", why: "Help can mean correcting a draft or writing all 5 pages.", action: "State which pages you write and one round of changes to the text.", quotes: ["need help writing the text"] },
      { title: "Launch in the busiest weeks", why: "Pre-orders for Diwali start before Diwali, when the owner has the least time to reply.", action: "Set the launch early enough to take festival orders, with a date for receiving content.", quotes: ["ASAP before Diwali"] },
    ],
  },
  tutors: {
    title: "Home tutor app, Android first",
    summary: "The client wants an app for local home tutors with chat and payments, starting with an Android MVP. They need it in 6 weeks. They call it uber-like without saying which parts they mean. The budget is flexible, with no figure, and iOS may come later.",
    plan: [
      { stage: "Cut the first version down", tasks: ["Agree the one path that has to work: find a tutor, request, chat, pay", "Decide whether parents and tutors share one app", "Write down what waits for version two"] },
      { stage: "Design the main path", tasks: ["Sketch the screens for a parent and for a tutor", "Test the sketch with one real tutor"] },
      { stage: "Build the base", tasks: ["Accounts and tutor profiles", "Search and requests", "Chat"] },
      { stage: "Add payments", tasks: ["Set up the payment account early, because checks take days", "Payment, refund and failed payment", "Paying tutors, if confirmed"] },
      { stage: "Test and publish", tasks: ["Closed test with a few tutors and parents", "Store listing and privacy policy", "Leave time for the store review"] },
    ],
    needs: ["Business papers for the payment account", "Play Store account in the client's name", "Rules for fees, cancellations and refunds", "A few tutors for testing", "Someone to check that tutors are who they say they are"],
    excluded: ["iPhone version", "Live map tracking", "Automatic payouts to tutors", "Checking tutors' identity", "Server, message and payment fees"],
    checks: ["A parent can find a tutor, chat and pay on a real Android phone", "A failed payment is never shown as paid", "A message arrives while the app is closed", "The app is live on the Play Store under the client's account"],
    risks: [
      { title: "Too much for 6 weeks", why: "Chat, payments and matching are each a project, and the store review needs time too.", action: "Fix the list for the first version before agreeing to the date.", quotes: ["need it in 6 weeks"] },
      { title: "“Uber-like” has no edge", why: "It can justify asking for any feature Uber has.", action: "Replace the phrase with a written feature list in the quote.", quotes: ["uber-like"] },
      { title: "Children's safety", why: "Tutors visit homes and may chat with minors.", action: "Agree who checks tutors and who handles reports before building the chat.", quotes: ["local home tutors with chat"] },
      { title: "No spending limit named", why: "Flexible often means the figure is not known yet.", action: "Offer two sizes of first version and let them choose.", quotes: ["Budget flexible"] },
    ],
  },
  clinic: {
    title: "Dental clinic booking app",
    summary: "A dental clinic wants a web app for its bookings, with online advance payments via Razorpay. It has to be live by the 15th of next month on a fixed budget of ₹45,000. The logo and clinic photos are ready. Reminders may come later.",
    plan: [
      { stage: "Write the booking rules", tasks: ["Slot length, opening hours, holidays and number of dentists", "Advance amount, cancellation and refund", "What reception can change by hand"] },
      { stage: "Start the slow things", tasks: ["Razorpay account and checks in the clinic's name", "Domain and hosting"] },
      { stage: "Build booking", tasks: ["Patient picks a slot and gives details", "Reception sees, moves and cancels bookings", "Two people can never get the same slot"] },
      { stage: "Add payment", tasks: ["Advance payment holds the slot", "The slot is released if payment fails"] },
      { stage: "Test and launch", tasks: ["Reception uses it for a few days beside the old method", "Go live and hand over the logins"] },
    ],
    needs: ["Razorpay account with the clinic's papers", "Opening hours, holidays and treatment list", "Refund and cancellation rules", "Logo and photos", "A receptionist for testing"],
    excluded: ["WhatsApp reminders", "Patient records and prescriptions", "Razorpay and hosting fees", "Links to other clinic software"],
    checks: ["A patient can book and pay the advance on a phone", "Two people who choose the same slot at once do not both get it", "A failed payment frees the slot", "Reception can cancel a booking without help"],
    risks: [
      { title: "Razorpay checks delay the launch", why: "Payments cannot go live until the clinic's account is approved.", action: "Ask for the papers on day one, and agree to launch without payments if approval is late.", quotes: ["via Razorpay"] },
      { title: "A fixed price with open rules", why: "Refunds, several dentists and moved bookings each add work.", action: "Attach the booking rules to the quote and price changes apart.", quotes: ["₹45,000 fixed"] },
      { title: "Health details need care", why: "Even a reason for the visit is private medical information.", action: "Collect only name, phone and slot unless they ask for more, and agree who can see it.", quotes: ["dental clinic bookings"] },
    ],
  },
};
