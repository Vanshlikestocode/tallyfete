import type { Metadata } from "next";
import { Checker } from "@/components/checker";
export const metadata: Metadata = { title: "Check accounts" };
export default function Page() { return <Checker />; }
