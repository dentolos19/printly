import { UploadIcon } from "lucide-react";
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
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

const ImageTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MaxImageSize = 10 * 1024 * 1024;

type ImageDialogProps = {
  description: string;
  imageUrl?: string | null;
  name: string;
  open: boolean;
  title: string;
  onOpenChange: (open: boolean) => void;
  onRemove: () => Promise<unknown>;
  onSaved: () => void;
  onUpload: (file: File) => Promise<unknown>;
};

/** Shows a catalog image, and replaces or removes it. */
export function ImageDialog({ open, onOpenChange, ...props }: ImageDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <ImageForm onClose={() => onOpenChange(false)} {...props} />
      </DialogContent>
    </Dialog>
  );
}

function ImageForm({
  description,
  imageUrl,
  name,
  onClose,
  onRemove,
  onSaved,
  onUpload,
  title,
}: Omit<ImageDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const selectFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0];
    event.target.value = "";
    if (!next) return;

    if (!ImageTypes.includes(next.type)) toast.error("Choose a JPEG, PNG, GIF, or WebP image.");
    else if (next.size > MaxImageSize) toast.error("Choose an image that is 10 MB or smaller.");
    else setFile(next);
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
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col items-center gap-4">
        <ProductImage className="size-48 rounded-lg" name={name} src={preview ?? imageUrl} />
        <input
          accept={ImageTypes.join(",")}
          aria-label={title}
          className="hidden"
          onChange={selectFile}
          ref={inputRef}
          type="file"
        />
        <Button disabled={busy} onClick={() => inputRef.current?.click()} variant="outline">
          <UploadIcon data-icon="inline-start" />
          {file ? "Choose Another" : "Choose Image"}
        </Button>
        <p className="text-sm text-muted-foreground">JPEG, PNG, GIF, or WebP, up to 10 MB.</p>
      </div>
      <DialogFooter>
        {imageUrl && !file && (
          <Button
            className="sm:mr-auto"
            disabled={busy}
            onClick={() => run(onRemove, "Image removed", "The image could not be removed.")}
            variant="destructive"
          >
            {busy ? "Removing…" : "Remove Image"}
          </Button>
        )}
        <Button onClick={onClose} variant="outline">
          Cancel
        </Button>
        {file && (
          <Button
            disabled={busy}
            onClick={() => run(() => onUpload(file), "Image saved", "The image could not be saved.")}
          >
            {busy ? "Uploading…" : "Save Image"}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
