import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  AlignCenter,
  AlignHorizontalDistributeCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalDistributeCenter,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  ChevronDown,
  Clipboard,
  Copy,
  FileDown,
  FilePlus,
  Group,
  Home,
  Maximize,
  Maximize2,
  Redo2,
  Save,
  Scissors,
  Shirt,
  Trash2,
  Undo2,
  Ungroup,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { Button } from "#/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { cn } from "#/lib/utils";
import { DesignNameInput, type DesignNameInputHandle } from "#/routes/(tools)/-shared/components/design-name-input";
import { SaveIndicator } from "#/routes/(tools)/-shared/components/save-indicator";
import { useUnsavedChangesGuard } from "#/routes/(tools)/-shared/hooks";

import { useDesigner } from "./hooks";
import { ResizeDesignDialog } from "./resize-design-dialog";

type ToolbarHeaderProps = {
  className?: string;
  problemCount?: number;
};

export function ToolbarHeader({ className, problemCount = 0 }: ToolbarHeaderProps) {
  const navigate = useNavigate();
  const [resizeDialogOpen, setResizeDialogOpen] = useState(false);
  const nameInputRef = useRef<DesignNameInputHandle | null>(null);
  const {
    designId,
    designName,
    setDesignName,
    triggerAutoSave,
    saveStatus,
    isDirty,
    lastSavedAt,
    canUndo,
    canRedo,
    undo,
    redo,
    saveDesign,
    exportCanvas,
    clearCanvas,
    deleteSelected,
    duplicateSelected,
    groupSelected,
    ungroupSelected,
    copySelected,
    cutSelected,
    paste,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    alignObjects,
    distributeObjects,
    zoomIn,
    zoomOut,
    resetZoom,
    fitToScreen,
    resizeDesign,
    canvasSize,
  } = useDesigner();

  const hasPendingServerSave = isDirty || saveStatus === "saving" || saveStatus === "error";
  const { allowNextNavigation, confirmNavigation } = useUnsavedChangesGuard({
    when: hasPendingServerSave,
    message: "Your design is not fully saved to the server yet. Leave anyway?",
  });

  const navigateWithGuard = useCallback(
    (href: string) => {
      if (!confirmNavigation(href)) {
        return;
      }

      allowNextNavigation();
      window.location.href = href;
    },
    [allowNextNavigation, confirmNavigation],
  );

  const handleSaveDesign = useCallback(async () => {
    const latestName = nameInputRef.current?.flush();
    return saveDesign({ force: true, nameOverride: latestName });
  }, [saveDesign]);

  async function handleImprint() {
    try {
      const savedDesignId = await handleSaveDesign();
      const idToUse = savedDesignId || designId;
      if (idToUse) {
        allowNextNavigation();
        navigate({ to: "/imprinter/$id", params: { id: "new" }, search: { design: idToUse } });
      }
    } catch (error) {
      console.error("Failed to save design before imprinting:", error);
    }
  }

  return (
    <header
      className={cn(
        "flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b bg-background px-2 py-1.5 md:flex-nowrap",
        className,
      )}
    >
      {/* Back button */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            aria-label="Go to Library"
            onClick={() => navigateWithGuard("/library?tab=designs")}
            size="icon-sm"
            type={"button"}
            variant={"ghost"}
          >
            <Home />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Library</TooltipContent>
      </Tooltip>

      {/* Menu Bar */}
      <div className="flex items-center gap-0.5 max-[22rem]:[&_[data-icon=inline-end]]:hidden">
        {/* File Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" type="button" variant="ghost">
              File
              <ChevronDown data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align={"start"}>
            <DropdownMenuItem onClick={() => navigateWithGuard("/designer")}>
              <FilePlus />
              New
              <DropdownMenuShortcut>⌘N</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void handleSaveDesign()}>
              <Save />
              Save
              <DropdownMenuShortcut>⌘S</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setResizeDialogOpen(true)}>
              <Maximize />
              Resize
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <FileDown />
                Export
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem onClick={() => exportCanvas("png")}>PNG Image</DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportCanvas("jpg")}>JPG Image</DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportCanvas("svg")}>SVG Vector</DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportCanvas("json")}>JSON Data</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={clearCanvas} variant="destructive">
              <Trash2 />
              Clear Canvas
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Edit Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" type="button" variant="ghost">
              Edit
              <ChevronDown data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align={"start"}>
            <DropdownMenuItem disabled={!canUndo} onClick={undo}>
              <Undo2 />
              Undo
              <DropdownMenuShortcut>⌘Z</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!canRedo} onClick={redo}>
              <Redo2 />
              Redo
              <DropdownMenuShortcut>⌘⇧Z</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={cutSelected}>
              <Scissors />
              Cut
              <DropdownMenuShortcut>⌘X</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={copySelected}>
              <Copy />
              Copy
              <DropdownMenuShortcut>⌘C</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={paste}>
              <Clipboard />
              Paste
              <DropdownMenuShortcut>⌘V</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={duplicateSelected}>
              <Copy />
              Duplicate
              <DropdownMenuShortcut>⌘D</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={deleteSelected}>
              <Trash2 />
              Delete
              <DropdownMenuShortcut>⌫</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={groupSelected}>
              <Group />
              Group
              <DropdownMenuShortcut>⌘G</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={ungroupSelected}>
              <Ungroup />
              Ungroup
              <DropdownMenuShortcut>⌘⇧G</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Layer Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" type="button" variant="ghost">
              Layer
              <ChevronDown data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align={"start"}>
            <DropdownMenuItem onClick={bringToFront}>
              <ArrowUpToLine />
              Bring to Front
            </DropdownMenuItem>
            <DropdownMenuItem onClick={bringForward}>
              <ArrowUp />
              Bring Forward
            </DropdownMenuItem>
            <DropdownMenuItem onClick={sendBackward}>
              <ArrowDown />
              Send Backward
            </DropdownMenuItem>
            <DropdownMenuItem onClick={sendToBack}>
              <ArrowDownToLine />
              Send to Back
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <AlignLeft />
                Align
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem onClick={() => alignObjects("left")}>
                  <AlignLeft />
                  Align Left
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => alignObjects("center")}>
                  <AlignCenter />
                  Align Center
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => alignObjects("right")}>
                  <AlignRight />
                  Align Right
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => alignObjects("top")}>
                  <ArrowUpToLine />
                  Align Top
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => alignObjects("middle")}>
                  <AlignCenter />
                  Align Middle
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => alignObjects("bottom")}>
                  <ArrowDownToLine />
                  Align Bottom
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <AlignHorizontalDistributeCenter />
                Distribute
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem onClick={() => distributeObjects("horizontal")}>
                  <AlignHorizontalDistributeCenter />
                  Distribute Horizontally
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => distributeObjects("vertical")}>
                  <AlignVerticalDistributeCenter />
                  Distribute Vertically
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* View Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" type="button" variant="ghost">
              View
              <ChevronDown data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align={"start"}>
            <DropdownMenuItem onClick={zoomIn}>
              <ZoomIn />
              Zoom In
              <DropdownMenuShortcut>⌘+</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={zoomOut}>
              <ZoomOut />
              Zoom Out
              <DropdownMenuShortcut>⌘-</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={fitToScreen}>
              <Maximize2 />
              Fit to Screen
              <DropdownMenuShortcut>⌘1</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={resetZoom}>
              <Maximize />
              Actual Size
              <DropdownMenuShortcut>⌘0</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex min-w-0 items-center gap-2 max-md:w-full md:flex-1 md:justify-end">
        <DesignNameInput
          onChange={(name) => {
            setDesignName(name);
            triggerAutoSave();
          }}
          onCommit={(name) => {
            void saveDesign({ force: true, nameOverride: name });
          }}
          placeholder="Untitled Design"
          ref={nameInputRef}
          value={designName}
        />
        <SaveIndicator isDirty={isDirty} lastSavedAt={lastSavedAt} status={saveStatus} />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button disabled={saveStatus === "saving"} onClick={handleImprint} size="sm" type="button">
              <Shirt data-icon="inline-start" />
              Imprint
            </Button>
          </TooltipTrigger>
          <TooltipContent>Place this design on a product</TooltipContent>
        </Tooltip>
      </div>

      {/* Problem indicator */}
      {problemCount > 0 && (
        <Button className={"h-7 gap-1 text-destructive"} size={"sm"} type={"button"} variant={"ghost"}>
          <AlertTriangle className={"h-4 w-4"} />
          {problemCount} problem{problemCount > 1 ? "s" : ""} found
        </Button>
      )}

      <ResizeDesignDialog
        currentSize={canvasSize}
        onOpenChange={setResizeDialogOpen}
        onResize={resizeDesign}
        open={resizeDialogOpen}
      />
    </header>
  );
}
