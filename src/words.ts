// Spots warning signs and other important words in what a parent types. Plain word lists, no AI. DRAFT: a doctor should add to them.
// When unsure, it leans towards help: a wrong alarm is better than a missed one.
export const plain = (t: string) => t.replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();

const BREATHE = "brea?th\\w*";
const HARD = new RegExp([
  "chest (is )?(pain\\w*|hurt\\w*|tight\\w*|heav\\w*|pressure)", "(pain|tightness|heaviness|pressure) (in|on) (my |the |his |her )?chest",
  `(can'?t|cannot|can not|unable to|trouble|difficulty|hard to|not able to|problem) (in )?(${BREATHE}|swallow\\w*|wak\\w*|speak\\w*|talk\\w*|see\\w*)`, `${BREATHE} (problem|trouble|difficulty)`, "breathless\\w*", "short(ness)? of breath",
  "(not|isn'?t|won'?t|doesn'?t|stopped) (waking|wake|responding|respond|breathing)", "faint(ed|ing)\\b", "collapsed", "passed out", "unc?ons?c\\w*", "\\bfits\\b", "\\b(a|had|having|got|get|gets) (a )?fit\\b", "\\bfitting\\b", "seizures?",
  "sudden(ly)? weak\\w*", "(weak\\w*|numb\\w*) (in|on|of) (my |the |his |her |one |left |right )*(arm|leg|hand|face|side)", "face (is )?droop\\w*", "slurred", "(vision|sight) (is )?(gone|lost)",
  "(severe|worst|very bad) headache", "confused", "heart attack", "\\bstroke\\b", "paralys\\w*",
].join("|"), "i");
const SOFT = /\b(giddy|giddiness|dizz\w+|sweat\w*|shak(y|ing)|shiver\w*|trembl\w+|vomit\w*|unwell|(not|isn'?t) feeling (well|good)|feel(ing)? (bad|sick|very bad)|(very|so|too) weak|weakness|fell down|had a fall|fallen)\b/i;
// "no chest pain": only the sign right after the "no" is taken out, so "no chest pain but cannot breathe" still counts.
const DENIED = new RegExp(`\\b(no|not|without|(don'?t|do not|doesn'?t|does not) have( any)?|not having) (any )?(${HARD.source}|${SOFT.source})`, "gi");
const LONG_AGO = /\b(ago|last (year|month)|in (19|20)\d\d|history|previous(ly)?)\b/i;

export function signsIn(text: string): "hard" | "soft" | undefined {
  let t = text.replace(DENIED, " ");
  if (LONG_AGO.test(t)) t = t.replace(/heart attack|\bstroke\b|paralys\w*/gi, " ");
  return HARD.test(t) ? "hard" : SOFT.test(t) ? "soft" : undefined;
}
export const DISTRESS = /\b(suicid\w*|kill (my ?self)|want to die|end my life|don'?t want to live|harm my ?self)\b/i;
export const TOOK_SUGAR = /^(yes,? )?(i )?(have |just )*(took|taken|had|ate|drank)( it| (some |the |3 |three )*(teaspoons? (of )?)?(sugar|glucose|sweets?|juice)( now| water)?)?[.! ]*$|^done[.! ]*$/i;

// "I am doing well", "my readings are normal". The whole message must say so: "fine but dizzy" or "not fine" never counts.
// "fit" here means well ("I am fit and fine"). Seizures are "fits", "a fit" or "fitting", caught above.
const WELL = "(very |quite |really |all |perfectly |absolutely )*(well|fine|good|ok|okay|normal|great|alright|all right|fit)";
const FINE = new RegExp(`^((i am|i'm|im|i feel|my (bp|sugar|health|readings?|numbers?) (is|are)|everything( is|'s)?|it is|it's|all|we are) )?(also )?(doing |feeling |keeping )?${WELL}( now| today| only| thanks| thank you)*$`, "i");
const WARM = /^([\u{1F44D}\u{1F64F}\u{1F60A}\u{1F642}\u{2764}\u{FE0F}\u{1F3FB}-\u{1F3FF}]+|(thanks?|thank you)( so much| very much)?)$/u;
const FILLER = /^(yes|no|hi|hello|thanks|thank you|ok|okay)$/i;
export function saysFine(text: string): boolean {
  const parts = text.split(/[.,!;\n]+|\band\b/i).map(s => plain(s)).filter(Boolean);
  return parts.some(s => FINE.test(s) || WARM.test(s)) && parts.every(s => FINE.test(s) || WARM.test(s) || FILLER.test(s));
}

const THEIRS = /\b(husband|wife|brother|sister|neighbou?r|friend|uncle|aunt\w*|son|daughter|mom|mum|mother|dad|father)\b(?:'?s)?/i;
// Names someone other than this parent. "Mom BP 130/80" is fine when the parent is Mom, or when we cannot tell.
export function someoneElse(text: string, parent: string): boolean {
  const word = text.match(THEIRS)?.[1].toLowerCase(); if (!word) return false;
  const mum = /^(mom|mum|mother)$/, dad = /^(dad|father)$/, p = parent.toLowerCase();
  if (mum.test(word)) return dad.test(p);
  if (dad.test(word)) return mum.test(p);
  return true;
}

// Tablets and doses, so "insulin 10 units" is not read as a sugar of 10. A number right after "sugar" is always kept.
export const MEDICINE = /\b(tablets?|medicines?|medication|dos(e|age)|insulin|pills?|capsules?|metformin|glimepiride|amlodipine|telmisartan)\b/i;
export function withoutDoses(text: string): string {
  const keep = "(?<!\\b(?:sugar|glucose|fasting|pp|fbs|rbs|ppbs)\\D{0,6})";
  let t = text.replace(new RegExp(`${keep}\\b\\d+(\\.\\d+)?(\\/\\d)?\\s*(units?|iu|tablets?|pills?|capsules?|ml)\\b`, "gi"), " ").replace(/\b\d+\s*(years?|yrs?)\b( old)?/gi, " ");
  if (MEDICINE.test(t)) t = t.replace(new RegExp(`${keep}\\b\\d+(\\.\\d+)?\\s*mg\\b(?!\\s*\\/)`, "gi"), " ").replace(/\b(insulin|metformin|glimepiride|amlodipine|telmisartan)\s*\d+(\.\d+)?\b/gi, "$1 ");
  return t;
}
