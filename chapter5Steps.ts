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

const s51 = "Section 5.1.";
const s52 = "Section 5.2.";
const s53 = "Section 5.3.";
const s54 = "Section 5.4.";

/** Chapter 5 follows the outline into paid search: why an ad shows, how a campaign is built, what to count, and ads away from the search box. */
export const CHAPTER_5_STEPS: Record<string, LessonStep[]> = {
  "5.1": [
    concept("auction", "A search starts a small contest", "When someone in Coimbatore types “school uniforms near me”, several shops can ask to be shown. The contest picks an order. It is not a queue."),
    mcq(["auction"], "The contest starts when:", ["Someone searches", "The shop opens a logo file", "A heart is tapped", "The tailor writes a week note"], 0, "The search is what opens the contest.", s51),
    bool(["auction"], "The highest rupee always wins the top spot.", false, "A closer match can stand above a bigger bid.", s51),
    concept("fit", "A closer ad can pay less", "A uniform shop whose ad says “school uniforms in Coimbatore, same-week stitching” can beat a shop that bids more but sends people to a generic home page."),
    mcq(["fit"], "The stronger ad for that search is:", ["School uniforms in Coimbatore, same-week stitching", "We are a passionate brand", "Buy anything from us", "Our journey began in 1998"], 0, "It names the search and a reason to tap.", s51),
    blank(["fit"], "A relevant ad can beat a", " bid.", ["higher", "missing", "silent"], 0, "Fit can matter more than the biggest number.", s51),
    concept("tree", "Account, campaign, group", "The account holds campaigns. A campaign holds the city, the daily amount, and the goal. Inside it, a group holds one tight theme, its searches, and its ads."),
    mcq(["tree"], "A tight theme, such as “boys’ white shirts”, belongs in:", ["An ad group", "The shop rent", "A week note", "The logo file"], 0, "The group is the tight theme. The campaign is the bigger plan.", s51),
    bool(["tree"], "Keywords and ads sit inside the ad group.", true, "The group is where the searches and the lines live.", s51),
    concept("daycap", "A daily amount, not a surprise", "You set about how much a campaign may spend in a day. Some days run a little over and some under. Across the month it should stay near the plan."),
    mcq(["daycap"], "The daily amount is:", ["About what the campaign may spend in a day", "The price of one uniform", "A heart count", "The tailor’s week note"], 0, "It is a spending plan, not a product price.", s51),
    bool(["daycap", "auction"], "You should expect every day to spend the exact same rupee.", false, "Days vary. The month should stay near the plan.", s51),
    { kind: "review", title: "The contest", body: "Search, fit, the tree, and the daily amount." },
    match(["auction", "fit", "tree", "daycap"], "Match the word to the job.", [
      { left: "Contest", right: "which ads show for a search" },
      { left: "Fit", right: "a closer ad can pay less" },
      { left: "Ad group", right: "one tight theme" },
      { left: "Daily amount", right: "about a day’s spend" },
    ], "A search opens a contest. Fit can beat a bigger bid. Groups hold one theme. The daily amount is a plan.", s51, true),
    mcq(["fit"], "Sending “school uniforms” to a generic home page usually:", ["Fits the search less well", "Always wins the contest", "Removes the need for a budget", "Counts as a sale"], 0, "The page should match the search.", s51, true),
    mcq(["tree"], "The city and the goal belong on:", ["The campaign", "A single keyword", "The heart button", "The week note"], 0, "The campaign holds the bigger choices.", s51, true),
    bool(["auction"], "The contest runs even if nobody is searching.", false, "Someone has to search before that contest starts.", s51, true),
    { kind: "recap", body: "A search opens a contest. A closer ad and page can beat a higher bid. Put one theme in each group, and set a daily amount the month can live with.", practice: "Later, sketch one campaign and two groups for a shop you know." },
  ],
  "5.2": [
    concept("onegoal", "One campaign, one job", "A Hyderabad bakery might run one campaign whose only job is birthday-cake orders. Mixing job ads and cake orders in the same campaign makes the numbers hard to read."),
    mcq(["onegoal"], "A clear campaign job is:", ["Birthday-cake orders", "Cakes, jobs, and a new logo", "Every search in India", "Only the shop rent"], 0, "One job keeps the numbers readable.", s52),
    bool(["onegoal"], "Mixing job searches and cake orders makes the campaign easier to read.", false, "Split jobs so you can see which one spent the money.", s52),
    concept("tight", "One group, similar searches", "“Eggless birthday cake” and “photo cake Hyderabad” can be two groups. Each group gets lines written for that search, not one line for both."),
    mcq(["tight"], "“Eggless birthday cake” belongs with:", ["Other eggless-cake searches", "Hiring a baker", "Free recipes only", "A logo contest"], 0, "The group should be searches that want the same thing.", s52),
    blank(["tight"], "Each group should have lines written for", ".", ["that search", "every shop", "the rent"], 0, "The line should sound like the search.", s52),
    concept("refuse", "Say no to the wrong searches", "Add searches you refuse: “jobs”, “free course”, “recipe”. Those words stop the ad when someone is not trying to order a cake."),
    mcq(["refuse"], "A search to refuse for the bakery is:", ["Baker jobs", "Eggless birthday cake", "Photo cake today", "Cake near me"], 0, "A job search is not a cake order.", s52),
    bool(["refuse"], "Refusing “jobs” can stop wasted taps.", true, "You do not want to pay for people reading vacancies.", s52),
    concept("sameline", "The ad repeats the search", "If they typed “eggless birthday cake”, the ad and the page should both say eggless birthday cake, plus one next step such as WhatsApp the date."),
    mcq(["sameline"], "The ad should:", ["Repeat the search and one next step", "Talk about the logo", "Offer a job", "Hide the city"], 0, "The person should recognise their own search.", s52),
    bool(["sameline", "tight"], "The page can promise a different cake from the ad.", false, "The page should repeat the promise that earned the tap.", s52),
    { kind: "review", title: "Build the campaign", body: "One job, tight groups, refused searches, and a matching line." },
    match(["onegoal", "tight", "refuse", "sameline"], "Match the piece to the rule.", [
      { left: "Campaign", right: "one job" },
      { left: "Ad group", right: "similar searches" },
      { left: "Refused word", right: "jobs and free recipes" },
      { left: "Ad line", right: "repeat the search" },
    ], "One job in the campaign, similar searches in a group, refuse the wrong words, and repeat the search in the ad.", s52, true),
    mcq(["refuse"], "“Free cake recipe” is:", ["A search to refuse if you sell cakes", "Your best keyword", "A daily amount", "A conversion"], 0, "They want a recipe, not an order.", s52, true),
    mcq(["onegoal"], "Two jobs in one campaign usually:", ["Make the spending hard to read", "Always lower the cost", "Remove the need for groups", "Stop the contest"], 0, "You cannot see which job spent the money.", s52, true),
    bool(["sameline"], "The ad can stay vague if the page is specific.", false, "The ad is what they see before they decide to tap.", s52, true),
    { kind: "recap", body: "Give the campaign one job. Put similar searches in one group, refuse words that are not orders, and let the ad repeat the search plus one next step.", practice: "Later, list five searches you want and five you would refuse." },
  ],
  "5.3": [
    concept("visit", "A tap is not an order", "An Indore dental clinic can pay for a visit to the page and still get no appointment. A click means they arrived. It does not mean they booked."),
    mcq(["visit"], "A click tells you:", ["Someone opened the page", "Someone booked a chair", "Someone paid the bill", "The month is over"], 0, "Arrival is not the result the clinic wanted.", s53),
    bool(["visit"], "More clicks always mean more patients.", false, "Clicks can rise while bookings stay flat.", s53),
    concept("result", "Name the action that matters", "For the clinic the result might be the appointment form, a call from the ad, or a WhatsApp tap. Pick the action the front desk can see."),
    mcq(["result"], "A result for the clinic is:", ["A completed appointment form", "A heart on a post", "A logo view", "A refused search"], 0, "The form is the action the desk can use.", s53),
    blank(["result"], "Count the action the desk can", ".", ["see", "ignore", "hide"], 0, "If nobody can see it, you cannot judge the spend.", s53),
    concept("learnbid", "Let the bid chase that action", "Once the result is being recorded, you can ask the system to find more of those actions instead of only more clicks. It needs the true count to learn."),
    mcq(["learnbid"], "Asking for more appointments works only if:", ["Appointments are being recorded", "The logo is newer", "Clicks are hidden", "The daily amount is zero"], 0, "The system learns from the actions you record.", s53),
    bool(["learnbid"], "A bid aimed at appointments can run before any appointment is recorded.", false, "It needs recorded appointments to learn from.", s53),
    concept("realonly", "Do not count a refresh", "A page reload, a staff test, and a double tap are not patients. Count the action once, and keep a way to ignore your own tests."),
    mcq(["realonly"], "Which one should not count as a patient?", ["A staff member testing the form", "A person who books a cleaning", "A call from the ad", "A WhatsApp tap from a new patient"], 0, "Your own test is not a patient.", s53),
    bool(["realonly", "result"], "Counting every page reload makes the result look better than it is.", true, "Reloads are not bookings.", s53),
    { kind: "review", title: "What you count", body: "A visit, a real result, a bid that can see it, and no fake counts." },
    match(["visit", "result", "learnbid", "realonly"], "Match the idea to the meaning.", [
      { left: "Click", right: "they opened the page" },
      { left: "Result", right: "the action the desk can see" },
      { left: "Smarter bid", right: "needs those actions recorded" },
      { left: "Reload", right: "do not count it" },
    ], "A click is an arrival. Name the real action, record it, and do not count tests and reloads.", s53, true),
    mcq(["visit"], "Clicks up, bookings flat, means:", ["You are buying arrivals, not patients", "The campaign is finished", "The contest has stopped", "The form is perfect"], 0, "Look at the action, not only the visits.", s53, true),
    mcq(["realonly"], "Counting a form twice when someone taps twice:", ["Inflates the result", "Is required", "Lowers the daily amount to zero", "Refuses a keyword"], 0, "One booking should count once.", s53, true),
    bool(["learnbid"], "Hiding the appointment count helps the bid learn.", false, "It learns from the actions you show it.", s53, true),
    { kind: "recap", body: "A click is only an arrival. Name the action the desk can see, record it, let the bid chase that action, and ignore tests and reloads.", practice: "Later, write the one action a shop near you should count." },
  ],
  "5.4": [
    concept("beside", "A picture beside something else", "Display ads are pictures beside articles, videos, and apps. A Guntur chilli-powder brand might appear next to a recipe, not because someone searched for the brand."),
    mcq(["beside"], "A display ad is most likely:", ["A picture beside a recipe article", "The only result for a search", "A heart on your own post", "A week note"], 0, "It sits beside other content.", s54),
    bool(["beside"], "Display ads wait for someone to type the shop name.", false, "They can appear while the person is reading something else.", s54),
    concept("feeds", "Feeds, not only the search box", "Some campaigns show in feeds and short video, to people who might want the product, even when they are not searching. The picture still has to earn the stop."),
    mcq(["feeds"], "An ad in a feed should:", ["Earn the stop with the product", "Open on a three-second logo", "Hide the chilli", "Look like a blank box"], 0, "People are scrolling. The product has to be obvious.", s54),
    blank(["feeds"], "A feed ad still has to earn the", ".", ["stop", "rent", "logo"], 0, "A scroll is easy. The picture has to hold them.", s54),
    concept("samepage", "The page still has to match", "If the picture says “Guntur chilli powder, 200 g tin”, the page should show that tin and how to order it. A home page about the family story is a weaker landing."),
    mcq(["samepage"], "The page after the chilli ad should:", ["Show the tin and how to order", "Talk only about the family story", "Offer a job", "Be a blank screen"], 0, "The page continues the picture.", s54),
    bool(["samepage"], "A matching page matters less when the ad was not a search.", false, "They still decide on the page whether to order.", s54),
    concept("quiet", "Skip the unrelated shout", "A loud banner about a sale, beside an article the person is trying to finish, is easy to ignore. A clear tin and one next step is easier to trust."),
    mcq(["quiet"], "The clearer display ad is:", ["The tin and one next step", "Flashing text and three offers", "A logo for five seconds", "A paragraph of history"], 0, "One product and one step beat a shout.", s54),
    bool(["quiet", "beside"], "An unrelated shout is a strong use of a display spot.", false, "People skip what does not belong beside what they are reading.", s54),
    { kind: "review", title: "Away from the search box", body: "Beside a page, in a feed, matching landing, and no shout." },
    match(["beside", "feeds", "samepage", "quiet"], "Match the place to the rule.", [
      { left: "Beside an article", right: "a picture, not a search" },
      { left: "A feed", right: "earn the stop" },
      { left: "The page", right: "show the same tin" },
      { left: "The creative", right: "one product, one step" },
    ], "Show a picture beside other content or in a feed, land on the same product, and skip the shout.", s54, true),
    mcq(["beside"], "Someone reading a recipe did not:", ["Type the brand name", "See a picture beside the article", "Have a chance to tap", "Need the page to match"], 0, "Display does not wait for a search.", s54, true),
    mcq(["feeds"], "Opening a feed ad on a logo usually:", ["Loses people who are scrolling", "Is required", "Counts as a booking", "Sets the daily amount"], 0, "The product has to be in the first glance.", s54, true),
    bool(["samepage"], "The chilli page can sell a different product from the picture.", false, "The page should be the tin the picture promised.", s54, true),
    { kind: "recap", body: "Away from the search box, a picture can sit beside an article or in a feed. Show the product at once, land on that same product, and keep one next step instead of a shout.", practice: "Later, name one article topic where a shop you know could place a picture." },
  ],
};
