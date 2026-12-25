import "server-only";
import { z } from "zod";
import { applicationUser } from "@/src/lib/auth";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/src/generated/prisma/client";
import { choices, configuration, sessionFields } from "./config";
import { validQuestion } from "./provider";

let client: PrismaClient | undefined;

export async function bankAccess() {
  const account = await applicationUser();
  if (account.status !== 200) return { status: account.status } as const;
  const admins = (process.env.CLERK_BANK_ADMIN_IDS ?? "").split(",").map(id => id.trim());
  if (!admins.includes(account.clerkId)) return { status: 403 } as const;
  const connectionString = process.env.BANK_ADMIN_DATABASE_URL;
  if (!connectionString) return { status: 503 } as const;
  client ??= new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 1, connectionTimeoutMillis: 10_000 }, { schema: "app_private" }) });
  return { status: 200, bank: client.questionBankItem, authorId: account.user.id } as const;
}

export function bankQuestion(form: URLSearchParams) {
  const config = configuration.safeParse({
    source: "CURATED", sessionMode: "PRACTICE", questionCount: 5,
    topic: form.get("topic"), mode: form.get("mode"), format: form.get("format"),
    difficulty: form.get("difficulty"),
  });
  if (!config.success || config.data.format === "Mixed") return;
  const { formats: [format], mode, topic, difficulty } = sessionFields(config.data);
  const field = (name: string) => form.get(name) || undefined;
  const content = field("content");
  const question = validQuestion({
    content, code: field("code"), language: field("language"),
    referenceAnswer: field("referenceAnswer"), explanation: field("explanation"),
    options: field("options")?.split(/\r?\n/), correctAnswer: field("correctAnswer"),
    metadata: mode === "DEBUGGING" ? { expectedBehavior: content, criteria: ["Meet the task requirements"] } : undefined,
  }, format);
  if (!question) return;
  return {
    mode, topic, difficulty, format, content: question.content, code: question.code ?? null,
    language: question.language ?? null, explanation: question.explanation ?? null,
    referenceAnswer: question.referenceAnswer, options: question.options, correctAnswer: question.correctAnswer,
  };
}

export const bankFormats = [...new Set(Object.values(choices).flat())].filter(format => format !== "Mixed");
export const bankId = z.uuid();
