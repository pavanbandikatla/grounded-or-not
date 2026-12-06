import {readFileSync} from "node:fs";
import {parseArgs} from "node:util";
import {checkGrounding} from "./checker.js";
import {examples} from "./examples.js";

const usage = `Usage:
  node cli.js                                  Run the five examples
  node cli.js --reference FILE --answer FILE   Check two UTF-8 text files
               [--required FILE]                One required fact per line
  node cli.js --help                           Show this help`;

function run() {
  const {values} = parseArgs({options: {
    reference: {type: "string"}, answer: {type: "string"},
    required: {type: "string"}, help: {type: "boolean", short: "h"},
  }});
  if (values.help) return console.log(usage);
  if (process.argv.length === 2) {
    for (const example of examples) {
      const {claims, requirements} = checkGrounding(example.reference, example.answer, example.required);
      console.log("\n" + example.name + "\n  Policy: " + example.reference + "\n  Answer: " + example.answer);
      for (const {claim, verdict, evidence} of claims) {
        console.log("  [" + verdict + "] " + claim);
        for (const quote of evidence) console.log("    Evidence: " + quote);
      }
      for (const {fact, status} of requirements) console.log("  [required / " + status + "] " + fact);
    }
    return;
  }
  if (!values.reference || !values.answer) throw new Error("Supply both --reference and --answer.");
  const read = path => readFileSync(path, "utf8");
  const required = values.required ? read(values.required).split(/\r?\n/).map(s => s.trim()).filter(Boolean) : [];
  const result = checkGrounding(read(values.reference), read(values.answer), required);
  console.log(JSON.stringify(result, null, 2));
}

try {
  run();
} catch (error) {
  console.error(error.message + "\n" + usage);
  process.exitCode = 1;
}
