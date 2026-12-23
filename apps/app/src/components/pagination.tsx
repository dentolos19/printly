import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "#/components/ui/button";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-2">
      <Button disabled={page === 1} onClick={() => onPageChange(page - 1)} size="sm" variant="outline">
        <ChevronLeftIcon data-icon="inline-start" />
        Previous
      </Button>
      <span className="flex items-center px-2 text-sm text-muted-foreground tabular-nums sm:px-4">
        Page {page} of {totalPages}
      </span>
      <Button disabled={page === totalPages} onClick={() => onPageChange(page + 1)} size="sm" variant="outline">
        Next
        <ChevronRightIcon data-icon="inline-end" />
      </Button>
    </nav>
  );
}
