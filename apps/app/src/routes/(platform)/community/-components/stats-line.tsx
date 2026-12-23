import { Skeleton } from "#/components/ui/skeleton";
import type { CommunityStatsResponse } from "#/lib/server/community";

interface StatsLineProps {
  stats: CommunityStatsResponse | null;
  loading: boolean;
}

export function StatsLine({ stats, loading }: StatsLineProps) {
  if (loading) return <Skeleton className="h-5 w-64" />;
  if (!stats) return null;

  return (
    <dl aria-label="Community Stats" className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
      {[
        { label: "Posts", value: stats.totalPosts },
        { label: "Comments", value: stats.totalComments },
        { label: "Reactions", value: stats.totalReactions },
      ].map(({ label, value }) => (
        <div className="flex flex-row-reverse gap-1.5" key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
