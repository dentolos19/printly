import { FallbackImage } from "#/components/fallback-image";
import { getAssetUrl } from "#/lib/server/asset";
import type { ProductResponse } from "#/lib/server/product";

export function ProductPicture({ product }: { product: ProductResponse }) {
  const pictureId = product.modelPreviewId ?? product.imageId;
  if (pictureId) return <FallbackImage alt="" className="size-full object-cover" src={getAssetUrl(pictureId)} />;

  return <div className="flex size-full items-center justify-center text-xs text-muted-foreground">No image</div>;
}
