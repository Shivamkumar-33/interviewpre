import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

export default async function SignInPage() {
  if ((await auth()).userId) redirect("/dashboard");
  return <SignIn routing="path" path="/login" fallback={<p role="status">Loading account form…</p>} />;
}
