import { Skeleton } from "#/components/ui/skeleton";

export function ProductsSkeleton() {
  return (
    <div aria-busy className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <div className="flex flex-col gap-3" key={index}>
          <Skeleton className="aspect-square rounded-xl" />
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}
