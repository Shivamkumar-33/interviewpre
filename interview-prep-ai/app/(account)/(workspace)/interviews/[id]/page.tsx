import Practice from "@/src/features/interviews/practice";
import {applicationUser} from "@/src/lib/auth";
import {db} from "@/src/lib/db";
import {notFound} from "next/navigation";
import {z} from "zod";
export default async function Page({params}:PageProps<"/interviews/[id]">) {
  const {id}=await params;
  const account=await applicationUser();
  if (account.status!==200 || !z.uuid().safeParse(id).success) notFound();
  const session=await db.interview.findFirst({where:{id,userId:account.user.id},select:{title:true,answerModes:true}});
  if (!session) notFound();
  return <div className="space-y-5"><h1 className="text-headline-lg">{session.title}</h1><Practice id={id} voice={session.answerModes.includes("VOICE")}/></div>;
}
