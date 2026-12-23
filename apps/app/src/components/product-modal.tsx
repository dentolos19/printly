import { Minus, PackageX, Plus, ShoppingCart, Stamp } from "lucide-react";
import { useMemo, useState } from "react";

import { ProductImage } from "#/components/product-image";
import { Alert, AlertDescription } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Field, FieldGroup, FieldTitle } from "#/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "#/components/ui/toggle-group";
import { useCart } from "#/lib/providers/cart";
import {
  type ProductResponse,
  type ProductSize,
  ProductSizeLabels,
  type ProductVariantResponse,
} from "#/lib/server/product";

type ProductModalProps = {
  product: ProductResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ProductModal({ product, open, onOpenChange }: ProductModalProps) {
  const { addItem } = useCart();
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Get unique available sizes and colors from variants
  const availableSizes = useMemo(() => {
    if (!product) return [];
    const sizes = new Set(product.variants.map((v) => v.size));
    return Array.from(sizes).sort((a, b) => a - b);
  }, [product]);

  const availableColors = useMemo(() => {
    if (!product) return [];
    const colors = new Set(product.variants.map((v) => v.color));
    return Array.from(colors).sort();
  }, [product]);

  // Get the selected variant
  const selectedVariant = useMemo<ProductVariantResponse | null>(() => {
    if (!product || selectedSize === null || selectedColor === null) return null;
    return product.variants.find((v) => v.size === selectedSize && v.color === selectedColor) ?? null;
  }, [product, selectedSize, selectedColor]);

  // Get the display image - show selected variant image, then product image as fallback
  const displayImage = useMemo(() => {
    if (!product) return null;

    // If we have a selected variant with an image, show it
    if (selectedVariant?.imageUrl) return selectedVariant.imageUrl;

    // If we have a selected color, show the first variant image for that color
    if (selectedColor) {
      const colorVariant = product.variants.find((v) => v.color === selectedColor && v.imageUrl);
      if (colorVariant?.imageUrl) return colorVariant.imageUrl;
    }

    // Try to find any variant with an image
    const variantWithImage = product.variants.find((v) => v.imageUrl);
    if (variantWithImage?.imageUrl) return variantWithImage.imageUrl;

    // Fallback to product image if no variant images exist
    return product.imageUrl ?? null;
  }, [product, selectedVariant, selectedColor]);

  // Check stock availability
  const stock = selectedVariant?.inventory?.quantity ?? 0;
  const isInStock = stock > 0;

  // Reset selections when product changes
  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setSelectedSize(null);
      setSelectedColor(null);
      setQuantity(1);
    }
    onOpenChange(newOpen);
  };

  const handleAddToCart = () => {
    if (!product || !selectedVariant) return;
    addItem(product, selectedVariant, quantity);
    handleOpenChange(false);
  };

  const incrementQuantity = () => {
    if (quantity < stock) {
      setQuantity((q) => q + 1);
    }
  };

  const decrementQuantity = () => {
    if (quantity > 1) {
      setQuantity((q) => q - 1);
    }
  };

  if (!product) return null;

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{product.name}</DialogTitle>
          <DialogDescription>
            Choose a size and color, then add it to your cart or put your own print on it.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-4 sm:items-stretch sm:gap-5">
            <ProductImage className="w-28 rounded-lg sm:w-48" name={product.name} src={displayImage} />
            <div className="flex min-w-0 flex-col justify-center gap-1">
              <p className="text-2xl font-semibold tracking-tight tabular-nums">${product.basePrice.toFixed(2)}</p>
              <p className="text-sm text-muted-foreground">
                {selectedVariant
                  ? isInStock
                    ? `${stock} in stock`
                    : "Out of stock"
                  : "Choose a size and color to see what is in stock."}
              </p>
            </div>
          </div>

          <FieldGroup className="gap-5">
            <Field>
              <FieldTitle id="product-size">Size</FieldTitle>
              <ToggleGroup
                aria-labelledby="product-size"
                className="w-full flex-wrap"
                onValueChange={(value) => setSelectedSize(value ? (Number(value) as ProductSize) : null)}
                spacing={2}
                type="single"
                value={selectedSize !== null ? String(selectedSize) : ""}
                variant="outline"
              >
                {availableSizes.map((size) => (
                  <ToggleGroupItem className="px-4" key={size} value={String(size)}>
                    {ProductSizeLabels[size]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>

            <Field>
              <FieldTitle id="product-color">Color</FieldTitle>
              <ToggleGroup
                aria-labelledby="product-color"
                className="w-full flex-wrap"
                onValueChange={(value) => setSelectedColor(value || null)}
                spacing={2}
                type="single"
                value={selectedColor ?? ""}
                variant="outline"
              >
                {availableColors.map((color) => (
                  <ToggleGroupItem className="px-4" key={color} value={color}>
                    {color}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>

            {selectedVariant && isInStock && (
              <Field>
                <FieldTitle>Quantity</FieldTitle>
                <div className="flex items-center">
                  <Button
                    aria-label="Decrease Quantity"
                    disabled={quantity <= 1}
                    onClick={decrementQuantity}
                    size="icon"
                    variant="outline"
                  >
                    <Minus />
                  </Button>
                  <span aria-live="polite" className="w-12 text-center font-medium tabular-nums">
                    {quantity}
                  </span>
                  <Button
                    aria-label="Increase Quantity"
                    disabled={quantity >= stock}
                    onClick={incrementQuantity}
                    size="icon"
                    variant="outline"
                  >
                    <Plus />
                  </Button>
                </div>
              </Field>
            )}
          </FieldGroup>

          {selectedVariant && !isInStock && (
            <Alert>
              <PackageX />
              <AlertDescription>
                This size and color is out of stock. You can still design a print for it.
              </AlertDescription>
            </Alert>
          )}

          {selectedSize !== null && selectedColor !== null && !selectedVariant && (
            <Alert>
              <PackageX />
              <AlertDescription>This product does not come in that size and color.</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="grid grid-cols-2 gap-2 sm:grid-cols-2">
          <Button
            disabled={!selectedVariant}
            onClick={() => {
              if (selectedVariant) {
                handleOpenChange(false);
                window.location.href = `/imprinter/new?product=${product.id}&variant=${selectedVariant.id}`;
              }
            }}
            variant="outline"
          >
            <Stamp data-icon="inline-start" />
            Create Imprint
          </Button>
          <Button disabled={!selectedVariant || !isInStock} onClick={handleAddToCart}>
            <ShoppingCart data-icon="inline-start" />
            Add to Cart
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
