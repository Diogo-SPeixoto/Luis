import Link from "next/link";
import { BOOKING_STATUSES, BOOKING_STATUS_LABEL, type BookingStatus } from "@/lib/constants";
import { cn } from "@/lib/format";

export function StatusTabs({ base, active }: { base: string; active?: BookingStatus }) {
  const tab = (on: boolean) =>
    cn("shrink-0 rounded-full border px-4 py-2 text-sm font-medium", on ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink");
  return (
    <div className="scrollbar-none mb-5 flex gap-2 overflow-x-auto">
      <Link href={base} className={tab(!active)}>
        Todos
      </Link>
      {BOOKING_STATUSES.map((s) => (
        <Link key={s} href={`${base}?status=${s}`} className={tab(active === s)}>
          {BOOKING_STATUS_LABEL[s]}
        </Link>
      ))}
    </div>
  );
}
