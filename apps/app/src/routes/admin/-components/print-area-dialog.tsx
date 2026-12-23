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
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { useServer } from "#/lib/providers/server";
import type { PrintAreaResponse } from "#/lib/server/print-area";

type PrintAreaDialogProps = {
  /** The area to edit. Leave it out to add one. */
  area?: PrintAreaResponse | null;
  open: boolean;
  productId: string;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
};

export function PrintAreaDialog({ open, onOpenChange, ...props }: PrintAreaDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <PrintAreaForm onClose={() => onOpenChange(false)} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function PrintAreaForm({
  area,
  onClose,
  onSaved,
  productId,
}: Omit<PrintAreaDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { api } = useServer();
  const [areaId, setAreaId] = useState(area?.areaId ?? "");
  const [direction, setDirection] = useState((area?.rayDirection ?? [0, 0, 1]).map(String));
  const [meshName, setMeshName] = useState(area?.meshName ?? "");
  const [name, setName] = useState(area?.name ?? "");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const [x, y, z] = direction.map(Number);
    if (!x && !y && !z) {
      toast.error("Set at least one direction other than zero.");
      return;
    }

    setSaving(true);
    try {
      const values = {
        areaId: areaId.trim(),
        meshName: meshName.trim() || undefined,
        name: name.trim(),
        rayDirection: [x, y, z] as [number, number, number],
      };
      if (area) await api.printArea.updatePrintArea(area.id, values);
      else await api.printArea.createPrintArea({ productId, ...values });
      toast.success(area ? "Print area saved" : "Print area added");
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The print area could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="contents" onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>{area ? "Edit Print Area" : "Add Print Area"}</DialogTitle>
        <DialogDescription>A place on the 3D model where customers can put a design.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="area-name">Name</FieldLabel>
            <Input
              id="area-name"
              onChange={(event) => setName(event.target.value)}
              placeholder="Left Sleeve"
              required
              value={name}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="area-id">Area ID</FieldLabel>
            <Input
              id="area-id"
              onChange={(event) => setAreaId(event.target.value)}
              placeholder="left-sleeve"
              required
              value={areaId}
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="area-mesh">Mesh Name (Optional)</FieldLabel>
          <Input id="area-mesh" onChange={(event) => setMeshName(event.target.value)} value={meshName} />
          <FieldDescription>Keeps designs on this one mesh of the model.</FieldDescription>
        </Field>
        <FieldSet>
          <FieldLegend variant="label">Direction</FieldLegend>
          <FieldDescription>The side the area faces. The front is 0, 0, 1 and the back is 0, 0, -1.</FieldDescription>
          <div className="grid grid-cols-3 gap-2">
            {["X", "Y", "Z"].map((axis, index) => (
              <Field key={axis}>
                <FieldLabel htmlFor={`area-${axis}`}>{axis}</FieldLabel>
                <Input
                  id={`area-${axis}`}
                  onChange={(event) =>
                    setDirection((current) =>
                      current.map((value, position) => (position === index ? event.target.value : value)),
                    )
                  }
                  required
                  step="any"
                  type="number"
                  value={direction[index]}
                />
              </Field>
            ))}
          </div>
        </FieldSet>
      </FieldGroup>
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          Cancel
        </Button>
        <Button disabled={saving} type="submit">
          {saving ? "Saving…" : area ? "Save Changes" : "Add Print Area"}
        </Button>
      </DialogFooter>
    </form>
  );
}
