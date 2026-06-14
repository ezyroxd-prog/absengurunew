import React from "react";

interface ScoreBadgeProps {
  score: number;
  predicate?: string;
  className?: string;
}

export const ScoreBadge: React.FC<ScoreBadgeProps> = ({ score, predicate = "", className = "" }) => {
  let classes = "bg-slate-50 text-slate-600 border border-slate-200";

  if (score >= 90) {
    classes = "bg-emerald-50 text-emerald-700 border border-emerald-200";
  } else if (score >= 80) {
    classes = "bg-sky-50 text-sky-700 border border-sky-200";
  } else if (score >= 70) {
    classes = "bg-amber-50 text-amber-700 border border-amber-200";
  } else if (score >= 60) {
    classes = "bg-orange-50 text-orange-700 border border-orange-200";
  } else if (score > 0) {
    classes = "bg-rose-50 text-rose-700 border border-rose-200";
  }

  return (
    <div className={`inline-flex flex-col items-end ${className}`}>
      <span className="text-sm font-black font-sans leading-none text-slate-800">{score}</span>
      {predicate && (
        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded mt-1 leading-none ${classes}`}>
          {predicate}
        </span>
      )}
    </div>
  );
};
