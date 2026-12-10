import { GUIDES } from "./sample-guides.ts";
import type { Extraction } from "./types.ts";

// Worked examples written and labelled by the team. They are not model output.
export interface Sample { id: string; name: string; text: string; extraction: Extraction; /** A client reply to try, by slot */ reply?: Record<string, string> }

export const SAMPLES: Sample[] = [
  {
    id: "bakery",
    name: "Bakery website",
    text: "Hi! We run a small bakery in Pune. Need a modern website ASAP, something simple like Starbucks. Should have our menu, a gallery and a contact page, maybe online orders later. We'll share photos. Budget is around 25k. Can you finish before Diwali?",
    reply: { features: "b", purpose: "a", budget: "Rupees, and it is fixed", deadline: "20 October, that is the launch", style: "c", text: "a", domain: "not sure, my cousin set something up" },
    extraction: {
      engine: "sample",
      projectType: "website",
      points: [
        { slot: "deliverable", label: "Deliverable", value: "Website for a bakery", status: "confirmed", quotes: ["bakery", "website"] },
        { slot: "pages", label: "Pages", value: "Menu, Gallery, Contact", status: "confirmed", quotes: ["our menu, a gallery and a contact page"], items: ["Menu page", "Gallery page", "Contact page"] },
        { slot: "media", label: "Photos", value: "Client sends the photos", status: "confirmed", quotes: ["We'll share photos"] },
        { slot: "budget", label: "Budget figure", value: "25k", status: "confirmed", quotes: ["25k"] },
        { slot: "style", label: "Style", status: "unclear", quotes: ["modern", "simple"], reason: "Both words mean different things to different people.", meanings: ["Few pages", "Little text", "Bold type", "Easy to update"], question: { text: "When you say modern and simple like Starbucks, what should I take from their site?", options: ["Colours", "Layout", "Style of photos", "The way ordering works"] } },
        { slot: "style", label: "Reference", status: "unclear", quotes: ["like Starbucks"], reason: "A reference, but not which part of it to follow." },
        { slot: "features", label: "Online orders", status: "unclear", quotes: ["maybe online orders later"], reason: "\"Maybe\" and \"later\" leave it open whether this is part of the job.", question: { text: "Should online ordering be part of this project?", options: ["Yes, at launch", "A later phase, quoted separately", "Not needed"] } },
        { slot: "deadline", label: "Deadline", status: "unclear", quotes: ["ASAP", "before Diwali"], reason: "Two different deadlines, and neither is a date.", question: { text: "What exact date must the site be live? Is that the launch, or a first draft?" } },
        { slot: "budget", label: "Budget limit", status: "unclear", quotes: ["around"], reason: "No currency given, and \"around\" does not say how far it can move.", question: { text: "Is the 25k budget in rupees, and is it fixed?" } },
        { slot: "purpose", label: "Location", status: "unclear", quotes: ["in Pune"], reason: "It is not clear what the site should do with the location.", question: { text: "What should the site do for customers in Pune?", options: ["Bring them to the shop", "Take delivery orders", "Both"] } },
      ],
    },
  },
  {
    id: "one-line",
    name: "One line request",
    text: "I want to make a professional site",
    extraction: {
      engine: "sample",
      projectType: "website",
      points: [
        { slot: "deliverable", label: "Deliverable", value: "A site", status: "confirmed", quotes: ["site"] },
        { slot: "style", label: "Style", status: "unclear", quotes: ["professional"], reason: "It could mean the design, the wording, the domain or search visibility.", meanings: ["Polished custom design", "Well written copy", "Own domain and business email", "Found on Google"], question: { text: "By professional, what matters most to you?", options: ["Design", "Wording", "Own domain and email", "Being found on Google"] } },
      ],
    },
  },
  {
    id: "gym",
    name: "Gym reel",
    text: "Hey, need a 60 second reel edited for our gym's Instagram. We have about 2 hours of raw footage on Drive. Want it energetic, with captions. You can pick the music. Need it by 20 January. Budget 8k.",
    extraction: {
      engine: "sample",
      projectType: "video",
      points: [
        { slot: "deliverable", label: "Deliverable", value: "Edit a reel for a gym", status: "confirmed", quotes: ["reel edited for our gym"] },
        { slot: "length", label: "Length", value: "60 seconds", status: "confirmed", quotes: ["60 second"], items: ["60 second reel"] },
        { slot: "usage", label: "Where it is used", value: "Instagram", status: "confirmed", quotes: ["Instagram"] },
        { slot: "captions", label: "Captions", value: "With captions", status: "confirmed", quotes: ["with captions"], items: ["Captions"] },
        { slot: "music", label: "Music", value: "Editor picks the music", status: "confirmed", quotes: ["You can pick the music"] },
        { slot: "deadline", label: "Deadline", value: "20 January", status: "confirmed", quotes: ["by 20 January"] },
        { slot: "budget", label: "Budget figure", value: "8k", status: "confirmed", quotes: ["8k"] },
        { slot: "footage", label: "Footage", status: "unclear", quotes: ["about 2 hours of raw footage"], reason: "\"About\" hides how much there is to sort through, which changes the price.", question: { text: "How much footage is there exactly, and has anyone marked the good parts?" } },
        { slot: "style", label: "Style", status: "unclear", quotes: ["energetic"], reason: "Energetic can describe the cuts, the music or the captions.", meanings: ["Fast cuts", "Loud music", "Bold captions"], question: { text: "Can you send one reel that has the energy you want?" } },
        { slot: "budget", label: "Budget terms", status: "unclear", quotes: ["Budget 8k"], reason: "No currency given, and nothing on what it covers.", question: { text: "Is the 8k budget in rupees, and does it include changes after the first cut?" } },
      ],
    },
  },
  {
    id: "cakes",
    name: "Detailed bakery request",
    text: "Hi! Looking for a modern website for my artisan bakery in Pune. Need 5 pages (Home, Menu, About, Gallery, Contact), online cake pre-order form, and Instagram feed. Budget is around ₹30,000 and we want to launch ASAP before Diwali. We have photos but need help writing the text. Reach me at +91 98765 43210 or priya@punebakes.in.",
    reply: { budget: "₹30,000 is the limit", purpose: "a", deadline: "20 October, that is the launch", text: "b", domain: "yes", style: "a", contact: "c" },
    extraction: {
      engine: "sample",
      asides: ["and we want to launch", "Reach me at +91 98765 43210 or priya@punebakes.in"],
      projectType: "website",
      points: [
        { slot: "deliverable", label: "Deliverable", value: "Website for an artisan bakery in Pune", status: "confirmed", quotes: ["website for my artisan bakery in Pune"] },
        { slot: "pages", label: "Pages", value: "Home, Menu, About, Gallery, Contact", status: "confirmed", quotes: ["5 pages (Home, Menu, About, Gallery, Contact)"], items: ["Home page", "Menu page", "About page", "Gallery page", "Contact page"] },
        { slot: "features", label: "Features", value: "Cake pre-order form and Instagram feed", status: "confirmed", quotes: ["online cake pre-order form, and Instagram feed"], items: ["Cake pre-order form", "Instagram feed"] },
        { slot: "media", label: "Photos", value: "Client has photos", status: "confirmed", quotes: ["We have photos"] },
        { slot: "budget", label: "Budget", status: "unclear", quotes: ["around ₹30,000"], reason: "\"Around\" does not say how far it can move.", question: { text: "Is ₹30,000 the most you want to spend?", yesNo: true } },
        { slot: "deadline", label: "Deadline", status: "unclear", quotes: ["ASAP before Diwali"], reason: "Neither is a date.", meanings: ["A week before Diwali", "Early enough to take Diwali orders", "As soon as you are free"], question: { text: "What exact date must the site be live?" } },
        { slot: "text", label: "Who writes the text", status: "unclear", quotes: ["need help writing the text"], reason: "Help could mean checking their draft or writing every page.", question: { text: "What help do you need with the text?", options: ["Check what we write", "Write all of it"] } },
        { slot: "style", label: "Style", status: "unclear", quotes: ["modern"], reason: "It means different things to different people.", meanings: ["Lots of white space", "Bold type", "Animation", "Newer than the current one"], question: { text: "When you say modern, which is closest?", options: ["Clean, with lots of white space", "Bold and colourful", "Animated"] } },
      ],
    },
  },
  {
    id: "tutors",
    name: "Home tutor app",
    text: "Need a clean, uber-like app for local home tutors with chat and payments. Maybe iOS and Android later, starting with Android MVP. Budget flexible, need it in 6 weeks.",
    reply: { tasks: "a", platforms: "b", budget: "₹2 lakh is the limit", users: "Parents and tutors, 200 people", accounts: "yes", integrations: "Razorpay only", store: "c" },
    extraction: {
      engine: "sample",
      projectType: "mobile",
      points: [
        { slot: "deliverable", label: "Deliverable", value: "App for local home tutors", status: "confirmed", quotes: ["app for local home tutors"] },
        { slot: "platforms", label: "First platform", value: "Android", status: "confirmed", quotes: ["starting with Android MVP"], items: ["Android app"] },
        { slot: "tasks", label: "Chat", value: "Included", status: "confirmed", quotes: ["chat"], items: ["Chat"] },
        { slot: "payments", label: "Payments", value: "Included", status: "confirmed", quotes: ["payments"], items: ["Payments"] },
        { slot: "deadline", label: "Deadline", value: "In 6 weeks", status: "confirmed", quotes: ["need it in 6 weeks"] },
        { slot: "tasks", label: "Like Uber", status: "unclear", quotes: ["uber-like"], reason: "Uber is several products. Each part changes the price.", meanings: ["Live map tracking", "Instant matching", "Separate apps for tutors and parents", "Ratings", "Split payouts"], question: { text: "Which part of Uber do you need in the first version?", options: ["Search and request a tutor", "Live map tracking", "Separate apps for tutors and parents"] } },
        { slot: "platforms", label: "Other platforms", status: "unclear", quotes: ["Maybe iOS and Android later"], reason: "\"Maybe\" and \"later\" leave it open whether iOS is part of this job.", question: { text: "Is the iPhone version part of this project?", options: ["Yes, at launch", "A later phase, quoted separately", "Not needed"] } },
        { slot: "budget", label: "Budget", status: "unclear", quotes: ["Budget flexible"], reason: "No figure and no limit.", question: { text: "What is the most you want to spend on the first version?" } },
        { slot: "style", label: "Style", status: "unclear", quotes: ["clean"], reason: "It could describe the layout, the colours or the amount of text.", meanings: ["Lots of white space", "Few colours", "Little text"] },
      ],
    },
  },
  {
    id: "clinic",
    name: "Clinic chat thread",
    text: `Client: Hey, saw your portfolio! We need a web app for our dental clinic bookings.
Me: Thanks! Happy to help. Do you need automated WhatsApp reminders and online advance payments?
Client: Definitely online advance payments via Razorpay, maybe reminders later.
Me: Got it. What timeline and budget are you working with?
Client: Need it live by 15th next month. Budget is ₹45,000 fixed. We have our logo and clinic photos ready.`,
    reply: { integrations: "b", users: "Two receptionists and our patients", accounts: "yes", data: "no", domain: "yes", support: "You, for 3 months", style: "We will send two examples" },
    extraction: {
      engine: "sample",
      asides: ["Hey, saw your portfolio"],
      projectType: "webapp",
      points: [
        { slot: "deliverable", label: "Deliverable", value: "Web app for dental clinic bookings", status: "confirmed", quotes: ["web app for our dental clinic bookings"] },
        { slot: "tasks", label: "Main task", value: "Clinic bookings", status: "confirmed", quotes: ["dental clinic bookings"], items: ["Clinic bookings"] },
        { slot: "payments", label: "Payments", value: "Online advance payments with Razorpay", status: "confirmed", quotes: ["online advance payments via Razorpay"], items: ["Advance payments with Razorpay"] },
        { slot: "deadline", label: "Deadline", value: "Live by the 15th of next month", status: "confirmed", quotes: ["live by 15th next month"] },
        { slot: "budget", label: "Budget", value: "₹45,000, fixed", status: "confirmed", quotes: ["₹45,000 fixed"] },
        { slot: "media", label: "Logo and photos", value: "Ready", status: "confirmed", quotes: ["We have our logo and clinic photos ready"] },
        { slot: "integrations", label: "Reminders", status: "unclear", quotes: ["maybe reminders later"], reason: "\"Maybe\" and \"later\" leave it open whether this is part of the job.", question: { text: "Should automatic reminders be part of this project?", options: ["Yes, at launch", "A later phase, quoted separately", "Not needed"] } },
      ],
    },
  },
];

for (const s of SAMPLES) s.extraction.guide = GUIDES[s.id];
