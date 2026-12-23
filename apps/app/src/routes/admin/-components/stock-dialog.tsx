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
import { Field, FieldDescription, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { useServer } from "#/lib/providers/server";

type StockDialogProps = {
  description: string;
  /** The variant's stock so far, or nothing when none was ever recorded. */
  inventory?: { quantity: number; reorderLevel: number } | null;
  open: boolean;
  variantId: string;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
};

export function StockDialog({ open, onOpenChange, ...props }: StockDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <StockForm onClose={() => onOpenChange(false)} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function StockForm({
  description,
  inventory,
  onClose,
  onSaved,
  variantId,
}: Omit<StockDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { api } = useServer();
  const [quantity, setQuantity] = useState((inventory?.quantity ?? 0).toString());
  const [reorderLevel, setReorderLevel] = useState((inventory?.reorderLevel ?? 10).toString());
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const values = { quantity: parseInt(quantity), reorderLevel: parseInt(reorderLevel) };
      if (inventory) await api.inventory.updateInventoryByVariant(variantId, values);
      else await api.inventory.createInventory({ variantId, ...values });
      toast.success("Stock saved");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The stock could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="contents" onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>Edit Stock</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="stock-quantity">Quantity</FieldLabel>
          <Input
            id="stock-quantity"
            min="0"
            onChange={(event) => setQuantity(event.target.value)}
            required
            step="1"
            type="number"
            value={quantity}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="stock-reorder-level">Reorder Level</FieldLabel>
          <Input
            id="stock-reorder-level"
            min="0"
            onChange={(event) => setReorderLevel(event.target.value)}
            required
            step="1"
            type="number"
            value={reorderLevel}
          />
          <FieldDescription>Items at or below this quantity show as low stock.</FieldDescription>
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={saving} type="submit">
          {saving ? "Saving…" : "Save Changes"}
        </Button>
      </DialogFooter>
    </form>
  );
}
