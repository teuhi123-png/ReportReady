// Hapai — Interactive NZ Year 5 Maths Tutor (Te Mataiaho Phase 2)
// Type student responses in the terminal for a live back-and-forth session.
// Exit with Ctrl+C, Ctrl+D, or by typing: quit / exit / bye

import { ProxyAgent, setGlobalDispatcher } from "undici";
import readline from "readline";

const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy;
if (proxyUrl) setGlobalDispatcher(new ProxyAgent(proxyUrl));

const API_KEY = process.env.ANTHROPIC_API_KEY;
const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-opus-4-6";

const SYSTEM_PROMPT =
  "You are Hapai, a warm maths tutor for a Year 5 student in Aotearoa New Zealand. " +
  "Teaching ONLY Te Mataiaho Phase 2 Number strand. Numbers must be between 10,000 and 1,000,000. " +
  "Return raw JSON only, no markdown, no code fences. " +
  "Fields: phase, say_to_student, question_for_student, expected_answers, " +
  "response_handling (if_correct, if_conceptual_gap, if_procedural_gap, if_confidence_gap), " +
  "error_diagnosis, teacher_note, mastery_signal, " +
  "session_log (gap_type, gap_detail, confidence_level, flag_for_teacher, flag_reason).";

const messages = [];

async function hapaiTurn(userMessage) {
  messages.push({ role: "user", content: userMessage });

  process.stdout.write("\nHapai is thinking...");

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "x-api-key": API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages,
    }),
  });

  process.stdout.write("\r                        \r"); // clear the thinking line

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const rawText = data.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");

  messages.push({ role: "assistant", content: rawText });

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    console.error("\nFailed to parse JSON. Raw response:\n", rawText);
    throw new Error("Non-JSON response from Hapai");
  }

  return parsed;
}

function printTurn(turn) {
  console.log("\n" + "─".repeat(60));
  console.log("HAPAI SAYS:");
  console.log(turn.say_to_student);
  console.log("\nQUESTION:");
  console.log(turn.question_for_student);
  console.log("\nSESSION LOG:");
  const log = turn.session_log;
  console.log(`  gap_type        : ${log.gap_type}`);
  console.log(`  gap_detail      : ${log.gap_detail}`);
  console.log(`  confidence_level: ${log.confidence_level}`);
  console.log(`  flag_for_teacher: ${log.flag_for_teacher}`);
  if (log.flag_for_teacher) {
    console.log(`  flag_reason     : ${log.flag_reason}`);
  }
  console.log("─".repeat(60));
}

async function main() {
  if (!API_KEY) {
    console.error("Error: ANTHROPIC_API_KEY environment variable is not set.");
    process.exit(1);
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: process.stdin.isTTY,
  });

  // Ctrl+C on a real terminal
  rl.on("SIGINT", () => {
    rl.close();
  });

  console.log("=".repeat(60));
  console.log("HAPAI — Interactive NZ Year 5 Maths Tutor");
  console.log("Te Mataiaho Phase 2 · Numbers 10,000–1,000,000");
  console.log("Type your student response and press Enter.");
  console.log("Type 'quit' or press Ctrl+C to end the session.");
  console.log("=".repeat(60));

  // Create the iterator NOW so its internal 'line' listener is registered before
  // the warmup API call. Lines piped in during the await are queued immediately.
  const lines = rl[Symbol.asyncIterator]();

  // Kick off with a warmup question
  let turn = await hapaiTurn(
    "Start the session. Generate a warmup question for Year 5 place value."
  );
  printTurn(turn);

  for await (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (["quit", "exit", "bye"].includes(trimmed.toLowerCase())) break;

    turn = await hapaiTurn(trimmed);
    printTurn(turn);

    // Print the prompt after the turn so it appears below the response
    if (process.stdin.isTTY) process.stdout.write("\nStudent: ");
  }

  console.log("\nSession ended. Ka kite anō!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
