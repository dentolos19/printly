import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Box, Layers, PackageX, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { EmptyRow, SearchField, SortableHead, TablePanel, TableSkeleton, useSort } from "#/components/data-table";
import { Page, PageHeader } from "#/components/page";
import { StatGroup } from "#/components/stat-card";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import type { InventoryWithVariantResponse, TotalStockResponse } from "#/lib/server/inventory";
import { ProductSizeLabels } from "#/lib/server/product";
import { getStockLevel, StockBadge } from "#/routes/admin/-components/stock-badge";
import { StockDialog } from "#/routes/admin/-components/stock-dialog";

type SortField = "productName" | "quantity" | "reorderLevel";

const filters = { all: "All Items", "low-stock": "Low Stock", "out-of-stock": "Out of Stock" };
type StockFilter = keyof typeof filters;

export const Route = createFileRoute("/admin/inventory")({
  validateSearch: (search: Record<string, unknown>): { filter?: StockFilter } => ({
    filter: search.filter === "low-stock" || search.filter === "out-of-stock" ? search.filter : undefined,
  }),
  component: InventoryPage,
  head: () => pageHead("Inventory"),
});

function InventoryPage() {
  const { api } = useServer();
  const navigate = Route.useNavigate();
  const { filter = "all" } = Route.useSearch();

  const [inventory, setInventory] = useState<InventoryWithVariantResponse[]>([]);
  const [totalStockData, setTotalStockData] = useState<TotalStockResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters and sorting
  const [searchQuery, setSearchQuery] = useState("");
  const { sort, toggleSort } = useSort<SortField>("productName");

  // Dialog states
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedInventory, setSelectedInventory] = useState<InventoryWithVariantResponse | null>(null);

  // Form states
  const [adjustAmount, setAdjustAmount] = useState("");
  const [formSubmitting, setFormSubmitting] = useState(false);

  const loadInventory = useCallback(async () => {
    try {
      const [allInventory, totalData] = await Promise.all([
        api.inventory.getAllInventory(),
        api.inventory.getTotalStock(),
      ]);
      setInventory(allInventory);
      setTotalStockData(totalData);
    } catch (error) {
      toast.error("Failed to load inventory data");
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [api.inventory]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  // Filter and sort inventory
  const filteredInventory = inventory
    .filter((item) => {
      // Search filter
      const matchesSearch = !searchQuery || item.productName.toLowerCase().includes(searchQuery.toLowerCase());

      const level = getStockLevel(item.quantity, item.reorderLevel);
      const matchesStockFilter = filter === "all" || level === "out" || (filter === "low-stock" && level === "low");

      return matchesSearch && matchesStockFilter;
    })
    .sort((a, b) => {
      let comparison = 0;
      switch (sort.field) {
        case "productName":
          comparison = a.productName.localeCompare(b.productName);
          break;
        case "quantity":
          comparison = a.quantity - b.quantity;
          break;
        case "reorderLevel":
          comparison = a.reorderLevel - b.reorderLevel;
          break;
      }
      return sort.ascending ? comparison : -comparison;
    });

  const openAdjustDialog = (item: InventoryWithVariantResponse) => {
    setSelectedInventory(item);
    setAdjustAmount("");
    setAdjustDialogOpen(true);
  };

  const openEditDialog = (item: InventoryWithVariantResponse) => {
    setSelectedInventory(item);
    setEditDialogOpen(true);
  };

  const handleAdjust = async () => {
    if (!selectedInventory) return;

    const amount = parseInt(adjustAmount);
    if (isNaN(amount) || amount === 0) {
      toast.error("Please enter a valid adjustment amount");
      return;
    }

    setFormSubmitting(true);
    try {
      await api.inventory.adjustInventory(selectedInventory.variantId, {
        adjustment: amount,
      });
      toast.success(`Stock ${amount > 0 ? "increased" : "decreased"} by ${Math.abs(amount)}`);
      setAdjustDialogOpen(false);
      setSelectedInventory(null);
      loadInventory();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to adjust inventory");
    } finally {
      setFormSubmitting(false);
    }
  };

  const adjustment = parseInt(adjustAmount);
  const adjustedStock = (selectedInventory?.quantity ?? 0) + (Number.isNaN(adjustment) ? 0 : adjustment);
  const selectedName = selectedInventory
    ? `${selectedInventory.productName}, ${selectedInventory.color}, ${ProductSizeLabels[selectedInventory.size]}`
    : "";

  return (
    <Page>
      <PageHeader
        actions={
          <Button onClick={loadInventory} variant="outline">
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
        }
        description="Stock for every size and color"
        title="Inventory"
      />

      <StatGroup
        loading={loading}
        stats={[
          {
            icon: Box,
            label: "Total Stock",
            note: "Items in inventory",
            value: (totalStockData?.totalStock ?? 0).toLocaleString(),
          },
          { icon: Layers, label: "Total Variants", note: "Sizes and colors", value: inventory.length.toLocaleString() },
          {
            href: "/admin/inventory?filter=low-stock",
            icon: AlertTriangle,
            label: "Low Stock",
            note: "At or below reorder level",
            value: (totalStockData?.lowStockCount ?? 0).toLocaleString(),
          },
          {
            href: "/admin/inventory?filter=out-of-stock",
            icon: PackageX,
            label: "Out of Stock",
            note: "None left",
            value: (totalStockData?.outOfStockCount ?? 0).toLocaleString(),
          },
        ]}
      />

      <TablePanel
        toolbar={
          <>
            <SearchField label="Search by product name" onChange={setSearchQuery} value={searchQuery} />
            <Select
              onValueChange={(value) =>
                navigate({
                  replace: true,
                  search: { filter: value === "all" ? undefined : (value as StockFilter) },
                })
              }
              value={filter}
            >
              <SelectTrigger aria-label="Stock Level" className="sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {Object.entries(filters).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </>
        }
      >
        {loading ? (
          <TableSkeleton columns={6} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHead field="productName" onSort={toggleSort} sort={sort}>
                  Product
                </SortableHead>
                <SortableHead className="text-right" field="quantity" onSort={toggleSort} sort={sort}>
                  Quantity
                </SortableHead>
                <SortableHead className="text-right max-md:hidden" field="reorderLevel" onSort={toggleSort} sort={sort}>
                  Reorder Level
                </SortableHead>
                <TableHead className="max-sm:hidden">Status</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredInventory.length === 0 && <EmptyRow columns={5}>No items match these filters.</EmptyRow>}
              {filteredInventory.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <Link
                        className="w-fit rounded-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                        params={{ id: item.productId }}
                        to="/admin/products/$id"
                      >
                        {item.productName}
                      </Link>
                      <span className="text-muted-foreground">
                        {item.color}, {ProductSizeLabels[item.size]}
                      </span>
                      <span className="mt-1 sm:hidden">
                        <StockBadge level={getStockLevel(item.quantity, item.reorderLevel)} />
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{item.quantity}</TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums max-md:hidden">
                    {item.reorderLevel}
                  </TableCell>
                  <TableCell className="max-sm:hidden">
                    <StockBadge level={getStockLevel(item.quantity, item.reorderLevel)} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1 max-sm:flex-col max-sm:items-end">
                      <Button onClick={() => openAdjustDialog(item)} size="sm" variant="outline">
                        Adjust
                      </Button>
                      <Button onClick={() => openEditDialog(item)} size="sm" variant="ghost">
                        Edit
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TablePanel>

      <Dialog onOpenChange={setAdjustDialogOpen} open={adjustDialogOpen}>
        <DialogContent>
          <form
            className="contents"
            onSubmit={(event) => {
              event.preventDefault();
              handleAdjust();
            }}
          >
            <DialogHeader>
              <DialogTitle>Adjust Stock</DialogTitle>
              <DialogDescription>{selectedName}</DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="adjust-amount">Change By</FieldLabel>
                <Input
                  autoFocus
                  id="adjust-amount"
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  placeholder="10 or -5"
                  required
                  step="1"
                  type="number"
                  value={adjustAmount}
                />
                <FieldDescription>Use a negative number to remove stock.</FieldDescription>
              </Field>
              <dl
                aria-live="polite"
                className="flex justify-between gap-4 rounded-lg bg-muted p-3 text-sm tabular-nums"
              >
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Now</dt>
                  <dd className="font-medium">{selectedInventory?.quantity ?? 0}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">After</dt>
                  <dd className="font-medium">{adjustedStock < 0 ? "Not enough stock" : adjustedStock}</dd>
                </div>
              </dl>
            </FieldGroup>
            <DialogFooter>
              <Button onClick={() => setAdjustDialogOpen(false)} type="button" variant="outline">
                Cancel
              </Button>
              <Button disabled={formSubmitting || !adjustment || adjustedStock < 0} type="submit">
                {formSubmitting ? "Adjusting…" : "Adjust Stock"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {selectedInventory && (
        <StockDialog
          description={selectedName}
          inventory={selectedInventory}
          onOpenChange={setEditDialogOpen}
          onSaved={loadInventory}
          open={editDialogOpen}
          variantId={selectedInventory.variantId}
        />
      )}
    </Page>
  );
}
