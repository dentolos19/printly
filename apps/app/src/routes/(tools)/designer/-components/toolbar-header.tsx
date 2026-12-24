import { useNavigate } from "@tanstack/react-router";
import {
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
import { useRef, useState } from "react";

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
import { useUnsavedChangesGuard } from "#/hooks/use-unsaved-changes-guard";
import { DesignNameInput, type DesignNameInputHandle } from "#/routes/(tools)/-components/design-name-input";
import { SaveIndicator } from "#/routes/(tools)/-components/save-indicator";

import { useDesigner } from "./hooks/use-designer";
import { ResizeDesignDialog } from "./resize-design-dialog";

export function ToolbarHeader() {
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

  const { allowNextNavigation, leaveTo } = useUnsavedChangesGuard(
    isDirty || saveStatus === "saving" || saveStatus === "error",
    "Your design is not fully saved to the server yet. Leave anyway?",
  );

  const handleSaveDesign = () => saveDesign({ force: true, nameOverride: nameInputRef.current?.flush() });

  async function handleImprint() {
    const id = (await handleSaveDesign()) ?? designId;
    if (!id) return;
    allowNextNavigation();
    void navigate({ to: "/imprinter/$id", params: { id: "new" }, search: { design: id } });
  }

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b bg-background px-2 py-1.5 md:flex-nowrap">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            aria-label="Go to Library"
            onClick={() => leaveTo("/library?tab=designs")}
            size="icon-sm"
            type={"button"}
            variant={"ghost"}
          >
            <Home />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Library</TooltipContent>
      </Tooltip>

      <div className="flex items-center gap-0.5 max-[22rem]:[&_[data-icon=inline-end]]:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" type="button" variant="ghost">
              File
              <ChevronDown data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align={"start"}>
            <DropdownMenuItem onClick={() => leaveTo("/designer")}>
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
          onCommit={(name) => void saveDesign({ force: true, nameOverride: name })}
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

      <ResizeDesignDialog
        currentSize={canvasSize}
        onOpenChange={setResizeDialogOpen}
        onResize={resizeDesign}
        open={resizeDialogOpen}
      />
    </header>
  );
}
