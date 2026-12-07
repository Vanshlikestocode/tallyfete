"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// A file chosen on the home page, waiting for the check page. It only ever lives in memory.
let waiting: File | null = null;
export const takeFile = () => { const f = waiting; waiting = null; return f; };

export function useDrop() {
  const [over, setOver] = useState(false), router = useRouter();
  const pick = (f?: File | null) => { if (f) { waiting = f; router.push("/check"); } };
  useEffect(() => {
    const files = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const on = (e: DragEvent) => { if (files(e)) { e.preventDefault(); setOver(true); } };
    const off = (e: DragEvent) => { if (!e.relatedTarget) setOver(false); };
    const drop = (e: DragEvent) => { if (!files(e)) return; e.preventDefault(); setOver(false); const f = e.dataTransfer?.files[0]; if (f) { waiting = f; router.push("/check"); } };
    addEventListener("dragover", on); addEventListener("dragleave", off); addEventListener("drop", drop);
    return () => { removeEventListener("dragover", on); removeEventListener("dragleave", off); removeEventListener("drop", drop); };
  }, [router]);
  return { over, pick };
}
