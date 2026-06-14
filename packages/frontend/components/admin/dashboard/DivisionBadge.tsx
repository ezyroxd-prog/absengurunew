import React from "react";

interface DivisionBadgeProps {
  division?: string;
  className?: string;
}

export const DivisionBadge: React.FC<DivisionBadgeProps> = ({ division = "sd", className = "" }) => {
  let label = division.toUpperCase();
  let classes = "bg-slate-100 text-slate-600 border border-slate-200";

  switch (division.toLowerCase()) {
    case "tk":
      label = "TK";
      classes = "bg-emerald-50 text-emerald-700 border border-emerald-200";
      break;
    case "sd":
      label = "SD";
      classes = "bg-sky-50 text-sky-700 border border-sky-200";
      break;
    case "smp":
      label = "SMP";
      classes = "bg-violet-50 text-violet-700 border border-violet-200";
      break;
    case "sma":
      label = "SMA";
      classes = "bg-amber-50 text-amber-700 border border-amber-200";
      break;
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${classes} ${className}`}>
      {label}
    </span>
  );
};
