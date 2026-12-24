import { createFileRoute, Link } from "@tanstack/react-router";
import { ImageIcon, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { EmptyRow, SearchField, SortableHead, TablePanel, TableSkeleton, useSort } from "#/components/data-table";
import { Page, PageHeader } from "#/components/page";
import { ProductImage } from "#/components/product-image";
import { StatGroup } from "#/components/stat-card";
import { Button } from "#/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import { type ProductResponse, ProductSizeLabels } from "#/lib/server/product";
import type { ProductVariantWithProductResponse } from "#/lib/server/variant";
import { ImageDialog } from "#/routes/admin/-components/image-dialog";
import { getStockLevel, StockBadge } from "#/routes/admin/-components/stock-badge";
import { VariantDialog } from "#/routes/admin/-components/variant-dialog";

type SortField = "productName" | "size" | "color" | "stock";

export const Route = createFileRoute("/admin/variants")({
  component: VariantsPage,
  head: () => pageHead("Variants"),
});

function VariantsPage() {
  const { api } = useServer();

  const [variants, setVariants] = useState<ProductVariantWithProductResponse[]>([]);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters and sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [filterProduct, setFilterProduct] = useState<string>("all");
  const [filterSize, setFilterSize] = useState<string>("all");
  const [filterColor, setFilterColor] = useState<string>("all");
  const { sort, toggleSort } = useSort<SortField>("productName");

  const [dialog, setDialog] = useState<"create" | "delete" | "edit" | "image" | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariantWithProductResponse | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [variantsData, productsData] = await Promise.all([api.variant.getVariants(), api.product.getProducts()]);
      setVariants(variantsData);
      setProducts(productsData);
    } catch (error) {
      toast.error("Failed to load data");
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [api.variant, api.product]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filter and sort variants
  const filteredVariants = variants
    .filter((variant) => {
      const matchesSearch = !searchQuery || variant.productName.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesProduct = filterProduct === "all" || variant.productId === filterProduct;

      const matchesSize = filterSize === "all" || variant.size === parseInt(filterSize);

      const matchesColor = filterColor === "all" || variant.color === filterColor;

      return matchesSearch && matchesProduct && matchesSize && matchesColor;
    })
    .sort((a, b) => {
      let comparison = 0;
      switch (sort.field) {
        case "productName":
          comparison = a.productName.localeCompare(b.productName);
          break;
        case "size":
          comparison = a.size - b.size;
          break;
        case "color":
          comparison = a.color.localeCompare(b.color);
          break;
        case "stock":
          comparison = (a.inventory?.quantity ?? 0) - (b.inventory?.quantity ?? 0);
          break;
      }
      return sort.ascending ? comparison : -comparison;
    });

  const openDialog = (dialog: "delete" | "edit" | "image", variant: ProductVariantWithProductResponse) => {
    setSelectedVariant(variant);
    setDialog(dialog);
  };

  const handleDelete = async () => {
    if (!selectedVariant) return;

    try {
      await api.variant.deleteVariant(selectedVariant.id);
      toast.success("Variant deleted");
      loadData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The variant could not be deleted.");
    }
  };

  const colors = [...new Set(variants.map((variant) => variant.color))].sort();
  const selectedName = selectedVariant
    ? `${selectedVariant.productName}, ${selectedVariant.color}, ${ProductSizeLabels[selectedVariant.size]}`
    : "";

  return (
    <Page>
      <PageHeader
        actions={
          <Button onClick={() => setDialog("create")}>
            <Plus data-icon="inline-start" />
            Add Variant
          </Button>
        }
        description="The sizes and colors of every product"
        title="Variants"
      />

      <StatGroup
        loading={loading}
        stats={[
          { label: "Variants", value: variants.length.toLocaleString() },
          { label: "Sizes", value: new Set(variants.map((variant) => variant.size)).size },
          { label: "Colors", value: colors.length },
        ]}
      />

      <TablePanel
        toolbar={
          <>
            <SearchField label="Search by product name" onChange={setSearchQuery} value={searchQuery} />
            <div className="flex flex-wrap gap-2 max-sm:*:flex-1">
              <Select onValueChange={setFilterProduct} value={filterProduct}>
                <SelectTrigger aria-label="Product" className="sm:w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">All Products</SelectItem>
                    {products.map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Select onValueChange={setFilterSize} value={filterSize}>
                <SelectTrigger aria-label="Size" className="sm:w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">All Sizes</SelectItem>
                    {Object.entries(ProductSizeLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Select onValueChange={setFilterColor} value={filterColor}>
                <SelectTrigger aria-label="Color" className="sm:w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">All Colors</SelectItem>
                    {colors.map((color) => (
                      <SelectItem key={color} value={color}>
                        {color}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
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
                <SortableHead className="max-md:hidden" field="color" onSort={toggleSort} sort={sort}>
                  Color
                </SortableHead>
                <SortableHead className="max-md:hidden" field="size" onSort={toggleSort} sort={sort}>
                  Size
                </SortableHead>
                <SortableHead className="text-right" field="stock" onSort={toggleSort} sort={sort}>
                  Stock
                </SortableHead>
                <TableHead className="max-sm:hidden">Status</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredVariants.length === 0 && (
                <EmptyRow columns={6}>
                  {variants.length === 0 ? "No variants yet. Add the first one." : "No variants match these filters."}
                </EmptyRow>
              )}
              {filteredVariants.map((variant) => {
                const stock = variant.inventory?.quantity ?? 0;
                const size = ProductSizeLabels[variant.size];

                return (
                  <TableRow key={variant.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <ProductImage
                          className="size-10 rounded-md"
                          name={`${variant.productName}, ${variant.color}`}
                          src={variant.imageUrl}
                        />
                        <div className="flex min-w-0 flex-col">
                          <Link
                            className="w-fit rounded-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                            params={{ id: variant.productId }}
                            to="/admin/products/$id"
                          >
                            {variant.productName}
                          </Link>
                          <span className="text-xs text-muted-foreground md:hidden">
                            {variant.color}, {size}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-md:hidden">{variant.color}</TableCell>
                    <TableCell className="max-md:hidden">{size}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{stock}</TableCell>
                    <TableCell className="max-sm:hidden">
                      <StockBadge level={getStockLevel(stock, variant.inventory?.reorderLevel ?? 0)} />
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            aria-label={`Actions for ${variant.productName}, ${variant.color}, ${size}`}
                            size="icon"
                            variant="ghost"
                          >
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuGroup>
                            <DropdownMenuItem onClick={() => openDialog("edit", variant)}>
                              <Pencil />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openDialog("image", variant)}>
                              <ImageIcon />
                              {variant.imageUrl ? "Change Image" : "Add Image"}
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                          <DropdownMenuSeparator />
                          <DropdownMenuGroup>
                            <DropdownMenuItem onClick={() => openDialog("delete", variant)} variant="destructive">
                              <Trash2 />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </TablePanel>

      <VariantDialog
        onOpenChange={(open) => setDialog(open ? "create" : null)}
        onSaved={loadData}
        open={dialog === "create"}
        products={products.filter((product) => product.isActive)}
      />
      {selectedVariant && (
        <>
          <VariantDialog
            onOpenChange={(open) => setDialog(open ? "edit" : null)}
            onSaved={loadData}
            open={dialog === "edit"}
            products={[]}
            variant={selectedVariant}
          />
          <ImageDialog
            description={selectedName}
            imageUrl={selectedVariant.imageUrl}
            name={selectedName}
            onOpenChange={(open) => setDialog(open ? "image" : null)}
            onRemove={() => api.variant.removeVariantImage(selectedVariant.id)}
            onSaved={loadData}
            onUpload={(file) => api.variant.uploadVariantImage(selectedVariant.id, file)}
            open={dialog === "image"}
            title="Variant Image"
          />
        </>
      )}
      <ConfirmDialog
        action="Delete Variant"
        description={`This deletes ${selectedName} with its stock and image. This cannot be undone.`}
        onConfirm={handleDelete}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
        open={dialog === "delete"}
        title="Delete This Variant?"
      />
    </Page>
  );
}
