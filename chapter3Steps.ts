import type { AskStep, ConceptStep, LessonStep } from "./lessonSteps";

const mcq = (uses: string[], prompt: string, options: string[], answer: number, explain: string, source: string, review = false): AskStep =>
  ({ kind: "ask", form: "mcq", uses, prompt, options, answer, explain, source, review });
const bool = (uses: string[], prompt: string, answer: boolean, explain: string, source: string, review = false): AskStep =>
  ({ kind: "ask", form: "bool", uses, prompt, answer, explain, source, review });
const blank = (uses: string[], before: string, after: string, choices: string[], answer: number, explain: string, source: string, review = false): AskStep =>
  ({ kind: "ask", form: "blank", uses, prompt: `${before} ____${after}`, before, after, choices, answer, explain, source, review });
const match = (uses: string[], prompt: string, pairs: { left: string; right: string }[], explain: string, source: string, review = false): AskStep =>
  ({ kind: "ask", form: "match", uses, prompt, pairs, explain, source, review });
const concept = (id: string, title: string, body: string, extra: Partial<ConceptStep> = {}): ConceptStep =>
  ({ kind: "concept", id, title, body, ...extra });

const s31 = "Section 3.1.";
const s32 = "Section 3.2.";
const s33 = "Section 3.3.";
const s34 = "Section 3.4.";

