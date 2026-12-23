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
  Clipboard,
  Copy,
  Group,
  Scissors,
  Trash2,
  Ungroup,
} from "lucide-react";
import type { ReactNode } from "react";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "#/components/ui/context-menu";

import { useDesigner } from "./hooks";

type CanvasContextMenuProps = {
  children: ReactNode;
};

export function CanvasContextMenu({ children }: CanvasContextMenuProps) {
  const {
    selectedObjects,
    copySelected,
    cutSelected,
    paste,
    deleteSelected,
    duplicateSelected,
    groupSelected,
    ungroupSelected,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    alignObjects,
    distributeObjects,
  } = useDesigner();

  const hasSelection = selectedObjects.length > 0;
  const hasMultipleSelection = selectedObjects.length > 1;
  const canGroup = selectedObjects.length > 1;
  const canUngroup = selectedObjects.length === 1 && selectedObjects[0]?.type === "group";

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className={"w-56"}>
        <ContextMenuItem disabled={!hasSelection} onClick={cutSelected}>
          <Scissors />
          Cut
          <ContextMenuShortcut>⌘X</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem disabled={!hasSelection} onClick={copySelected}>
          <Copy />
          Copy
          <ContextMenuShortcut>⌘C</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onClick={paste}>
          <Clipboard />
          Paste
          <ContextMenuShortcut>⌘V</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem disabled={!hasSelection} onClick={duplicateSelected}>
          <Copy />
          Duplicate
          <ContextMenuShortcut>⌘D</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem disabled={!hasSelection} onClick={deleteSelected}>
          <Trash2 />
          Delete
          <ContextMenuShortcut>⌫</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem disabled={!canGroup} onClick={groupSelected}>
          <Group />
          Group
          <ContextMenuShortcut>⌘G</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem disabled={!canUngroup} onClick={ungroupSelected}>
          <Ungroup />
          Ungroup
          <ContextMenuShortcut>⌘⇧G</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
        {hasSelection && (
          <ContextMenuSub>
            <ContextMenuSubTrigger disabled={!hasSelection}>
              <ArrowUp />
              Layer
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem onClick={bringToFront}>
                <ArrowUpToLine />
                Bring to Front
              </ContextMenuItem>
              <ContextMenuItem onClick={bringForward}>
                <ArrowUp />
                Bring Forward
              </ContextMenuItem>
              <ContextMenuItem onClick={sendBackward}>
                <ArrowDown />
                Send Backward
              </ContextMenuItem>
              <ContextMenuItem onClick={sendToBack}>
                <ArrowDownToLine />
                Send to Back
              </ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}
        {hasMultipleSelection && (
          <ContextMenuSub>
            <ContextMenuSubTrigger disabled={!hasMultipleSelection}>
              <AlignCenter />
              Align
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem onClick={() => alignObjects("left")}>
                <AlignLeft />
                Align Left
              </ContextMenuItem>
              <ContextMenuItem onClick={() => alignObjects("center")}>
                <AlignCenter />
                Align Center
              </ContextMenuItem>
              <ContextMenuItem onClick={() => alignObjects("right")}>
                <AlignRight />
                Align Right
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem onClick={() => alignObjects("top")}>
                <ArrowUpToLine />
                Align Top
              </ContextMenuItem>
              <ContextMenuItem onClick={() => alignObjects("middle")}>
                <AlignCenter />
                Align Middle
              </ContextMenuItem>
              <ContextMenuItem onClick={() => alignObjects("bottom")}>
                <ArrowDownToLine />
                Align Bottom
              </ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}
        {selectedObjects.length >= 3 && (
          <ContextMenuSub>
            <ContextMenuSubTrigger disabled={selectedObjects.length < 3}>
              <AlignHorizontalDistributeCenter />
              Distribute
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem onClick={() => distributeObjects("horizontal")}>
                <AlignHorizontalDistributeCenter />
                Distribute Horizontally
              </ContextMenuItem>
              <ContextMenuItem onClick={() => distributeObjects("vertical")}>
                <AlignVerticalDistributeCenter />
                Distribute Vertically
              </ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
