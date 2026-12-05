"use client";

import { useState } from "react";
import { CARD_CONDITIONS, GRADERS, GRADES, joinCondition, parseGraded, splitCondition } from "@/lib/conditions";

type Mode = "raw" | "graded" | "other";

function initial(value: string) {
  const graded = parseGraded(value);
  if (graded) return { mode: "graded" as Mode, grade: "Mint", finish: "", company: graded.company, score: graded.grade || "10", other: "" };
  const s = splitCondition(value);
  if (!value || (CARD_CONDITIONS as readonly string[]).includes(s.grade)) {
    return { mode: "raw" as Mode, grade: s.grade || "Mint", finish: s.finish, company: "PSA", score: "10", other: "" };
  }
  return { mode: "other" as Mode, grade: "Mint", finish: "", company: "PSA", score: "10", other: value };
}

/**
 * Condition for the Sheet. Raw cards: Mint / Lightly Played / Heavily Played (+ optional finish).
 * Graded: company and grade, saved as "PSA 10". Other: free text for sealed and coins.
 */
export function ConditionField({ defaultValue = "", className }: { defaultValue?: string; className: string }) {
  const [st, setSt] = useState(() => initial(defaultValue));
  const set = (patch: Partial<typeof st>) => setSt((s) => ({ ...s, ...patch }));
  const value =
    st.mode === "raw" ? joinCondition(st.grade, st.finish) : st.mode === "graded" ? `${st.company} ${st.score}` : st.other.trim();
  const tab = (m: Mode, label: string) => (
    <button
      type="button"
      onClick={() => set({ mode: m })}
      aria-pressed={st.mode === m}
      className={`flex-1 rounded-full border px-3 py-1.5 text-sm ${st.mode === m ? "border-brand text-brand" : "border-border text-muted"}`}
    >
      {label}
    </button>
  );
  return (
    <div className="space-y-2">
      <input type="hidden" name="condition" value={value} />
      <div className="flex gap-2" role="group" aria-label="Raw or graded">
        {tab("raw", "Raw")}
        {tab("graded", "Graded")}
        {tab("other", "Other")}
      </div>
      {st.mode === "raw" && (
        <>
          <select value={st.grade} onChange={(e) => set({ grade: e.target.value })} className={className} aria-label="Condition">
            {CARD_CONDITIONS.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input value={st.finish} onChange={(e) => set({ finish: e.target.value })} className={className} placeholder="Finish (optional): Holofoil, Reverse Holo" aria-label="Finish" />
        </>
      )}
      {st.mode === "graded" && (
        <div className="grid grid-cols-2 gap-2">
          <select value={st.company} onChange={(e) => set({ company: e.target.value })} className={className} aria-label="Grading company">
            {GRADERS.map((g) => <option key={g}>{g}</option>)}
          </select>
          <select value={st.score} onChange={(e) => set({ score: e.target.value })} className={className} aria-label="Grade">
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
      )}
      {st.mode === "other" && (
        <input value={st.other} onChange={(e) => set({ other: e.target.value })} className={className} placeholder="Sealed, UNC, Proof…" aria-label="Condition (type it)" />
      )}
    </div>
  );
}
