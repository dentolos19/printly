import { Card, CardContent, CardHeader } from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";

interface PostCardSkeletonProps {
  count?: number;
}

export function PostCardSkeleton({ count = 6 }: PostCardSkeletonProps) {
  return (
    <div aria-busy className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {[...Array(count)].map((_, i) => (
        <Card className="gap-4" key={i} size="sm">
          <CardHeader className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
          </CardHeader>
          <Skeleton className="aspect-square w-full rounded-none" />
          <CardContent className="flex flex-col gap-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
