// Restrict coordination to constructions where we can recover a standalone claim.
const auxiliary = /^(.*?)\s+(can|cannot|may|must|will|is|are)\b/i;
const finiteVerb = /\b(can|cannot|may|must|will|is|are|has|have|costs?|requires?|offers?|includes?|accepts?)\b/i;
const action = /^(borrow|cancel|collect|exchange|keep|pay|pick up|receive|renew|request|reserve|return|use)\b/i;
const scoped = /\b(if|unless|when|whenever|except|only|before|after|during|while|until|once|provided|either|neither|both|all|each|every|or)\b/i;

function clauses(sentence) {
  const parts = sentence.split(/,?\s+(?:and|but)\s+/i);
  if (parts.length === 1 || scoped.test(sentence)) return [sentence];
  const result = [parts[0]];
  for (const part of parts.slice(1)) {
    const last = result.at(-1);
    const head = last.match(auxiliary);
    if (head && /^(can|cannot|may|must|will|is|are)\b/i.test(part)) {
      result.push(head[1] + " " + part);
    } else if (head && /^(can|may|must|will)$/i.test(head[2]) && action.test(part) &&
               !/\bnot\b/i.test(last) && last.slice(head[0].length).trim().includes(" ")) {
      result.push(head[1] + " " + head[2] + " " + part);
    } else if (finiteVerb.test(last) && finiteVerb.test(part.replace(/^\S+\s*/, ""))) {
      result.push(part);
    } else {
      // Splitting "shipping and handling" would manufacture two claims.
      return [sentence];
    }
  }
  return result;
}

function statements(text) {
  return text.replace(/^\s*(?:[-*•]|\d+[.)])[^\S\n]+/gm, "")
    .split(/(?<=[.!?])\s+|[;\r\n]+/u).map(line => line.trim())
    .filter(line => line && !line.endsWith("?"));
}

const digits = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
function normalize(text) {
  return text.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'")
    .replace(/[.!]+$/, "").replace(/\s+/g, " ").trim()
    .replace(/\b(can't|cannot)\b/g, "can not")
    .replace(/\b(is|are|must|will)n't\b/g, "$1 not").replace(/\bwon't\b/g, "will not")
    .replace(/\bmay\b/g, "can")
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g, word => digits.indexOf(word))
    .replace(/^there is no charge for (.+)$/, "$1 is free")
    .replace(/\bfree of charge\b/g, "free")
    .replace(/\bphoto identification\b/g, "photo id");
}

function entries(text) {
  return statements(text).flatMap(quote => {
    const body = quote.replace(/[.!]+$/, "");
    return clauses(body).filter(Boolean).map(claim => ({claim, key: normalize(claim), quote}));
  });
}

// Different numbers directly conflict only on the same fixed value and unit.
// For example, two different upper bounds might both be true.
const fixedValue = /^(.+?\s(?:is|are|costs?|lasts?)\s)([$€£]?)(\d+(?:\.\d+)?)(\s[a-z]+)?$/;
function contradicts(a, b) {
  const negation = /\b(can|must|will|is|are) not /;
  if ((negation.test(a) && a.replace(negation, "$1 ") === b) ||
      (negation.test(b) && b.replace(negation, "$1 ") === a)) return true;
  const x = a.match(fixedValue);
  const y = b.match(fixedValue);
  return Boolean(x && y && x[1] === y[1] && x[2] === y[2] && x[4] === y[4] &&
    Number(x[3]) !== Number(y[3]));
}

function judge(item, policy) {
  const matches = policy.filter(rule => item.key === rule.key);
  const conflicts = policy.filter(rule => contradicts(item.key, rule.key));
  const evidence = [...new Set([...matches, ...conflicts].map(rule => rule.quote))];
  const claim = item.claim;
  if (matches.length && conflicts.length) {
    return {claim, verdict: "unsupported", reason: "The reference gives conflicting evidence.", evidence};
  }
  if (matches.length) {
    return {claim, verdict: "supported", reason: "The wording matches a policy claim after normalization.", evidence};
  }
  if (conflicts.length) {
    return {claim, verdict: "contradicted", reason: "The policy gives the opposite wording or a different fixed value.", evidence};
  }
  return {claim, verdict: "unsupported", reason: "The checker found insufficient evidence in the reference.", evidence};
}

function readEntries(text, field) {
  if (typeof text !== "string") throw new TypeError(field + " must be text.");
  const result = entries(text);
  if (!result.length) throw new Error(field + " must contain at least one statement.");
  return result;
}

/** Compare English policy statements. Required facts are supplied by the caller. */
export function checkGrounding(reference, answer, requiredFacts = []) {
  const policy = readEntries(reference, "Reference");
  const assertions = readEntries(answer, "Answer");
  const claims = assertions.map(item => judge(item, policy));
  if (!Array.isArray(requiredFacts)) throw new TypeError("Required facts must be an array.");
  const requirements = requiredFacts.map(fact => {
    const items = readEntries(fact, "Required fact");
    if (items.length !== 1) throw new Error("Supply one claim per required fact.");
    const item = items[0];
    let status = "unverified";
    if (judge(item, policy).verdict === "supported") {
      status = judge(item, assertions).verdict === "supported" ? "covered" : "missing";
    }
    return {fact, status};
  });
  return {claims, requirements};
}
