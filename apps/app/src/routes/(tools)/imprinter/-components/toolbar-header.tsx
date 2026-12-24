import { ChevronDown, Download, FileDown, Home, Redo2, RotateCcw, Save, ShoppingCart, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "#/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Spinner } from "#/components/ui/spinner";
import { useUnsavedChangesGuard } from "#/hooks/use-unsaved-changes-guard";
import { useCart } from "#/lib/providers/cart";
import { DesignNameInput, type DesignNameInputHandle } from "#/routes/(tools)/-components/design-name-input";
import { SaveIndicator } from "#/routes/(tools)/-components/save-indicator";
import { EXPORT_PRESETS, type ExportPreset } from "#/routes/(tools)/imprinter/-types";

import { useImprinter } from "./hooks/use-imprinter";

export function ToolbarHeader() {
  const { addItem } = useCart();
  const nameInputRef = useRef<DesignNameInputHandle | null>(null);
  const {
    imprintId,
    imprintName,
    renameImprint,
    saveStatus,
    isDirty,
    lastSavedAt,
    saveImprint,
    exportRender,
    resetCamera,
    selectedProduct,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useImprinter();
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  const { leaveTo } = useUnsavedChangesGuard(
    isDirty || saveStatus === "saving" || saveStatus === "error",
    "Your imprint is not fully saved to the server yet. Leave anyway?",
  );

  const handleSaveImprint = () => saveImprint({ force: true, nameOverride: nameInputRef.current?.flush() });

  const handleAddToCart = async () => {
    if (!selectedProduct?.variant) {
      toast.error("No Product Selected", {
        description: "Choose a product and a variant first.",
      });
      return;
    }

    setIsAddingToCart(true);

    try {
      const savedId = isDirty || !imprintId ? await handleSaveImprint() : imprintId;
      if (!savedId) {
        toast.error("The imprint could not be saved.", {
          description: "Check your connection, then try again.",
        });
        return;
      }

      const { product, variant } = selectedProduct;

      addItem(product, variant, 1, { id: savedId, name: imprintName || "Custom Design", customizationPrice: 5 });

      toast.success("Added to Cart", {
        description: `${product.name} with your design is in the cart.`,
        action: {
          label: "View Cart",
          onClick: () => leaveTo("/cart"),
        },
      });
    } catch (error) {
      console.error("Failed to add to cart:", error);
      toast.error("The product could not be added to the cart.", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleExport = async (preset: ExportPreset) => {
    setIsExporting(true);
    try {
      await exportRender(preset);
      toast.success("Render Exported", {
        description: `${preset.width} × ${preset.height} px`,
      });
    } catch (error) {
      console.error("Failed to export the render:", error);
      toast.error("The render could not be exported.");
    } finally {
      setIsExporting(false);
      setExportDialogOpen(false);
    }
  };

  const handleQuickExport = () =>
    exportRender({ width: 1920, height: 1920 }, "1920px").catch((error) => {
      console.error("Failed to export the render:", error);
      toast.error("The render could not be exported.");
    });

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b bg-background px-2 py-1.5 md:flex-nowrap">
      <div className="flex items-center gap-0.5 max-[22rem]:[&_[data-icon=inline-end]]:hidden">
        <Button
          aria-label="Go to Library"
          onClick={() => leaveTo("/library?tab=imprints")}
          size="icon-sm"
          title="Library"
          variant="ghost"
        >
          <Home />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost">
              File
              <ChevronDown data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => void handleSaveImprint()}>
              <Save />
              Save
              <DropdownMenuShortcut>Ctrl+S</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setExportDialogOpen(true)}>
              <FileDown />
              Export Render
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleQuickExport}>
              <Download />
              Quick Export (1080p)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost">
              Edit
              <ChevronDown data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem disabled={!canUndo} onClick={undo}>
              <Undo2 />
              Undo
              <DropdownMenuShortcut>Ctrl+Z</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!canRedo} onClick={redo}>
              <Redo2 />
              Redo
              <DropdownMenuShortcut>Ctrl+Y</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost">
              View
              <ChevronDown data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={resetCamera}>
              <RotateCcw />
              Reset Camera
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="mx-1 h-5 w-px bg-border max-md:hidden" />

        <Button
          aria-label="Undo"
          className="max-md:hidden"
          disabled={!canUndo}
          onClick={undo}
          size="icon-sm"
          title="Undo"
          variant="ghost"
        >
          <Undo2 />
        </Button>
        <Button
          aria-label="Redo"
          className="max-md:hidden"
          disabled={!canRedo}
          onClick={redo}
          size="icon-sm"
          title="Redo"
          variant="ghost"
        >
          <Redo2 />
        </Button>
      </div>

      <div className="flex min-w-0 items-center gap-2 max-md:w-full md:flex-1 md:justify-end">
        <DesignNameInput
          onChange={renameImprint}
          onCommit={(name) => void saveImprint({ force: true, nameOverride: name })}
          placeholder="Untitled Imprint"
          ref={nameInputRef}
          value={imprintName}
        />
        <SaveIndicator isDirty={isDirty} lastSavedAt={lastSavedAt} status={saveStatus} />
        <Button disabled={isAddingToCart || !selectedProduct?.variant} onClick={handleAddToCart} size="sm">
          {isAddingToCart ? <Spinner data-icon="inline-start" /> : <ShoppingCart data-icon="inline-start" />}
          Add to Cart
        </Button>
      </div>

      <Dialog onOpenChange={setExportDialogOpen} open={exportDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Export Render</DialogTitle>
            <DialogDescription>Choose a resolution to export your design as a PNG image.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {EXPORT_PRESETS.map((preset) => (
              <Button
                className="justify-between"
                disabled={isExporting}
                key={preset.label}
                onClick={() => handleExport(preset)}
                variant="outline"
              >
                <span>{preset.label}</span>
                <span className="text-xs text-muted-foreground">
                  {preset.width}&times;{preset.height}
                </span>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}
