import { Box, Columns2, Grid3X3, Shirt } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";

import { Button } from "#/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { ScrollArea } from "#/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { useIsMobile } from "#/hooks/use-mobile";
import { useShortcuts } from "#/hooks/use-shortcuts";
import { cn } from "#/lib/utils";

import { useImprinter } from "./hooks/use-imprinter";
import { IconToolbar } from "./icon-toolbar";
import { LeftPanel } from "./panels/left-panel";
import { RightPanel } from "./panels/right-panel";
import { TextPanel } from "./panels/text-panel";
import { ProductPicture } from "./product-picture";
import { ImprinterScene } from "./scene";
import { ToolbarHeader } from "./toolbar-header";
import { Imprinter2DView } from "./view-2d";

export function ImprinterContent() {
  const [viewMode, setViewMode] = useState<"3d" | "2d" | "split">("3d");
  const [splitRatio, setSplitRatio] = useState(0.5);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const {
    activeTool,
    availableProducts,
    leftPanelView,
    pendingDesignId,
    redo,
    removeDesign,
    resetCamera,
    rightPanelOpen,
    saveImprint,
    selectDesign,
    selectedDesignId,
    selectedProduct,
    selectProduct,
    setActivePrintArea,
    setActiveTool,
    setLeftPanelView,
    setRightPanelOpen,
    undo,
  } = useImprinter();
  const isMobile = useIsMobile();

  // On a phone the panels cover the canvas, so the product is what shows first
  useEffect(() => {
    if (!isMobile) return;
    setLeftPanelView(null);
    setRightPanelOpen(false);
  }, [isMobile, setLeftPanelView, setRightPanelOpen]);

  function showProducts() {
    setLeftPanelView("products");
    if (isMobile) setRightPanelOpen(false);
  }

  const resizeSplit = (ratio: number) => setSplitRatio(Math.min(0.75, Math.max(0.25, ratio)));

  const handleSplitMove = (event: PointerEvent<HTMLDivElement>) => {
    const rect = splitContainerRef.current?.getBoundingClientRect();
    if (!rect?.width || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    resizeSplit((event.clientX - rect.left) / rect.width);
  };

  const handleSplitKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();
    resizeSplit(splitRatio + (event.key === "ArrowRight" ? 0.05 : -0.05));
  };

  const removeSelected = () => selectedDesignId && removeDesign(selectedDesignId);

  useShortcuts({
    "Alt+V": () => setActiveTool("select"),
    "Alt+D": () => setLeftPanelView("designs"),
    "Alt+A": () => setLeftPanelView("assets"),
    "Alt+P": () => setRightPanelOpen(!rightPanelOpen),
    "1": () => setActivePrintArea("front"),
    "2": () => setActivePrintArea("back"),
    "3": () => setActivePrintArea("left-sleeve"),
    "4": () => setActivePrintArea("right-sleeve"),
    "Mod+S": () => saveImprint(),
    "Mod+Z": undo,
    "Mod+Shift+Z": redo,
    "Mod+Y": redo,
    "Mod+0": resetCamera,
    "Mod+B": () => setLeftPanelView(leftPanelView ? null : "designs"),
    Delete: removeSelected,
    Backspace: removeSelected,
    Escape: () => selectDesign(null),
  });

  return (
    <>
      <div className="flex h-full flex-col bg-background">
        <ToolbarHeader />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col-reverse md:flex-row">
          <IconToolbar />
          <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
            {leftPanelView && <LeftPanel />}
            {activeTool === "text" && <TextPanel />}
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
              {selectedProduct ? (
                <Tabs
                  className="flex min-h-0 min-w-0 flex-1 flex-col"
                  onValueChange={(v) => setViewMode(v as "3d" | "2d" | "split")}
                  value={viewMode}
                >
                  <div className="absolute top-3 left-1/2 z-10 -translate-x-1/2">
                    <TabsList aria-label="View">
                      <TabsTrigger className="px-3" value="3d">
                        <Box />
                        3D
                      </TabsTrigger>
                      <TabsTrigger className="px-3" value="2d">
                        <Grid3X3 />
                        2D
                      </TabsTrigger>
                      <TabsTrigger className="px-3" value="split">
                        <Columns2 />
                        Split
                      </TabsTrigger>
                    </TabsList>
                  </div>
                  <TabsContent className="mt-0 min-h-0 min-w-0 flex-1 overflow-hidden" value="3d">
                    <ImprinterScene />
                  </TabsContent>
                  <TabsContent className="mt-0 min-h-0 min-w-0 flex-1 overflow-hidden" value="2d">
                    <Imprinter2DView />
                  </TabsContent>
                  <TabsContent className="mt-0 min-h-0 min-w-0 flex-1 overflow-hidden" value="split">
                    <div className="flex h-full min-h-0 min-w-0 overflow-hidden" ref={splitContainerRef}>
                      <div
                        className="h-full min-h-0 min-w-0 shrink-0 overflow-hidden"
                        style={{ flexBasis: `${splitRatio * 100}%` }}
                      >
                        <ImprinterScene />
                      </div>
                      <div
                        aria-label="Resize Views"
                        aria-orientation="vertical"
                        aria-valuemax={75}
                        aria-valuemin={25}
                        aria-valuenow={Math.round(splitRatio * 100)}
                        className="w-1.5 shrink-0 cursor-col-resize touch-none bg-border transition-colors outline-none hover:bg-primary focus-visible:bg-primary active:bg-primary"
                        onKeyDown={handleSplitKeyDown}
                        onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
                        onPointerMove={handleSplitMove}
                        role="separator"
                        tabIndex={0}
                      />
                      <div
                        className="h-full min-h-0 min-w-0 shrink-0 overflow-hidden"
                        style={{ flexBasis: `${(1 - splitRatio) * 100}%` }}
                      >
                        <Imprinter2DView />
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              ) : (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Shirt />
                    </EmptyMedia>
                    <EmptyTitle>Choose a Product</EmptyTitle>
                    <EmptyDescription>Your designs go on it once you pick one.</EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button onClick={showProducts}>Browse Products</Button>
                  </EmptyContent>
                </Empty>
              )}
            </div>
            {rightPanelOpen && <RightPanel />}
          </div>
        </div>
      </div>

      <Dialog open={pendingDesignId !== null}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Choose a Product</DialogTitle>
            <DialogDescription>Your design goes on the one you pick. You can change it later.</DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="grid grid-cols-2 gap-3 p-1 sm:grid-cols-3">
              {availableProducts.map((product) => (
                <button
                  className={cn(
                    "relative aspect-square overflow-hidden rounded-md border transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    "bg-muted hover:border-ring hover:ring-2 hover:ring-ring/20",
                  )}
                  key={product.id}
                  onClick={() => selectProduct(product)}
                >
                  <ProductPicture product={product} />
                  <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent p-2">
                    <p className="truncate text-xs font-medium text-white">{product.name}</p>
                    {product.variants.length > 0 && (
                      <p className="truncate text-xs text-white/80">
                        {product.variants.length} variant{product.variants.length > 1 ? "s" : ""}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
