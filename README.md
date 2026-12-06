# Grounded or not

A small, deterministic checker for support replies. Give it an English policy and an AI answer. It returns a verdict for each claim and quotes the policy wherever it finds support or a direct contradiction. [Try the browser demo](https://pavanbandikatla190-code.github.io/grounded-or-not/).

## Run it

From the repository root with Node.js 22 or newer, run the five examples with one command. The CLI uses only Node built-ins.

```sh
node cli.js
```

To check your own UTF-8 files, run the command below. It prints JSON. Add `--required facts.txt` to check a list of required facts, one per line.

```sh
node cli.js --reference policy.txt --answer reply.txt
```

To run the tests, use `node --test`.

## A mixed answer

**Policy**

“Members can renew a loan online. Members must bring photo ID for collection.”

**Answer**

“Members may renew a loan online and collect tools on Sundays.”

| Claim recovered from the answer | Verdict | Policy evidence |
| --- | --- | --- |
| Members may renew a loan online | Supported | “Members can renew a loan online.” |
| Members may collect tools on Sundays | Unsupported | The policy gives no collection days. |

If the caller marks the photo ID instruction as required, the report also flags it as missing. Supplying the required facts lets the caller decide what this particular reply needed to cover.

## How it works

1. Split both texts into statements. Separate simple coordinated clauses when their subject can be recovered. In the example above, the second claim inherits “Members may.” Keep recognized conditions and ambiguous lists together.
2. Compare the ordered wording after a few explicit normalizations, such as “may” and “can” in permission statements, small number words and digits, and “free of charge” and “free.” This preserves who did what, the units and the conditions.
3. Return **supported** for a match, **contradicted** for an explicit negation or different fixed amount in the same wording, and **unsupported** when the rules cannot establish either. If the policy itself gives conflicting statements, return **unsupported** with both quotes.
4. Check each caller-supplied required fact against the policy first. A verified fact is **covered** or **missing** in the answer. A fact the checker cannot establish from the policy is **unverified**.

The CLI and browser import the same function. [Checker](./checker.js) · [CLI](./cli.js) · [Browser](./demo.js)

```js
import {checkGrounding} from "./checker.js";

const report = checkGrounding("Pickup is free.", "Pickup is not free.");
console.log(report.claims[0]);
// { claim: "Pickup is not free", verdict: "contradicted",
//   reason: "The policy gives the opposite wording or a different fixed value.",
//   evidence: ["Pickup is free."] }
```

## What the tests check

Five original tool-library cases cover a supported paraphrase, an invented booking channel, a mixed answer, contradictions about fees and refunds, and an off-topic reply. Tests assert the verdicts and check that evidence is quoted from the input. Additional checks exercise dropped conditions, reversed actors, inconsistent policies, required facts, and the CLI with real text files. [Examples](./examples.js) · [Tests](./checker.test.js)

## Where it gets things wrong

The rules miss valid paraphrases. For example, with “Pickup is free” as the policy, “We waive the pickup fee” gets **unsupported**. The checker can also miss implications that depend on more than one sentence. It treats newlines as statement boundaries, so a hard-wrapped paragraph may need reflowing. For best results, give it short policy statements with explicit subjects.

With more time, I would evaluate a local textual entailment model on hand-labeled policy and claim pairs, especially paraphrases paired with nearly identical claims that change a condition. I would measure how often it incorrectly marks those changed claims as supported before adopting it.
