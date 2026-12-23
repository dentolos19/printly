import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "#/components/ui/select";
import { useServer } from "#/lib/providers/server";
import { CommonColors, type ProductSize, ProductSizeLabels } from "#/lib/server/product";

type VariantDialogProps = {
  open: boolean;
  /** The products to choose from. With one product there is no choice to show. */
  products: { id: string; name: string }[];
  /** The variant to edit. Leave it out to add one. */
  variant?: { id: string; color: string; size: ProductSize } | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
};

export function VariantDialog({ open, onOpenChange, ...props }: VariantDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <VariantForm onClose={() => onOpenChange(false)} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function VariantForm({
  onClose,
  onSaved,
  products,
  variant,
}: Omit<VariantDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { api } = useServer();
  const [color, setColor] = useState(variant?.color ?? "");
  const [productId, setProductId] = useState(products.length === 1 ? products[0].id : "");
  const [saving, setSaving] = useState(false);
  const [size, setSize] = useState(variant?.size.toString() ?? "");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const values = { color: color.trim(), size: parseInt(size) as ProductSize };
      if (variant) await api.variant.updateVariant(variant.id, values);
      else await api.variant.createVariant({ productId, ...values });
      toast.success(variant ? "Variant saved" : "Variant added");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The variant could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="contents" onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>{variant ? "Edit Variant" : "Add Variant"}</DialogTitle>
        <DialogDescription>
          {variant ? "Change this variant's size or color." : "A new variant has no stock until you set it."}
        </DialogDescription>
      </DialogHeader>
      <FieldGroup>
        {!variant && products.length > 1 && (
          <Field>
            <FieldLabel htmlFor="variant-product">Product</FieldLabel>
            <Select onValueChange={setProductId} value={productId}>
              <SelectTrigger id="variant-product">
                <SelectValue placeholder="Select a product" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {products.map((product) => (
                    <SelectItem key={product.id} value={product.id}>
                      {product.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="variant-size">Size</FieldLabel>
          <Select onValueChange={setSize} value={size}>
            <SelectTrigger id="variant-size">
              <SelectValue placeholder="Select a size" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {Object.entries(ProductSizeLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="variant-color">Color</FieldLabel>
          <Input
            id="variant-color"
            list="variant-colors"
            onChange={(event) => setColor(event.target.value)}
            placeholder="Forest Green"
            required
            value={color}
          />
          <datalist id="variant-colors">
            {CommonColors.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={saving || !color.trim() || !size || (!variant && !productId)} type="submit">
          {saving ? "Saving…" : variant ? "Save Changes" : "Add Variant"}
        </Button>
      </DialogFooter>
    </form>
  );
}
