// Original, fictional support policies. Expectations are kept in the tests.
export const examples = [
  {
    name: "Supported",
    reference: "Members can borrow a drill for 7 days. There is no charge for tool pickup.",
    answer: "Members may borrow a drill for seven days. Tool pickup is free.",
    required: [],
  },
  {
    name: "Unsupported",
    reference: "Members can reserve a drill at the counter.",
    answer: "Members can reserve a drill online.",
    required: [],
  },
  {
    name: "Mixed",
    reference: "Members can renew a loan online. Members must bring photo ID for collection.",
    answer: "Members may renew a loan online and collect tools on Sundays.",
    required: ["Members must bring photo identification for collection."],
  },
  {
    name: "Contradiction",
    reference: "The replacement fee is $15. Lost tool deposits are not refundable.",
    answer: "The replacement fee is $50. Lost tool deposits are refundable.",
    required: [],
  },
  {
    name: "Off topic",
    reference: "Tool lockers are open on Saturdays.",
    answer: "The cafe serves breakfast.",
    required: [],
  },
];
