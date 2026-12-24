import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BoxIcon, ImageIcon, MoreHorizontalIcon, PackageIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "#/components/confirm-dialog";
import { EmptyRow, TablePanel, TableSkeleton } from "#/components/data-table";
import { Page, PageHeader } from "#/components/page";
import { ProductImage } from "#/components/product-image";
import { StatGroup } from "#/components/stat-card";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent } from "#/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Skeleton } from "#/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { useServer } from "#/lib/providers/server";
import { pageHead } from "#/lib/seo";
import type { PrintAreaResponse } from "#/lib/server/print-area";
import { type ProductResponse, ProductSizeLabels, type ProductVariantResponse } from "#/lib/server/product";
import { ImageDialog } from "#/routes/admin/-components/image-dialog";
import { ModelDialog } from "#/routes/admin/-components/model-dialog";
import { PrintAreaDialog } from "#/routes/admin/-components/print-area-dialog";
import { getStockLevel, StockBadge } from "#/routes/admin/-components/stock-badge";
import { StockDialog } from "#/routes/admin/-components/stock-dialog";
import { VariantDialog } from "#/routes/admin/-components/variant-dialog";

export const Route = createFileRoute("/admin/products/$id")({
  component: ProductDetailPage,
  head: () => pageHead("Manage Product"),
});

type DialogName =
  | "area-create"
  | "area-delete"
  | "area-edit"
  | "image"
  | "model"
  | "variant-create"
  | "variant-delete"
  | "variant-edit"
  | "variant-image"
  | "variant-stock";

