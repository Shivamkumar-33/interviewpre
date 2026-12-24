import { SignUp } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

export default async function SignUpPage() {
  if ((await auth()).userId) redirect("/dashboard");
  return <SignUp routing="path" path="/register" fallback={<p role="status">Loading account form…</p>} />;
}
