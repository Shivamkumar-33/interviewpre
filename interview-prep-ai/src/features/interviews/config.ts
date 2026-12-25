import { z } from "zod";

export const sources = ["AI_GENERATED", "CURATED"] as const;
export const modes = ["TECHNICAL", "DEBUGGING"] as const;
export const sessions = ["PRACTICE", "MOCK_INTERVIEW"] as const;
export const topics = ["JavaScript","TypeScript","React","Next.js","Node.js","Python","Java","C++","DSA","DBMS","SQL","Operating Systems","Networking","System Design","HR and Behavioral"] as const;
export function topicsFor(mode: typeof modes[number]) {
  return mode === "DEBUGGING" ? topics.filter(topic => !["HR and Behavioral","System Design","Networking","Operating Systems","DBMS"].includes(topic)) : topics;
}
export const difficulties = ["EASY","MEDIUM","HARD"] as const;
export const counts = [5, 10, 15, 20] as const;
export const durations = [15, 30, 45, 60] as const;
export const choices = {
  TECHNICAL: ["Mixed","MCQ","Written answers","Voice answers"],
  DEBUGGING: ["Mixed","Output prediction","Pseudocode correction","Code completion","Code debugging"],
} as const;
const formats = {
  MCQ: ["MCQ","OPTION"], "Written answers": ["DESCRIPTIVE","TEXT"], "Voice answers": ["DESCRIPTIVE","VOICE"],
  "Output prediction": ["OUTPUT_PREDICTION","TEXT"], "Pseudocode correction": ["PSEUDOCODE_FIX","CODE"],
  "Code completion": ["CODE_COMPLETION","CODE"], "Code debugging": ["CODE_DEBUGGING","CODE"],
} as const;
export const configuration = z.strictObject({
  source: z.enum(sources), mode: z.enum(modes), sessionMode: z.enum(sessions), topic: z.enum(topics),
  format: z.enum(["Mixed", ...Object.keys(formats)]), difficulty: z.enum(difficulties),
  questionCount: z.literal(counts), duration: z.literal(durations).nullable().default(null),
}).superRefine((data, ctx) => {
  if (!topicsFor(data.mode).includes(data.topic))
    ctx.addIssue({ code:"custom", path:["topic"], message:"Choose a topic compatible with the interview mode." });
  if (!(choices[data.mode] as readonly string[]).includes(data.format))
    ctx.addIssue({ code:"custom", path:["format"], message:"Choose a format compatible with the interview mode." });
  if ((data.sessionMode === "MOCK_INTERVIEW") !== (data.duration !== null))
    ctx.addIssue({ code:"custom", path:["duration"], message:"Select a duration only for a mock interview." });
});
export type Configuration = z.infer<typeof configuration>;
export function sessionFields(data: Configuration) {
  const { format, ...fields } = data;
  const selected = (format === "Mixed" ? choices[data.mode].slice(1) : [format]).map(name => formats[name as keyof typeof formats]);
  return { ...fields, title: data.topic + (data.mode === "TECHNICAL" ? " technical interview" : " debugging interview"),
    formats: [...new Set(selected.map(pair => pair[0]))], answerModes: [...new Set(selected.map(pair => pair[1]))] };
}
