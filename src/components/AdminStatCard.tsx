import type { ReactNode } from "react";

export const adminColors = [
  "bg-[#DFEEE4] text-[#20583B]",
  "bg-[#E6ECD8] text-[#4A632D]",
  "bg-[#FFF0D3] text-[#80540F]",
  "bg-[#FBE0EB] text-[#873654]",
  "bg-[#DCD7F3] text-[#594780]",
  "bg-[#FBE0DC] text-[#913D35]",
  "bg-[#E8EDFA] text-[#3455A4]",
  "bg-[#D7EDE4] text-[#246357]",
];

export default function AdminStatCard({
  title,
  value,
  tone = 0,
  icon,
}: {
  title: string;
  value: ReactNode;
  tone?: number;
  icon?: ReactNode;
}) {
  return (
    <article className="min-w-0 rounded-xl border border-[#173C31]/15 bg-[#BFE5CE] p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-[#53675B]">{title}</p>
        <span
          className={
            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg " +
            (adminColors[tone] ?? adminColors[0])
          }
        >
          {icon ?? (
            <span
              className="h-2.5 w-2.5 rounded-full bg-current"
              aria-hidden="true"
            />
          )}
        </span>
      </div>
      <p className="mt-3 break-words text-2xl font-bold tracking-tight text-[#173C31] tabular-nums">
        {value}
      </p>
    </article>
  );
}
