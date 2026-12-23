import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon, SearchIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Skeleton } from "#/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { cn } from "#/lib/utils";

export type Sort<Field extends string> = { ascending: boolean; field: Field };

export function useSort<Field extends string>(field: Field) {
  const [sort, setSort] = useState<Sort<Field>>({ ascending: true, field });
  const toggleSort = (next: Field) =>
    setSort((current) => ({ ascending: current.field === next ? !current.ascending : true, field: next }));

  return { sort, toggleSort };
}

/** Frames a table with its filters above it and its paging below it. */
export function TablePanel({
  children,
  footer,
  toolbar,
}: {
  children: ReactNode;
  footer?: ReactNode;
  toolbar?: ReactNode;
}) {
  return (
    <Card className="min-w-0 gap-0 py-0">
      {toolbar && (
        <div className="flex flex-col gap-2 border-b p-3 sm:flex-row sm:flex-wrap sm:items-center md:px-4">
          {toolbar}
        </div>
      )}
      <div className="md:[&_.text-right+:is(td,th):not(.text-right)]:pl-8 [&_:is(td,th)]:px-3 [&_:is(td,th):first-child]:pl-4 md:[&_:is(td,th):first-child]:pl-6 [&_:is(td,th):last-child]:pr-4 md:[&_:is(td,th):last-child]:pr-6 [&_td]:py-3">
        {children}
      </div>
      {footer && <div className="border-t p-3 md:px-4">{footer}</div>}
    </Card>
  );
}

export function SearchField({
  className,
  label,
  onChange,
  value,
}: {
  className?: string;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <div className={cn("relative min-w-0 flex-1 sm:min-w-56", className)}>
      <SearchIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        aria-label={label}
        className="pl-9"
        onChange={(event) => onChange(event.target.value)}
        placeholder={label}
        type="search"
        value={value}
      />
    </div>
  );
}

export function SortableHead<Field extends string>({
  children,
  className,
  field,
  onSort,
  sort,
}: {
  children: ReactNode;
  className?: string;
  field: Field;
  onSort: (field: Field) => void;
  sort: Sort<Field>;
}) {
  const active = sort.field === field;
  const Icon = active ? (sort.ascending ? ArrowUpIcon : ArrowDownIcon) : ChevronsUpDownIcon;

  return (
    <TableHead aria-sort={active ? (sort.ascending ? "ascending" : "descending") : "none"} className={className}>
      <Button className="-mx-2.5" onClick={() => onSort(field)} size="sm" variant="ghost">
        {children}
        <Icon className={cn(!active && "text-muted-foreground")} data-icon="inline-end" />
      </Button>
    </TableHead>
  );
}

export function EmptyRow({ children, columns }: { children: ReactNode; columns: number }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell className="h-40 text-center whitespace-normal text-muted-foreground" colSpan={columns}>
        {children}
      </TableCell>
    </TableRow>
  );
}

/** Holds a table's place while its rows load. */
export function TableSkeleton({ columns, rows = 8 }: { columns: number; rows?: number }) {
  const cells = Array.from({ length: columns });

  return (
    <Table aria-busy aria-label="Loading">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {cells.map((_, index) => (
            <TableCell className={cn(index > 2 && "max-md:hidden")} key={index}>
              <Skeleton className="h-4 w-16" />
            </TableCell>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: rows }).map((_, row) => (
          <TableRow className="hover:bg-transparent" key={row}>
            {cells.map((_, index) => (
              <TableCell className={cn(index > 2 && "max-md:hidden")} key={index}>
                <Skeleton className={cn("h-5", index === 0 ? "w-32" : "w-16")} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
