import { UploadIcon } from "lucide-react";
import { type ChangeEvent, lazy, Suspense, useRef, useState } from "react";
import { toast } from "sonner";

import { ProductImage } from "#/components/product-image";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";
import { Skeleton } from "#/components/ui/skeleton";
import { useServer } from "#/lib/providers/server";
import type { ProductResponse } from "#/lib/server/product";

const ModelPreview = lazy(() => import("#/routes/admin/-components/model-preview"));

const MaxModelSize = 50 * 1024 * 1024;

type ModelDialogProps = {
  open: boolean;
  product: ProductResponse;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
};

/** Shows a product's 3D model, and replaces or removes it. */
export function ModelDialog({ open, onOpenChange, ...props }: ModelDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <ModelForm onClose={() => onOpenChange(false)} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function ModelForm({
  onClose,
  onSaved,
  product,
}: Omit<ModelDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { api } = useServer();
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0];
    event.target.value = "";
    if (!next) return;

    if (!next.name.toLowerCase().endsWith(".glb")) toast.error("Choose a GLB file.");
    else if (next.size > MaxModelSize) toast.error("Choose a model that is 50 MB or smaller.");
    else {
      setFile(next);
      setScreenshot(null);
    }
  };

  const run = async (action: () => Promise<unknown>, done: string, failed: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(done);
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>3D Model</DialogTitle>
        <DialogDescription>Customers place their designs on this model in the imprinter.</DialogDescription>
      </DialogHeader>
      <div className="flex min-w-0 flex-col items-center gap-4">
        {file ? (
          <div className="w-full">
            <Suspense fallback={<Skeleton className="h-48 w-full" />}>
              <ModelPreview file={file} onError={(message) => toast.error(message)} onScreenshotReady={setScreenshot} />
            </Suspense>
          </div>
        ) : (
          <ProductImage
            className="aspect-video rounded-lg"
            name={`${product.name} 3D model`}
            src={product.modelPreviewUrl}
          />
        )}
        <input
          accept=".glb"
          aria-label="3D model"
          className="hidden"
          onChange={selectFile}
          ref={inputRef}
          type="file"
        />
        <Button disabled={busy} onClick={() => inputRef.current?.click()} variant="outline">
          <UploadIcon data-icon="inline-start" />
          {file ? "Choose Another" : "Choose Model"}
        </Button>
        <p className="text-sm wrap-anywhere text-muted-foreground">{file ? file.name : "GLB, up to 50 MB."}</p>
      </div>
      <DialogFooter>
        {product.modelUrl && !file && (
          <Button
            className="sm:mr-auto"
            disabled={busy}
            onClick={() =>
              run(
                () => api.product.deleteProductModel(product.id),
                "3D model removed",
                "The model could not be removed.",
              )
            }
            variant="destructive"
          >
            {busy ? "Removing…" : "Remove Model"}
          </Button>
        )}
        <Button onClick={onClose} variant="outline">
          Cancel
        </Button>
        {file && (
          <Button
            disabled={busy || !screenshot}
            onClick={() =>
              run(
                () => api.product.uploadProductModel(product.id, file, screenshot ?? undefined),
                "3D model saved",
                "The model could not be saved.",
              )
            }
          >
            {busy ? "Uploading…" : screenshot ? "Save Model" : "Making Preview…"}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
