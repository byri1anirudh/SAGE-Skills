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

const s41 = "Section 4.1.";
const s42 = "Section 4.2.";
const s43 = "Section 4.3.";
const s44 = "Section 4.4.";

/** Chapter 4 follows the outline after search: what you publish, how you write, and short video. */
export const CHAPTER_4_STEPS: Record<string, LessonStep[]> = {
  "4.1": [
    concept("pillar", "One subject you can repeat", "A pillar is the subject you are willing to talk about every week. A Surat farsan shop might pick “snacks for a train journey”, not a new topic each morning."),
    mcq(["pillar"], "A pillar is:", ["A subject you can keep talking about", "A different idea every day", "The shop rent", "A bought link"], 0, "Repetition is what makes people remember you.", s41),
    bool(["pillar"], "A new topic every morning is a stronger plan than one repeated subject.", false, "People remember the shop that stays on one useful subject.", s41),
    concept("cluster", "Smaller posts hang off the pillar", "Around the pillar, shorter posts answer one small question each: what to pack, what stays fresh, what to avoid on a hot platform."),
    mcq(["cluster"], "A post about “what stays fresh till Vadodara” belongs:", ["Under the train-snack pillar", "In a totally new shop story", "Only on a printed bill", "Nowhere"], 0, "It is one small piece of the same subject.", s41),
    blank(["cluster"], "Shorter posts should hang off the", ".", ["pillar", "rent", "font"], 0, "They are pieces of the same subject.", s41),
    concept("calendar", "A week written down", "A calendar is just the week on paper: which day, which post, who films it. Three posts you will really make beat seven you only imagine."),
    mcq(["calendar"], "A useful content week is:", ["Three posts you will actually make", "Seven ideas with no owner", "Only a logo refresh", "A new pillar every day"], 0, "A plan someone can finish is the useful one.", s41),
    bool(["calendar"], "Writing the day and the person who films it makes the week more likely to happen.", true, "A name and a day turn a wish into a plan.", s41),
    concept("proofpost", "Show the real counter", "The strongest post is something only you can film: the tray at 6 am, the queue, the regular who comes back. Stock clips of other cities do less."),
    mcq(["proofpost"], "Which post can only this shop make?", ["The 6 am tray in its own kitchen", "A stock clip of a beach", "A logo animation", "A quote with no picture"], 0, "First-hand footage is harder to copy.", s41),
    bool(["proofpost", "pillar"], "Stock footage of another city is as convincing as your own counter.", false, "People can tell when the picture is not yours.", s41),
    { kind: "review", title: "Plan the week", body: "Pillar, pieces, the calendar, and proof." },
    match(["pillar", "cluster", "calendar", "proofpost"], "Match the word to the job.", [
      { left: "Pillar", right: "the subject you repeat" },
      { left: "Smaller post", right: "one question under that subject" },
      { left: "Calendar", right: "the day and the person" },
      { left: "Proof", right: "footage only you can film" },
    ], "Repeat one subject, break it into small posts, write the week down, and show your own counter.", s41, true),
    mcq(["calendar"], "A calendar with no name next to the post is:", ["Easier to skip", "Always finished", "A pillar", "A search ad"], 0, "Someone has to own the filming.", s41, true),
    mcq(["pillar"], "“Snacks for a train journey” is an example of:", ["A pillar", "A hosting bill", "A map pin", "A crack"], 0, "It is one subject the shop can return to.", s41, true),
    bool(["cluster"], "Every post should start a brand-new subject.", false, "Most posts should sit under the pillar.", s41, true),
    { kind: "recap", body: "Pick one subject you can repeat. Let smaller posts answer one question each. Write three real posts into the week, with a name beside each, and film your own counter.", practice: "Later, write one pillar and three posts for a shop you know." },
  ],
  "4.2": [
    concept("youline", "Say you, not we", "People listen when the line is about them. “Your tiffin is at the hostel gate by 1” beats “We are a passionate kitchen”."),
    mcq(["youline"], "Which line is about the reader?", ["Your tiffin is at the gate by 1", "We are a passionate brand", "Our journey began in 2019", "We believe in excellence"], 0, "You and your are about the person reading.", s42),
    bool(["youline"], "A paragraph that only says we is usually clearer.", false, "The reader wants to see themselves in the line.", s42),
    concept("benefit", "What changes for them", "A feature is the fact. A benefit is the change: not “12 sabzi recipes”, but “you stop wondering what to cook on a Tuesday night”."),
    mcq(["benefit"], "“You stop wondering what to cook on Tuesday” is:", ["A benefit", "Only a feature", "A domain name", "A sitemap"], 0, "It names the change in their evening.", s42),
    blank(["benefit"], "A benefit is the", "in the reader’s day.", ["change", "font", "rent"], 0, "Say what gets easier for them.", s42),
    concept("pas", "Name the mess, then the relief", "One short shape: say the annoying moment, stay with it for one line, then offer the relief. A leaking sweet box on a bus seat is the mess. A sealed tin is the relief."),
    mcq(["pas"], "In that shape, the last line should:", ["Offer the relief", "Add a second problem", "Hide the price", "Introduce a new shop"], 0, "Problem, then the way out.", s42),
    bool(["pas"], "The relief should come before you have named the mess.", false, "Name the mess first so the relief has something to fix.", s42),
    concept("specific", "A number beats a vague boast", "“Sealed tin, 40 pieces, stays neat till Surat” is easier to trust than “best quality guaranteed”. Use a real number you can stand behind."),
    mcq(["specific"], "Which line is easier to trust?", ["40 pieces in a sealed tin", "Best quality guaranteed", "World class taste", "Premium experience"], 0, "A countable fact is easier to believe.", s42),
    bool(["specific", "benefit"], "“Premium experience” tells the reader what changes for them.", false, "It is a vague boast, not a change they can picture.", s42),
    { kind: "review", title: "Lines that land", body: "You, the change, the mess, the number." },
    match(["youline", "benefit", "pas", "specific"], "Match the idea to the example.", [
      { left: "About the reader", right: "your tiffin by 1" },
      { left: "Benefit", right: "you stop wondering what to cook" },
      { left: "Relief", right: "a sealed tin" },
      { left: "Specific", right: "40 pieces" },
    ], "Talk to them, name the change, then the way out, with a number you can defend.", s42, true),
    mcq(["youline"], "“Our journey began in 2019” is mainly about:", ["The shop, not the reader", "The reader’s Tuesday", "A sealed tin", "A calendar"], 0, "It is a we-line.", s42, true),
    mcq(["pas"], "The leaking sweet box is:", ["The mess you name first", "The relief", "A pillar calendar", "A search result"], 0, "The mess comes before the sealed tin.", s42, true),
    bool(["specific"], "A real number you can stand behind is stronger than “world class”.", true, "Specific beats a vague boast.", s42, true),
    { kind: "recap", body: "Write to the person who is reading. Say what changes for them, name the annoying moment, then the relief, and use a number you can defend.", practice: "Later, rewrite one shop line so it says you instead of we." },
  ],
  "4.3": [
    concept("firstsec", "The first second has to earn the next", "On a phone, people leave if the opening frame is a logo. Start with the thing itself: the steam, the queue, the bite."),
    mcq(["firstsec"], "A short video should open on:", ["The thing itself", "A logo for three seconds", "A blank screen", "The hosting bill"], 0, "The first frame has to be worth staying for.", s43),
    bool(["firstsec"], "A three-second logo is a strong opening on a phone.", false, "People swipe away before the logo finishes.", s43),
    concept("oneidea", "One video, one idea", "A Reel that tries to explain the whole menu teaches nothing. One idea: how the filter coffee is poured, or why the tin is sealed."),
    mcq(["oneidea"], "A strong short video contains:", ["One idea", "The entire menu", "Four unrelated offers", "Only music"], 0, "One idea can land in a few seconds.", s43),
    blank(["oneidea"], "One video should carry one", ".", ["idea", "menu", "logo"], 0, "Do not stack the whole shop into fifteen seconds.", s43),
    concept("onscreen", "Words on the picture", "Many people watch without sound on a bus. Put the one sentence on the picture itself, in letters big enough to read on a phone."),
    mcq(["onscreen"], "Words on the picture matter because:", ["People often watch with no sound", "Search engines read the steam", "They replace the product", "They hide the price"], 0, "A silent phone still has to understand the clip.", s43),
    bool(["onscreen"], "If the music is good, words on the picture are unnecessary.", false, "Plenty of people never turn the sound on.", s43),
    concept("endshot", "End on the next step", "The last second should say what to do: “stall by the metro till 10” or “reply TAP for today’s tin”. Do not fade out on a logo."),
    mcq(["endshot"], "The last second should:", ["Say what to do next", "Fade out on a logo", "Start a second topic", "Show a blank frame"], 0, "Leave them with one action.", s43),
    bool(["endshot", "firstsec"], "Opening on the product and ending on one action is a complete short video.", true, "Start with the thing, finish with the next step.", s43),
    { kind: "review", title: "Fifteen seconds", body: "Open, one idea, words, and the next step." },
    match(["firstsec", "oneidea", "onscreen", "endshot"], "Match the moment to the rule.", [
      { left: "Opening frame", right: "the thing itself" },
      { left: "Whole clip", right: "one idea" },
      { left: "Silent viewing", right: "words on the picture" },
      { left: "Last second", right: "one next step" },
    ], "Show the thing, say one idea, write it on the frame, and end with what to do.", s43, true),
    mcq(["onscreen"], "Words on a short video should be:", ["Big enough for a phone", "Tiny credits", "Only in the caption nobody opens", "A paragraph"], 0, "They have to be readable at a glance.", s43, true),
    mcq(["oneidea"], "Explaining the whole menu in one Reel usually:", ["Teaches nothing clearly", "Is the best format", "Replaces a website", "Improves the map pin"], 0, "One idea beats a tour of everything.", s43, true),
    bool(["endshot"], "Fading out on a logo is a clear next step.", false, "The last second should tell them what to do.", s43, true),
    { kind: "recap", body: "Open on the thing itself, keep one idea, write the sentence on the picture for people with no sound, and end by telling them the next step.", practice: "Later, sketch a 15-second clip with the first frame and the last line written down." },
  ],
  "4.4": [
    concept("tally", "Count the visit, not the heart", "A heart is easy to give. A Kochi tailor learns more from people who ask for a sleeve measurement, save the post, or walk in saying they saw it."),
    mcq(["tally"], "The more useful count for the tailor is:", ["People who ask for a measurement", "Hearts from strangers", "How shiny the logo is", "The number of fonts"], 0, "A question or a visit is closer to work than a heart.", s44),
    bool(["tally"], "A heart is always better news than a person who asks for a measurement.", false, "The measurement is a person who might become a customer.", s44),
    concept("keepgo", "Keep what brought people", "If the sleeve video brought three shop questions and the logo clip brought none, repeat the sleeve and pause the logo."),
    mcq(["keepgo"], "The post to repeat is:", ["The one that brought shop questions", "The one with the most empty hearts", "Every post, forever", "The one that took longest"], 0, "Repeat the post that caused a real next step.", s44),
    blank(["keepgo"], "Pause the post that brought", ".", ["no questions", "a queue", "a fitting"], 0, "Stop spending time on the post nobody acted on.", s44),
    concept("reuse", "Use one good film more than once", "The sleeve video can also be a still photo, a short caption, and a story reply. One afternoon of filming can fill more than one post."),
    mcq(["reuse"], "Using one film as a still, a caption, and a story is:", ["A way to reuse it", "A new shop", "A bought link", "A map pin"], 0, "The same proof can appear in more than one place.", s44),
    bool(["reuse"], "A useful film has to be thrown away after one post.", false, "The same clip can answer the same question again in a new shape.", s44),
    concept("weeknote", "One line at the end of the week", "Write a single line: what to repeat next week, and what to stop. The tailor might write “sleeve video again; no more logo clips”."),
    mcq(["weeknote"], "A useful week note says:", ["What to repeat and what to stop", "Only “great week”", "The shop rent", "A new pillar every day"], 0, "The note decides next week’s work.", s44),
    bool(["weeknote", "tally"], "The week note should follow the counts, not a guess.", true, "Repeat what brought questions. Stop what brought none.", s44),
    { kind: "review", title: "After the posts", body: "Count real steps, keep the winner, reuse it, and write one line." },
    match(["tally", "keepgo", "reuse", "weeknote"], "Match the habit to the job.", [
      { left: "Count", right: "questions and visits" },
      { left: "Keep", right: "the post that brought people" },
      { left: "Reuse", right: "one film in more than one shape" },
      { left: "Note", right: "what to repeat next week" },
    ], "Count the real next step, repeat that post, reuse the film, and write one line for next week.", s44, true),
    mcq(["tally"], "Saving a post is closer to a heart or to a visit?", ["Closer to a visit than an empty heart", "The same as a logo", "Only a font", "A hosting bill"], 0, "A save means they wanted it again.", s44, true),
    mcq(["reuse"], "A still taken from the sleeve video is:", ["The same proof in a new shape", "A different shop", "A search ad", "A wasted afternoon"], 0, "You do not need a new film for every box.", s44, true),
    bool(["keepgo"], "The logo clip should stay if it brought no questions.", false, "Pause it and give the time to the post that worked.", s44, true),
    { kind: "recap", body: "Count questions, saves, and visits. Repeat the post that caused them, turn that film into another shape, and write one line about what next week should do again.", practice: "Later, look at three posts and write which one you would repeat." },
  ],
};
