"use client";
import { Bar, BarChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function ScoreChart({ data, trend = false }: { data: {name:string;score:number}[]; trend?:boolean }) {
  const axes = <><XAxis dataKey="name" tick={{fontSize:11}}/><YAxis domain={[0,100]} width={36}/><Tooltip/></>;
  return <div className="h-56 w-full min-w-0"><ResponsiveContainer width="100%" height="100%">
    {trend ? <LineChart data={data}>{axes}<Line dataKey="score" stroke="currentColor" isAnimationActive={false}/></LineChart>
      : <BarChart data={data}>{axes}<Bar dataKey="score" fill="currentColor" isAnimationActive={false}/></BarChart>}
  </ResponsiveContainer></div>;
}
