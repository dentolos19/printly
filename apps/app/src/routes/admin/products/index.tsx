import { createFileRoute, Link } from "@tanstack/react-router";
import { Edit, Eye, EyeOff, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { EmptyRow, SearchField, SortableHead, TablePanel, TableSkeleton, useSort } from "#/components/data-table";
import { Page, PageHeader } from "#/components/page";
import { ProductImage } from "#/components/product-image";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { Switch } from "#/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import type { ProductResponse } from "#/lib/server/product";

type SortField = "name" | "basePrice" | "variants" | "stock" | "createdAt";

const getTotalStock = (product: ProductResponse) =>
  product.variants.reduce((sum, variant) => sum + (variant.inventory?.quantity ?? 0), 0);

export const Route = createFileRoute("/admin/products/")({
  component: ProductsPage,
  head: () => pageHead("Products"),
});

function ProductsPage() {
  const { api } = useServer();
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const { sort, toggleSort } = useSort<SortField>("name");

  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductResponse | null>(null);

  // Form states
  const [formName, setFormName] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formActive, setFormActive] = useState(true);
  const [formSubmitting, setFormSubmitting] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.product.getProducts();
      setProducts(data);
    } catch (error) {
      toast.error("Failed to load products");
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [api.product]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    let result = products;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter((p) => p.name.toLowerCase().includes(query));
    }

    // Status filter
    if (statusFilter === "active") {
      result = result.filter((p) => p.isActive);
    } else if (statusFilter === "inactive") {
      result = result.filter((p) => !p.isActive);
    }

    // Sort
    result = [...result].sort((a, b) => {
      let comparison = 0;

      switch (sort.field) {
        case "name":
          comparison = a.name.localeCompare(b.name);
          break;
        case "basePrice":
          comparison = a.basePrice - b.basePrice;
          break;
        case "variants":
          comparison = a.variants.length - b.variants.length;
          break;
        case "stock":
          comparison = getTotalStock(a) - getTotalStock(b);
          break;
        case "createdAt":
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
      }

      return sort.ascending ? comparison : -comparison;
    });

    return result;
  }, [products, searchQuery, statusFilter, sort]);

  const resetForm = () => {
    setFormName("");
    setFormPrice("");
    setFormActive(true);
  };

  const handleCreate = async () => {
    if (!formName.trim() || !formPrice) {
      toast.error("Please fill in all required fields");
      return;
    }

    const price = parseFloat(formPrice);
    if (isNaN(price) || price <= 0) {
      toast.error("Please enter a valid price greater than 0");
      return;
    }

    setFormSubmitting(true);
    try {
      const newProduct = await api.product.createProduct({
        name: formName.trim(),
        basePrice: price,
        isActive: formActive,
      });
      setProducts((prev) => [...prev, newProduct]);
      toast.success("Product created successfully");
      setCreateDialogOpen(false);
      resetForm();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create product");
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedProduct || !formName.trim() || !formPrice) {
      toast.error("Please fill in all required fields");
      return;
    }

    const price = parseFloat(formPrice);
    if (isNaN(price) || price <= 0) {
      toast.error("Please enter a valid price greater than 0");
      return;
    }

    setFormSubmitting(true);
    try {
      const updatedProduct = await api.product.updateProduct(selectedProduct.id, {
        name: formName.trim(),
        basePrice: price,
        isActive: formActive,
      });
      setProducts((prev) => prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p)));
      toast.success("Product updated successfully");
      setEditDialogOpen(false);
      setSelectedProduct(null);
      resetForm();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update product");
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedProduct) return;

    setFormSubmitting(true);
    try {
      await api.product.deleteProduct(selectedProduct.id);
      setProducts((prev) => prev.filter((p) => p.id !== selectedProduct.id));
      toast.success("Product deleted successfully");
      setDeleteDialogOpen(false);
      setSelectedProduct(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete product");
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleToggleActive = async (product: ProductResponse) => {
    try {
      const updatedProduct = product.isActive
        ? await api.product.deactivateProduct(product.id)
        : await api.product.activateProduct(product.id);
      setProducts((prev) => prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p)));
      toast.success(`Product ${updatedProduct.isActive ? "activated" : "deactivated"} successfully`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update product status");
    }
  };

  const openCreateDialog = () => {
    resetForm();
    setCreateDialogOpen(true);
  };

  const openEditDialog = (product: ProductResponse) => {
    setSelectedProduct(product);
    setFormName(product.name);
    setFormPrice(product.basePrice.toString());
    setFormActive(product.isActive);
    setEditDialogOpen(true);
  };

  const openDeleteDialog = (product: ProductResponse) => {
    setSelectedProduct(product);
    setDeleteDialogOpen(true);
  };

  const editing = editDialogOpen;
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (editing) handleEdit();
    else handleCreate();
  };

  return (
    <Page>
      <PageHeader
        actions={
          <Button onClick={openCreateDialog}>
            <Plus data-icon="inline-start" />
            Add Product
          </Button>
        }
        description="The blank items customers can print on"
        title="Products"
      />

      <TablePanel
        toolbar={
          <>
            <SearchField label="Search products" onChange={setSearchQuery} value={searchQuery} />
            <Select onValueChange={setStatusFilter} value={statusFilter}>
              <SelectTrigger aria-label="Status" className="sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </>
        }
      >
        {loading ? (
          <TableSkeleton columns={6} rows={5} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHead field="name" onSort={toggleSort} sort={sort}>
                  Product
                </SortableHead>
                <SortableHead className="text-right" field="basePrice" onSort={toggleSort} sort={sort}>
                  Base Price
                </SortableHead>
                <SortableHead className="text-right max-md:hidden" field="variants" onSort={toggleSort} sort={sort}>
                  Variants
                </SortableHead>
                <SortableHead className="text-right max-md:hidden" field="stock" onSort={toggleSort} sort={sort}>
                  Stock
                </SortableHead>
                <TableHead className="max-sm:hidden">Status</TableHead>
                <SortableHead className="max-lg:hidden" field="createdAt" onSort={toggleSort} sort={sort}>
                  Created
                </SortableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.length === 0 && (
                <EmptyRow columns={7}>
                  {products.length === 0 ? "No products yet. Add the first one." : "No products match these filters."}
                </EmptyRow>
              )}
              {filteredProducts.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <ProductImage className="size-10 rounded-md" name={product.name} src={product.imageUrl} />
                      <div className="flex min-w-0 flex-col">
                        <Link
                          className="rounded-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                          params={{ id: product.id }}
                          to="/admin/products/$id"
                        >
                          {product.name}
                        </Link>
                        <span className="text-xs text-muted-foreground sm:hidden">
                          {product.isActive ? "Active" : "Inactive"}, {getTotalStock(product)} in stock
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">${product.basePrice.toFixed(2)}</TableCell>
                  <TableCell className="text-right tabular-nums max-md:hidden">{product.variants.length}</TableCell>
                  <TableCell className="text-right tabular-nums max-md:hidden">
                    {getTotalStock(product).toLocaleString()}
                  </TableCell>
                  <TableCell className="max-sm:hidden">
                    <Badge variant={product.isActive ? "secondary" : "outline"}>
                      {product.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground max-lg:hidden">
                    {new Date(product.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-label={`Actions for ${product.name}`} size="icon" variant="ghost">
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuGroup>
                          <DropdownMenuItem asChild>
                            <Link params={{ id: product.id }} to="/admin/products/$id">
                              <Eye />
                              View Details
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(product)}>
                            <Edit />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleToggleActive(product)}>
                            {product.isActive ? <EyeOff /> : <Eye />}
                            {product.isActive ? "Deactivate" : "Activate"}
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuItem onClick={() => openDeleteDialog(product)} variant="destructive">
                            <Trash2 />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TablePanel>

      <Dialog
        onOpenChange={(open) => {
          if (open) return;
          setCreateDialogOpen(false);
          setEditDialogOpen(false);
        }}
        open={createDialogOpen || editDialogOpen}
      >
        <DialogContent>
          <form className="contents" onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Product" : "Add Product"}</DialogTitle>
              <DialogDescription>
                {editing
                  ? "Orders already placed keep the price they were placed at."
                  : "Add its image, 3D model, and variants from the product page afterwards."}
              </DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="name">Name</FieldLabel>
                <Input id="name" onChange={(e) => setFormName(e.target.value)} required value={formName} />
              </Field>
              <Field>
                <FieldLabel htmlFor="price">Base Price ($)</FieldLabel>
                <Input
                  id="price"
                  inputMode="decimal"
                  min="0.01"
                  onChange={(e) => setFormPrice(e.target.value)}
                  placeholder="0.00"
                  required
                  step="0.01"
                  type="number"
                  value={formPrice}
                />
              </Field>
              <Field orientation="horizontal">
                <Switch checked={formActive} id="active" onCheckedChange={setFormActive} />
                <div className="flex flex-col gap-1">
                  <FieldLabel htmlFor="active">Active</FieldLabel>
                  <FieldDescription>Customers can only see and order active products.</FieldDescription>
                </div>
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button
                onClick={() => {
                  setCreateDialogOpen(false);
                  setEditDialogOpen(false);
                }}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button disabled={formSubmitting} type="submit">
                {formSubmitting ? "Saving…" : editing ? "Save Changes" : "Add Product"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        action="Delete Product"
        description={`This deletes "${selectedProduct?.name}" with all of its variants and stock. This cannot be undone.`}
        onConfirm={handleDelete}
        onOpenChange={setDeleteDialogOpen}
        open={deleteDialogOpen}
        title="Delete This Product?"
      />
    </Page>
  );
}
