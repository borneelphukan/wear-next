import { Icon } from "@wear-next/ui";

export function StatsCard({
  label,
  value,
  icon,
  colorClass = "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
}: {
  label: string;
  value: string | number;
  icon: string;
  colorClass?: string;
}) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <div className="flex items-center gap-4">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-lg ${colorClass}`}
        >
          <Icon type={icon} className="text-xl" />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
            {label}
          </p>
          <p className="text-2xl font-bold text-dark dark:text-light">
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}