/** Chapter 3 follows the search outline: find, on-page, reputation, tools. Wording is original. */
export const CHAPTER_3_STEPS: Record<string, LessonStep[]> = {
  "3.1": [
    concept("crawl", "Search engines follow the doors", "A search engine finds pages by walking links and reading a list of addresses you publish. If a page is never found, it cannot show up when someone searches."),
    mcq(["crawl"], "A page can show up in search only after it is:", ["Found and stored", "Printed on a flyer", "Shared once in a family group", "Painted on a shutter"], 0, "Unfound pages stay invisible in search.", s31),
    bool(["crawl"], "A page with no links pointing at it is easy for a search engine to discover.", false, "Discovery mostly happens by following links or a published list of addresses.", s31),
    concept("intent", "The words show the job", "The phrase someone types tells you the job: learn something, find a known name, compare options, or pay. A page should match that job."),
    mcq(["intent"], "“Tally course fees, enrol online” is mainly someone who wants to:", ["Pay or sign up", "Learn what Tally is", "Find a login page they already know", "Read a poem"], 0, "Fees and enrol are a buying job.", s31),
    blank(["intent"], "A page should match the", "behind the search.", ["job", "font", "rent"], 0, "Match the reason they typed the words.", s31),
    concept("longtail", "Specific phrases are kinder to beginners", "A longer, narrower phrase has fewer searches and less of a fight. It is often closer to a real booking.", { locks: ["Long-tail"] }),
    mcq(["longtail"], "Which phrase is the narrower one?", ["Weekend coding class for hostel students in Indore", "Coding", "Course", "India"], 0, "The long specific line is easier to be found for, and closer to a seat.", s31),
    bool(["longtail"], "A one-word search is usually the easier fight for a new site.", false, "Broad words have more competition. Narrow phrases are the kinder start.", s31),
    concept("localq", "City and “near me”", "Adding a neighbourhood or “near me” means they want someone close, not a national homepage."),
    mcq(["localq"], "“Best filter coffee near Kochi metro” is asking for:", ["A place close by", "A history of coffee", "A logo file", "A national news site"], 0, "Near a landmark means they will travel only a short way.", s31),
    bool(["localq", "intent"], "A city name in the search changes what a useful page should say.", true, "The page should talk about that place, not only the general topic.", s31),
    { kind: "review", title: "Sort the searches", body: "Pair the ideas, then read a few real searches." },
    match(["crawl", "intent", "longtail", "localq"], "Match the idea to the meaning.", [
      { left: "Discovery", right: "found by links or a list" },
      { left: "Intent", right: "the job behind the words" },
      { left: "Narrow phrase", right: "fewer searches, closer to a booking" },
      { left: "Near me", right: "they want someone close" },
    ], "Find the page, match the job, start narrow, and respect the city.", s31, true),
    mcq(["intent"], "“What is GST” is mainly someone who wants to:", ["Learn", "Pay tonight", "Log into a known site", "Book a table"], 0, "A what-is question is a learning job.", s31, true),
    mcq(["crawl"], "If the page was never found, it:", ["Cannot show up for a search", "Still ranks first", "Only fails on phones", "Becomes a review"], 0, "Unfound pages stay out of the results.", s31, true),
    bool(["longtail"], "A narrow phrase is often closer to someone ready to book.", true, "Specific words usually mean a specific need.", s31, true),
    { kind: "recap", body: "Search engines have to find a page before they can show it. Match the job behind the words, start with narrow phrases, and treat a city or “near me” as a request for someone close.", practice: "Later, list ten phrases a neighbourhood shop’s customers might type." },
  ],
  "3.2": [
    concept("titleline", "The blue line people click", "The clickable headline in the results should say the topic in ordinary words, close to what they typed."),
    mcq(["titleline"], "The result headline should:", ["Say the topic in plain words", "Be a string of repeated keywords", "Hide the subject", "Be only a logo"], 0, "People click a line they understand.", s32),
    bool(["titleline"], "Stuffing the same word many times makes a better headline.", false, "A clear line beats a pile of repeated words.", s32),
    concept("headings", "One main heading, then smaller ones", "The page needs one main heading and smaller headings that mark the real sections, so a person can scan."),
    mcq(["headings"], "Smaller headings are for:", ["The real sections of the page", "Hiding the phone number", "Repeating the title ten times", "The hosting bill"], 0, "Headings are a map of the page.", s32),
    blank(["headings"], "A page should have one main", ".", ["heading", "password", "hoarding"], 0, "One main heading, then the sections.", s32),
    concept("helpful", "Answer the question properly", "The useful part is a page that actually answers, with first-hand detail, better than a thin copy of someone else’s lines."),
    mcq(["helpful"], "The strongest on-page ingredient is:", ["A page that really answers", "A longer domain name", "More menus", "A stock photo only"], 0, "Helpful detail beats decoration.", s32),
    bool(["helpful"], "A thin copy of another site’s lines is enough.", false, "People and search engines can tell when nothing original was added.", s32),
    concept("inner", "Links to your own related pages", "Links between your own pages help a visitor keep going, and they help a search engine understand which pages belong together."),
    mcq(["inner"], "A link from your fees page to your timetable is:", ["An internal link", "A paid ad", "A review you bought", "A crack in the egg"], 0, "It stays on your site and connects two related pages.", s32),
    bool(["inner", "helpful"], "Related pages on your own site should be able to point at each other.", true, "Those links help people and show how the site fits together.", s32),
    { kind: "review", title: "On the page", body: "Headline, headings, the answer, and your own links." },
    match(["titleline", "headings", "helpful", "inner"], "Match the piece to its job.", [
      { left: "Result headline", right: "the line people click" },
      { left: "Headings", right: "a map of the sections" },
      { left: "Helpful page", right: "actually answers" },
      { left: "Internal link", right: "joins your own pages" },
    ], "Say it clearly, structure it, answer it, and connect the pages.", s32, true),
    mcq(["titleline"], "A headline that repeats one word ten times is:", ["Weaker than a plain sentence", "Always the best result", "Required", "A map pin"], 0, "Clear beats stuffed.", s32, true),
    mcq(["helpful"], "First-hand detail, such as your real fees and timings, helps because:", ["It is something a thin copy does not have", "It hides the address", "It replaces the heading", "It blocks the page"], 0, "Original specifics are the useful part.", s32, true),
    bool(["headings"], "A page should have many competing main headings.", false, "One main heading, then smaller section headings.", s32, true),
    { kind: "recap", body: "The clickable line should be plain. One main heading, then section headings. Answer the question with detail you actually have, and link your related pages together.", practice: "Later, rewrite one page’s headline and heading outline in ordinary words." },
  ],
  "3.3": [
    concept("vote", "A link from elsewhere is a vote", "When another site links to you, it is a public vote that the page was useful. Search engines treat relevant votes as a sign of reputation."),
    mcq(["vote"], "A link from another website to yours is closest to:", ["A vote that you were useful", "A hosting bill", "A font choice", "A crack in the shell"], 0, "It is a public recommendation.", s33),
    bool(["vote"], "Links from other sites have nothing to do with reputation.", false, "They are one of the main signs that other people found you useful.", s33),
    concept("quality", "A few good votes beat a pile of junk", "Ten links from relevant Indian sites, such as a local paper or a college fest blog, are worth more than hundreds from empty directories."),
    mcq(["quality"], "Which set is stronger?", ["A handful of relevant local sites", "Hundreds of empty directories", "Links you cannot explain", "No links, but a louder logo"], 0, "Relevance beats a big pile of junk.", s33),
    blank(["quality"], "Quality of a link matters more than", ".", ["quantity", "colour", "volume"], 0, "A relevant vote beats a stack of empty ones.", s33),
    concept("nobuy", "Do not buy the votes", "Paying someone to plant links, or joining a swap scheme, can get the site pushed down. A paid mention should be marked as paid."),
    mcq(["nobuy"], "Buying a bundle of links is:", ["A risk that can push the site down", "The recommended first step", "The same as writing a clear page", "Required for a map pin"], 0, "Bought links are against the usual rules.", s33),
    bool(["nobuy"], "A paid newspaper mention should pretend it was free.", false, "Paid mentions should be marked as paid.", s33),
    concept("cite", "Reviews and matching listings", "Reviews, shares, and directory listings also add reputation. The name, address, and phone should match everywhere, from Justdial to your own site."),
    mcq(["cite"], "A Jaipur jeweller’s phone number should:", ["Match on the site and the directories", "Change on every directory", "Be hidden", "Be a different city"], 0, "The same name, address, and phone build trust.", s33),
    bool(["cite", "vote"], "A detailed customer review can support reputation alongside links.", true, "Reviews are part of being known, not a substitute for a useful page.", s33),
    { kind: "review", title: "Reputation off the site", body: "Votes, quality, honesty, and matching details." },
    match(["vote", "quality", "nobuy", "cite"], "Match the rule to the action.", [
      { left: "A link in", right: "a public vote" },
      { left: "Relevant sites", right: "worth more than junk directories" },
      { left: "Bought links", right: "can push the site down" },
      { left: "Directories", right: "keep the phone number the same" },
    ], "Earn relevant votes. Do not buy them. Keep your details consistent.", s33, true),
    mcq(["quality"], "A link from a college fest blog about your stall is:", ["More useful than a random empty directory", "Always harmful", "A map pin", "A title tag"], 0, "A relevant mention beats junk.", s33, true),
    mcq(["nobuy"], "A paid link should be:", ["Marked as paid", "Disguised as a student review", "Hidden in the footer with no note", "The only page on the site"], 0, "Do not pretend a paid mention was organic.", s33, true),
    bool(["cite"], "The shop’s address can be different on every directory.", false, "Mismatched details make the business look unreliable.", s33, true),
    { kind: "recap", body: "Links from other sites are votes. A few relevant ones beat a pile of junk. Do not buy votes. Keep your name, address, and phone the same wherever you are listed.", practice: "Later, check one shop’s name and phone on its site and two directories." },
  ],
  "3.4": [
    concept("console", "The free dashboard", "Search Console is the free place that shows which of your pages are stored, and why some are not. It is the first tool to open when search feels silent."),
    mcq(["console"], "Search Console mainly tells you:", ["Which pages are stored and which are not", "The price of gold", "How to crack the egg", "Your staff rota"], 0, "It is the index report, not an accounts book.", s34),
    bool(["console"], "You have to pay a monthly fee before Search Console will list your pages.", false, "The dashboard itself is free.", s34),
    concept("robots", "The list of addresses, and the do-not-enter file", "A sitemap is the list of important addresses you want found. robots.txt tells crawlers where not to go. It should not block the pages you hope people will find."),
    mcq(["robots"], "A sitemap is:", ["A list of the important addresses", "A ban on every page", "A paid link", "A headline"], 0, "It is the list you hand over so pages can be found.", s34),
    blank(["robots"], "robots.txt should not block pages you want people to", ".", ["find", "paint", "invoice"], 0, "Do not accidentally hide the pages that matter.", s34),
    concept("phoneindex", "The phone page is the one that counts", "For most sites, the phone version of a page is what gets read for search. A pretty desktop page with a broken phone page is the one that fails."),
    mcq(["phoneindex"], "Which version is usually read for search?", ["The phone page", "Only a printed brochure", "A desktop page the phone cannot open", "An empty directory"], 0, "The phone version is the one that has to work.", s34),
    bool(["phoneindex"], "A slow, jumbled phone page can hold the site back even if the desktop looks fine.", true, "Search mostly reads the phone page.", s34),
    concept("pin", "The map pin", "For “near me” and “best biryani in Kukatpally”, a map pack often appears first. That comes from a Google Business Profile: the real name, category, hours, phone, photos, and genuine reviews."),
    mcq(["pin"], "The map results for a nearby search come mainly from:", ["The business profile", "A bought link bundle", "A hidden robots file", "A longer headline only"], 0, "The profile is the map listing.", s34),
    bool(["pin", "console"], "Stuffing extra keywords into the business name is a good profile trick.", false, "Use the real name. Keyword stuffing in the name is a bad idea.", s34),
    { kind: "review", title: "Tools and the pin", body: "Dashboard, list, phone page, and the map." },
    match(["console", "robots", "phoneindex", "pin"], "Match the tool to the job.", [
      { left: "Search Console", right: "which pages are stored" },
      { left: "Sitemap", right: "the list of important addresses" },
      { left: "Phone page", right: "the version search usually reads" },
      { left: "Business profile", right: "the map pin" },
    ], "Watch the index, publish the list, make the phone page work, and complete the map profile.", s34, true),
    mcq(["robots"], "Blocking your main pages in robots.txt means:", ["They are harder to find", "They rank first automatically", "Reviews appear on the map", "The egg hatches"], 0, "A block keeps crawlers out.", s34, true),
    mcq(["pin"], "A profile for a Hyderabad tiffin service should include:", ["Real hours, phone, and photos", "A fake city", "Only a keyword-stuffed name", "No category"], 0, "Complete, honest details help the map result.", s34, true),
    bool(["phoneindex"], "Search can ignore a broken phone page if the desktop page is beautiful.", false, "The phone page is the one that usually gets read.", s34, true),
    { kind: "recap", body: "Search Console shows what is stored. Publish a sitemap and do not block important pages. Make the phone page the good one. For nearby searches, complete the business profile with the real name, hours, and reviews.", practice: "Later, open Search Console for one site and note how many pages are stored." },
  ],
};
