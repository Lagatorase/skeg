// categories belong to the user. These are only a start, every one can be renamed or removed
export const STARTERS = [
  ["food", "Food and drinks", "#f2a65a", "GRABFOOD FOODPANDA DELIVEROO KOUFU KOPITIAM FOOD RESTAURANT CAFE COFFEE STARBUCKS MCDONALD KFC SUBWAY TOAST BAKERY LIHO KOI GONGCHA CHAGEE BUBBLE BURGER PIZZA SUSHI RAMEN NOODLE CANTEEN EATERY KITCHEN DELIFRANCE JOLLIBEE TEA"],
  ["groceries", "Groceries", "#8fcf7f", "NTUC FAIRPRICE SHENG|SIONG COLD|STORAGE GIANT PRIME|SUPERMARKET REDMART DON|DON 7-ELEVEN CHEERS SUPERMARKET MINIMART"],
  ["transport", "Transport", "#6fb7f2", "BUS/MRT SIMPLYGO TRANSITLINK GRAB GOJEK TADA RYDE COMFORT CDG ZIG MRT TAXI ANYWHEEL HELLORIDE ESSO SHELL CALTEX PARKING"],
  ["shopping", "Shopping", "#d99be8", "SHOPEE LAZADA AMAZON UNIQLO DAISO IKEA TAOBAO SHEIN ZALORA CHALLENGER POPULAR MUJI DECATHLON H&M QOO10 TIKTOK CARPOUSELL"],
  ["bills", "Bills and subscriptions", "#f07f7f", "SINGTEL STARHUB M1 SIMBA CIRCLES GIGA SP|SERVICES SP|DIGITAL NETFLIX SPOTIFY APPLE GOOGLE YOUTUBE DISNEY OPENAI ANTHROPIC ADOBE INSURANCE PRUDENTIAL AIA"],
  ["fun", "Going out", "#7fd6c8", "GOLDEN|VILLAGE SHAW CATHAY CINEMA KARAOKE KTV STEAM PLAYSTATION NINTENDO ROBLOX TICKETMASTER SISTIC KLOOK BOWLING ARCADE TIMEZONE"],
  ["health", "Health", "#f2d16b", "GUARDIAN WATSONS UNITY CLINIC DENTAL PHARMACY HOSPITAL POLYCLINIC GYM ACTIVESG FITNESS"],
  ["people", "People", "#a9b4f5", ""],
  ["salary", "Salary", "#8fcf7f", "SALARY PAYROLL WAGES BONUS", "in"],
  ["allowance", "Allowance", "#6fb7f2", "ALLOWANCE BURSARY SCHOLARSHIP", "in"],
  ["gifts", "From people", "#a9b4f5", "", "in"],
  ["refunds", "Refunds and cashback", "#7fd6c8", "REFUND CASHBACK REBATE REVERSAL", "in"],
  ["interest", "Interest", "#f2d16b", "INTEREST DIVIDEND", "in"],
  ["income", "Other money in", "#9aa5a0", "", "in"],
  ["skip", "Not spending", "#6c7672", "", "skip"],
].map(([id, name, colour, words, type = "spend"]) => ({ id, name, colour, type, words: words.split(" ").filter(Boolean).map((w) => w.replace(/\|/g, " ")) }));

// money in used to be one category. This adds the newer ones to data saved before that, once, and keeps everything the person made
export function addIncome(s) {
  if (s.ways || !Array.isArray(s.cats)) return s;
  const old = s.cats.map((c) => (c.id !== "income" ? c : { ...c, name: c.name === "Money in" ? "Other money in" : c.name, words: c.words.join() === "SALARY,INTEREST" ? [] : c.words })), taken = new Set(old.flatMap((c) => [c.id, c.name.toLowerCase()]));
  const fresh = STARTERS.filter((c) => c.type === "in" && !taken.has(c.id) && !taken.has(c.name.toLowerCase())), at = old.findIndex((c) => c.type !== "spend"), cut = at < 0 ? old.length : at;
  return { ...s, ways: true, cats: [...old.slice(0, cut), ...fresh, ...old.slice(cut)] };
}
// an amount that couldn't be read counts as money out until it's filled in
export const wayOf = (t) => (t.amount > 0 ? "in" : "out");

// the part of a description that stays the same each time: no numbers, dates or branch codes
// names of people keep more words, as three would mix up everyone called Tan Wei
const PERSON = /^(?:PAYNOW TRANSFER\s+\d+\s+TO:?|INCOMING PAYNOW.*?FROM:?|PAYNOW\s+(?:TO|FROM):?|(?:SEND|RECEIVE)\s+(?:MONEY|PAYNOW)\s+(?:TO|FROM):?|NETS QR PAYMENT\s+\d+\s+TO:?)\s*/;
// some transfers show only a phone number, so the number stands in for the name. Like everything else it stays on this device
const PHONE = /^(?:(?:SEND|RECEIVE)\s+\p{L}+(?:\s+(?:TO|FROM))?|PAYNOW(?:\s+(?:TO|FROM))?):?\s*(?:\+?65\s?)?(\d{4}\s?\d{4})$/u;
export const shop = (text) => { const t = text.toUpperCase().trim(), phone = PHONE.exec(t)?.[1].replace(/\s/g, ""); if (phone) return phone; const rest = t.replace(PERSON, ""); return rest.replace(/\bOTHR\b.*$/, "")
  .replace(/[^\p{L}&' /-]+/gu, " ").replace(/\b(SINGAPORE|SGP?|PTE|LTD|SI)\b/g, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, rest === t ? 3 : 6).join(" "); };

const safe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), made = new Map();
// whole words only, so TEA doesn't catch STEAM. Longer words win, so GRABFOOD beats GRAB
const has = (text, word) => { let r = made.get(word); if (!r) made.set(word, r = new RegExp(`(^|[^\\p{L}\\p{N}])${safe(word)}($|[^\\p{L}\\p{N}])`, "iu")); return r.test(text); };

// order: what the user chose for this one, own moves, what they chose for this shop, then the words
export function sort(t, { cats, learned }, ownMove) {
  const ok = (id) => cats.some((c) => c.id === id);
  if (t.pick && ok(t.pick)) return { cat: t.pick, why: "you" };
  if (ownMove) return { cat: "skip", why: "own" };
  const s = shop(t.text), way = wayOf(t);
  if (s && ok(learned[`${way}:${s}`])) return { cat: learned[`${way}:${s}`], why: "shop" };
  let best = null;
  for (const c of cats) for (const w of c.words) if (c.type !== (way === "out" ? "in" : "spend") && (!best || w.length > best.w) && has(t.text, w)) best = { w: w.length, cat: c.id };
  if (best) return { cat: best.cat, why: "word" };
  return { cat: null, why: "" };
}

export function teach(learned, t, cat) {
  const s = shop(t.text);
  return s ? { ...learned, [`${wayOf(t)}:${s}`]: cat } : learned;
}