function ProductDetailPage() {
  const navigate = useNavigate();
  const { api } = useServer();
  const productId = Route.useParams().id;

  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [printAreas, setPrintAreas] = useState<PrintAreaResponse[] | null>(null);
  const [product, setProduct] = useState<ProductResponse | null>(null);
  const [savingAreas, setSavingAreas] = useState(false);
  const [selectedArea, setSelectedArea] = useState<PrintAreaResponse | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariantResponse | null>(null);

  const loadProduct = useCallback(async () => {
    try {
      setProduct(await api.product.getProduct(productId));
    } catch (error) {
      toast.error("The product could not be loaded.");
      console.error(error);
      navigate({ to: "/admin/products" });
    }
  }, [api.product, productId, navigate]);

  const loadPrintAreas = useCallback(async () => {
    try {
      setPrintAreas(await api.printArea.getByProduct(productId));
    } catch (error) {
      setPrintAreas([]);
      toast.error("The print areas could not be loaded.");
      console.error(error);
    }
  }, [api.printArea, productId]);

  useEffect(() => {
    loadProduct();
    loadPrintAreas();
  }, [loadProduct, loadPrintAreas]);

  const loadAll = () => {
    loadProduct();
    loadPrintAreas();
  };

  const addDefaultPrintAreas = async () => {
    setSavingAreas(true);
    try {
      await api.printArea.bulkCreatePrintAreas({
        productId,
        printAreas: [
          { areaId: "front", name: "Front", rayDirection: [0, 0, 1], displayOrder: 0 },
          { areaId: "back", name: "Back", rayDirection: [0, 0, -1], displayOrder: 1 },
        ],
      });
      toast.success("Front and back added");
      loadPrintAreas();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The print areas could not be added.");
    } finally {
      setSavingAreas(false);
    }
  };

  const deletePrintArea = async () => {
    if (!selectedArea) return;
    try {
      await api.printArea.deletePrintArea(selectedArea.id);
      toast.success("Print area deleted");
      loadPrintAreas();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The print area could not be deleted.");
    }
  };

  const deleteVariant = async () => {
    if (!selectedVariant) return;
    try {
      await api.variant.deleteVariant(selectedVariant.id);
      toast.success("Variant deleted");
      loadProduct();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The variant could not be deleted.");
    }
  };

  const goBack = () => navigate({ to: "/admin/products" });
  const openArea = (name: DialogName, area: PrintAreaResponse) => {
    setSelectedArea(area);
    setDialog(name);
  };
  const openVariant = (name: DialogName, variant: ProductVariantResponse) => {
    setSelectedVariant(variant);
    setDialog(name);
  };
  const dialogProps = (name: DialogName) => ({
    onOpenChange: (open: boolean) => setDialog(open ? name : null),
    open: dialog === name,
  });

  if (!product)
    return (
      <Page aria-busy aria-label="Loading product">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </Page>
    );

  const totalStock = product.variants.reduce((sum, variant) => sum + (variant.inventory?.quantity ?? 0), 0);
  const selectedName = selectedVariant
    ? `${product.name}, ${selectedVariant.color}, ${ProductSizeLabels[selectedVariant.size]}`
    : "";

  return (
    <Page>
      <PageHeader
        badge={
          <Badge variant={product.isActive ? "secondary" : "outline"}>{product.isActive ? "Active" : "Inactive"}</Badge>
        }
        description={`Added ${new Date(product.createdAt).toLocaleDateString(undefined, { dateStyle: "long" })}`}
        onBack={goBack}
        title={product.name}
      />

      <StatGroup
        stats={[
          { label: "Base Price", value: `$${product.basePrice.toFixed(2)}` },
          { label: "Variants", value: product.variants.length.toLocaleString() },
          { label: "In Stock", value: totalStock.toLocaleString() },
        ]}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <MediaCard
          action={product.imageUrl ? "Change Image" : "Add Image"}
          description="Shown in the catalog, unless a variant has its own."
          icon={<ImageIcon data-icon="inline-start" />}
          onAction={() => setDialog("image")}
          title="Product Image"
        >
          <ProductImage className="size-28 rounded-lg" name={product.name} src={product.imageUrl} />
        </MediaCard>
        <MediaCard
          action={product.modelUrl ? "Change Model" : "Add Model"}
          description={
            product.modelUrl
              ? "Customers place their designs on it in the imprinter."
              : "Needed before customers can place designs on this product."
          }
          icon={<BoxIcon data-icon="inline-start" />}
          onAction={() => setDialog("model")}
          title="3D Model"
        >
          {product.modelPreviewUrl ? (
            <ProductImage
              className="size-28 rounded-lg"
              name={`${product.name} 3D model`}
              src={product.modelPreviewUrl}
            />
          ) : (
            <div className="flex size-28 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <BoxIcon aria-hidden className="size-10" strokeWidth={1.25} />
            </div>
          )}
        </MediaCard>
      </div>

      <section aria-labelledby="variants-heading" className="flex flex-col gap-3">
        <SectionHeader
          actions={
            <Button onClick={() => setDialog("variant-create")}>
              <PlusIcon data-icon="inline-start" />
              Add Variant
            </Button>
          }
          id="variants-heading"
          title="Variants"
        />
        <TablePanel>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Variant</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead className="text-right max-md:hidden">Reorder Level</TableHead>
                <TableHead className="max-sm:hidden">Status</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {product.variants.length === 0 && (
                <EmptyRow columns={5}>No variants yet. Add a size and color to sell this product.</EmptyRow>
              )}
              {product.variants.map((variant) => {
                const stock = variant.inventory?.quantity ?? 0;
                const size = ProductSizeLabels[variant.size];

                return (
                  <TableRow key={variant.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <ProductImage
                          className="size-10 rounded-md"
                          name={`${product.name}, ${variant.color}`}
                          src={variant.imageUrl}
                        />
                        <div className="flex flex-col">
                          <span className="font-medium">{variant.color}</span>
                          <span className="text-muted-foreground">{size}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{stock}</TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums max-md:hidden">
                      {variant.inventory?.reorderLevel ?? "Not set"}
                    </TableCell>
                    <TableCell className="max-sm:hidden">
                      <StockBadge level={getStockLevel(stock, variant.inventory?.reorderLevel ?? 0)} />
                    </TableCell>
                    <TableCell className="text-right">
                      <RowMenu label={`Actions for ${variant.color}, ${size}`}>
                        <DropdownMenuGroup>
                          <DropdownMenuItem onClick={() => openVariant("variant-edit", variant)}>
                            <PencilIcon />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openVariant("variant-stock", variant)}>
                            <PackageIcon />
                            Edit Stock
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openVariant("variant-image", variant)}>
                            <ImageIcon />
                            {variant.imageUrl ? "Change Image" : "Add Image"}
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuItem
                            onClick={() => openVariant("variant-delete", variant)}
                            variant="destructive"
                          >
                            <Trash2Icon />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </RowMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TablePanel>
      </section>

      <section aria-labelledby="areas-heading" className="flex flex-col gap-3">
        <SectionHeader
          actions={
            <>
              {printAreas?.length === 0 && (
                <Button disabled={savingAreas} onClick={addDefaultPrintAreas} variant="outline">
                  Add Front and Back
                </Button>
              )}
              <Button onClick={() => setDialog("area-create")} variant="outline">
                <PlusIcon data-icon="inline-start" />
                Add Print Area
              </Button>
            </>
          }
          id="areas-heading"
          title="Print Areas"
        />
        <TablePanel>
          {printAreas ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Area</TableHead>
                  <TableHead className="max-md:hidden">Mesh</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead className="max-md:hidden">Source</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {printAreas.length === 0 && (
                  <EmptyRow columns={5}>No print areas yet. Customers need one to place a design.</EmptyRow>
                )}
                {printAreas.map((area) => (
                  <TableRow key={area.id}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{area.name}</span>
                        <span className="text-muted-foreground">{area.areaId}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground max-md:hidden">{area.meshName || "Any"}</TableCell>
                    <TableCell className="tabular-nums">{area.rayDirection.join(", ")}</TableCell>
                    <TableCell className="max-md:hidden">
                      {area.isAutoDetected ? "From the model" : "Added by hand"}
                    </TableCell>
                    <TableCell className="text-right">
                      <RowMenu label={`Actions for ${area.name}`}>
                        <DropdownMenuGroup>
                          <DropdownMenuItem onClick={() => openArea("area-edit", area)}>
                            <PencilIcon />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openArea("area-delete", area)} variant="destructive">
                            <Trash2Icon />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </RowMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <TableSkeleton columns={4} rows={2} />
          )}
        </TablePanel>
      </section>

      <ImageDialog
        {...dialogProps("image")}
        description="Shown in the catalog, unless a variant has its own."
        imageUrl={product.imageUrl}
        name={product.name}
        onRemove={() => api.product.deleteProductImage(productId)}
        onSaved={loadProduct}
        onUpload={(file) => api.product.uploadProductImage(productId, file)}
        title="Product Image"
      />
      <ModelDialog {...dialogProps("model")} onSaved={loadAll} product={product} />
      <VariantDialog {...dialogProps("variant-create")} onSaved={loadProduct} products={[product]} />
      <PrintAreaDialog {...dialogProps("area-create")} onSaved={loadPrintAreas} productId={productId} />

      {selectedVariant && (
        <>
          <VariantDialog
            {...dialogProps("variant-edit")}
            onSaved={loadProduct}
            products={[product]}
            variant={selectedVariant}
          />
          <StockDialog
            {...dialogProps("variant-stock")}
            description={selectedName}
            inventory={selectedVariant.inventory}
            onSaved={loadProduct}
            variantId={selectedVariant.id}
          />
          <ImageDialog
            {...dialogProps("variant-image")}
            description={selectedName}
            imageUrl={selectedVariant.imageUrl}
            name={selectedName}
            onRemove={() => api.variant.removeVariantImage(selectedVariant.id)}
            onSaved={loadProduct}
            onUpload={(file) => api.variant.uploadVariantImage(selectedVariant.id, file)}
            title="Variant Image"
          />
        </>
      )}
      <ConfirmDialog
        {...dialogProps("variant-delete")}
        action="Delete Variant"
        description={`This deletes ${selectedName} with its stock and image. This cannot be undone.`}
        onConfirm={deleteVariant}
        title="Delete This Variant?"
      />
      {selectedArea && (
        <PrintAreaDialog
          {...dialogProps("area-edit")}
          area={selectedArea}
          onSaved={loadPrintAreas}
          productId={productId}
        />
      )}
      <ConfirmDialog
        {...dialogProps("area-delete")}
        action="Delete Print Area"
        description={`Customers can no longer place designs on ${selectedArea?.name}. This cannot be undone.`}
        onConfirm={deletePrintArea}
        title="Delete This Print Area?"
      />
    </Page>
  );
}

function MediaCard({
  action,
  children,
  description,
  icon,
  onAction,
  title,
}: {
  action: string;
  children: ReactNode;
  description: string;
  icon: ReactNode;
  onAction: () => void;
  title: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 md:gap-6">
        {children}
        <div className="flex min-w-0 flex-col items-start gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="font-semibold">{title}</h2>
            <p className="text-sm text-pretty text-muted-foreground">{description}</p>
          </div>
          <Button onClick={onAction} size="sm" variant="outline">
            {icon}
            {action}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function SectionHeader({ actions, id, title }: { actions: ReactNode; id: string; title: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold" id={id}>
        {title}
      </h2>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  );
}

function RowMenu({ children, label }: { children: ReactNode; label: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button aria-label={label} size="icon" variant="ghost">
          <MoreHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}
