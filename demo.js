import {checkGrounding} from "./checker.js";
import {examples} from "./examples.js";

const byId = id => document.getElementById(id);
const form = byId("checker");
const picker = byId("example");
const make = (tag, text, css) => {
  const el = document.createElement(tag);
  el.textContent = text;
  if (css) el.className = css;
  return el;
};
const badge = value => make("span", value[0].toUpperCase() + value.slice(1), "tag " + value);

function update() {
  byId("claims").replaceChildren();
  byId("facts").replaceChildren();
  byId("coverage").hidden = true;
  byId("error").hidden = true;
  byId("count").textContent = "";
  byId("status").textContent = "";
  try {
    const required = byId("required").value.split("\n").map(line => line.trim()).filter(Boolean);
    const {claims, requirements} = checkGrounding(byId("reference").value, byId("answer").value, required);
    for (const {claim, verdict, evidence, reason} of claims) {
      const row = document.createElement("li");
      row.append(badge(verdict), make("p", claim, "claim"));
      if (!evidence.length || verdict === "unsupported") row.append(make("p", reason, "explanation"));
      for (const quote of evidence) row.append(make("blockquote", "“" + quote + "”"));
      byId("claims").append(row);
    }
    for (const {fact, status} of requirements) {
      const row = document.createElement("li");
      row.append(badge(status), fact);
      byId("facts").append(row);
    }
    byId("coverage").hidden = requirements.length === 0;
    byId("count").textContent = claims.length + (claims.length === 1 ? " claim" : " claims");
    byId("status").textContent = "Checked " + byId("count").textContent + ".";
  } catch (error) {
    byId("error").hidden = false;
    byId("error").textContent = error.message;
  }
}

function loadExample() {
  const example = examples.find(item => item.name === picker.value);
  if (!example) return;
  byId("reference").value = example.reference;
  byId("answer").value = example.answer;
  byId("required").value = example.required.join("\n");
  byId("required-panel").open = example.required.length > 0;
  update();
}

for (const {name} of examples) picker.add(new Option(name, name));
const custom = new Option("Custom", "");
custom.disabled = true;
picker.add(custom);
picker.value = "Mixed";
picker.addEventListener("change", loadExample);
form.addEventListener("input", event => {
  if (event.target.tagName === "TEXTAREA") {
    picker.value = "";
    byId("claims").replaceChildren(make("li", "Check the edited answer to see its verdicts."));
    byId("count").textContent = "";
    byId("coverage").hidden = true;
    byId("error").hidden = true;
  }
});
form.addEventListener("submit", event => { event.preventDefault(); update(); });
loadExample();
