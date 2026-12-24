import { Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { FallbackImage } from "#/components/fallback-image";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { useServer } from "#/lib/providers/server";
import { type Asset, getAssetUrl } from "#/lib/server/asset";
import type { Design } from "#/lib/server/design";
import { ProductSizeLabels } from "#/lib/server/product";
import { cn } from "#/lib/utils";
import { ToolPanel } from "#/routes/(tools)/-components/tool-panel";

import { useImprinter } from "../hooks/use-imprinter";
import { ProductPicture } from "../product-picture";

const PANEL_TITLES = {
  assets: "Your Assets",
  designs: "Your Designs",
  products: "Products",
};

export function LeftPanel() {
  const { leftPanelView, setLeftPanelView } = useImprinter();
  if (!leftPanelView) return null;

  return (
    <ToolPanel onClose={() => setLeftPanelView(null)} side="left" title={PANEL_TITLES[leftPanelView]}>
      {leftPanelView === "products" && <ProductsPanel />}
      {leftPanelView === "designs" && <DesignsPanel />}
      {leftPanelView === "assets" && <AssetsPanel />}
    </ToolPanel>
  );
}

function ProductsPanel() {
  const { availableProducts, selectedProduct, selectProduct, productColor, changeProductColor } = useImprinter();

  if (availableProducts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm text-muted-foreground">No Products Available</p>
        <p className="mt-1 text-xs text-muted-foreground">No product has a 3D model yet.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-3">
      <div className="grid grid-cols-2 gap-2 max-md:grid-cols-3">
        {availableProducts.map((product) => (
          <button
            className={cn(
              "group relative aspect-square w-full overflow-hidden rounded-md border transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              selectedProduct?.product.id === product.id
                ? "border-ring ring-2 ring-ring/20"
                : "bg-muted hover:border-ring",
            )}
            key={product.id}
            onClick={() => selectProduct(product)}
          >
            <ProductPicture product={product} />
            <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 to-transparent p-2">
              <p className="truncate text-xs font-medium text-white">{product.name}</p>
            </div>
          </button>
        ))}
      </div>

      {selectedProduct && selectedProduct.product.variants.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground">Color and Size</span>
          <div className="flex flex-wrap gap-2">
            {selectedProduct.product.variants.map((variant) => (
              <button
                aria-pressed={selectedProduct.variant?.id === variant.id}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:py-3",
                  selectedProduct.variant?.id === variant.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:border-ring",
                )}
                key={variant.id}
                onClick={() => selectProduct(selectedProduct.product, variant)}
              >
                {variant.color}, {ProductSizeLabels[variant.size]}
              </button>
            ))}
          </div>
        </div>
      )}

      {selectedProduct && (
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground">Model Color</span>
          <div className="flex gap-2">
            <input
              aria-label="Model Color"
              className="size-9 cursor-pointer rounded border"
              onChange={(e) => changeProductColor(e.target.value)}
              type="color"
              value={productColor}
            />
            <Input
              aria-label="Model Color Code"
              className="flex-1 font-mono text-sm"
              onChange={(e) => changeProductColor(e.target.value)}
              type="text"
              value={productColor}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function DesignsPanel() {
  const { api } = useServer();
  const { placeOnProduct } = useImprinter();
  const [designs, setDesigns] = useState<Design[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.design
      .getDesigns()
      .then(setDesigns)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [api.design]);

  if (loading) return <PictureGridSkeleton />;

  if (designs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm text-muted-foreground">No Designs Yet</p>
        <p className="mt-1 text-xs text-muted-foreground">Create one in the designer, then come back.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2 p-3 max-md:grid-cols-3">
      {designs.map((design) => (
        <PictureButton
          key={design.id}
          name={design.name}
          onClick={() => placeOnProduct(design)}
          pictureId={design.coverId}
        />
      ))}
    </div>
  );
}

function AssetsPanel() {
  const { api } = useServer();
  const { placeOnProduct } = useImprinter();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.asset
      .getAssets()
      .then((assets) => setAssets(assets.filter((asset) => asset.type.startsWith("image/"))))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [api.asset]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files?.length) return;

    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const asset = await api.asset.uploadAsset(file);
        setAssets((prev) => [asset, ...prev]);
      }
    } catch (error) {
      console.error("Upload failed:", error);
      toast.error(error instanceof Error ? error.message : "The image could not be uploaded.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  return (
    <Tabs className="h-full" defaultValue="library">
      <TabsList className="w-full rounded-none">
        <TabsTrigger className="flex-1" value="library">
          Library
        </TabsTrigger>
        <TabsTrigger className="flex-1" value="upload">
          Upload
        </TabsTrigger>
      </TabsList>

      <TabsContent className="mt-0 h-full" value="library">
        {loading ? (
          <PictureGridSkeleton />
        ) : assets.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-6 text-center">
            <p className="text-sm text-muted-foreground">No Assets Yet</p>
            <p className="mt-1 text-xs text-muted-foreground">Upload an image to place it.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 p-3 max-md:grid-cols-3">
            {assets.map((asset) => (
              <PictureButton
                key={asset.id}
                name={asset.name}
                onClick={() => placeOnProduct({ type: "image", assetId: asset.id, name: asset.name })}
                pictureId={asset.id}
              />
            ))}
          </div>
        )}
      </TabsContent>

      <TabsContent className="mt-0 h-full" value="upload">
        <div className="flex flex-col gap-3 p-3">
          <input
            accept="image/*"
            className="hidden"
            multiple
            onChange={handleFileUpload}
            ref={fileInputRef}
            type="file"
          />
          <Button className="w-full" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
            {uploading ? <Spinner data-icon="inline-start" /> : <Upload data-icon="inline-start" />}
            Choose Files
          </Button>
          <p className="text-xs text-muted-foreground">PNG, JPG, or SVG.</p>
        </div>
      </TabsContent>
    </Tabs>
  );
}

function PictureButton({ name, onClick, pictureId }: { name: string; onClick: () => void; pictureId?: string }) {
  return (
    <button
      className="group relative aspect-square w-full overflow-hidden rounded-md border bg-muted transition-colors outline-none hover:border-ring focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      onClick={onClick}
    >
      {pictureId ? (
        <FallbackImage alt="" className="size-full object-cover" src={getAssetUrl(pictureId)} />
      ) : (
        <div className="flex size-full items-center justify-center text-xs text-muted-foreground">No preview</div>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 to-transparent p-2">
        <p className="truncate text-xs font-medium text-white">{name}</p>
      </div>
    </button>
  );
}

function PictureGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2 p-3 max-md:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton className="aspect-square w-full" key={index} />
      ))}
    </div>
  );
}
