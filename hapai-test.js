// Hapai — NZ Year 5 Maths Tutor (Te Mataiaho Phase 2)
// Configures Node.js undici to use the environment proxy (HTTPS_PROXY / https_proxy)
// so it can reach api.anthropic.com from inside this container environment.

import { ProxyAgent, setGlobalDispatcher } from "undici";

const proxyUrl = process.env.HTTPS_PROXY || process.env.https_proxy;
if (proxyUrl) {
  setGlobalDispatcher(new ProxyAgent(proxyUrl));
}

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
    console.error("Failed to parse JSON. Raw response:\n", rawText);
    throw new Error("Non-JSON response from Hapai");
  }

  return parsed;
}

async function main() {
  if (!API_KEY) {
    console.error("Error: ANTHROPIC_API_KEY environment variable is not set.");
    process.exit(1);
  }

  console.log("=".repeat(60));
  console.log("HAPAI — NZ Year 5 Maths Tutor (Te Mataiaho Phase 2)");
  console.log("=".repeat(60));

  // Turn 1 — Generate the warmup phase for Year 5 place value
  console.log("\n--- TURN 1: Warmup ---");
  const turn1 = await hapaiTurn(
    "Generate the warmup phase for Year 5 place value. Start with a question."
  );
  console.log("\nSay to student:");
  console.log(" ", turn1.say_to_student);
  console.log("\nQuestion for student:");
  console.log(" ", turn1.question_for_student);
  console.log("\nSession log:");
  console.log(JSON.stringify(turn1.session_log, null, 2));

  // Turn 2 — Student answers "five hundreds"
  console.log("\n--- TURN 2: Student answers 'five hundreds' ---");
  const turn2 = await hapaiTurn("five hundreds");
  console.log("\nSay to student:");
  console.log(" ", turn2.say_to_student);
  console.log("\nQuestion for student:");
  console.log(" ", turn2.question_for_student);
  console.log("\nSession log:");
  console.log(JSON.stringify(turn2.session_log, null, 2));

  // Turn 3 — Student answers "I don't know"
  console.log("\n--- TURN 3: Student answers 'I don\\'t know' ---");
  const turn3 = await hapaiTurn("I don't know");
  console.log("\nSay to student:");
  console.log(" ", turn3.say_to_student);
  console.log("\nQuestion for student:");
  console.log(" ", turn3.question_for_student);
  console.log("\nSession log:");
  console.log(JSON.stringify(turn3.session_log, null, 2));

  console.log("\n" + "=".repeat(60));
  console.log("Session complete.");
  console.log("=".repeat(60));
}

main().catch(console.error);
