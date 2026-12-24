import {
  AlignCenter,
  AlignHorizontalDistributeCenter,
  ArrowUp,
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

import { distributions, horizontalAlignments, layerActions, verticalAlignments } from "./arrange-actions";
import { useDesigner } from "./hooks/use-designer";

export function CanvasContextMenu({ children }: { children: ReactNode }) {
  const designer = useDesigner();
  const {
    selectedObjects,
    copySelected,
    cutSelected,
    paste,
    deleteSelected,
    duplicateSelected,
    groupSelected,
    ungroupSelected,
    alignObjects,
    distributeObjects,
  } = designer;

  const hasSelection = selectedObjects.length > 0;
  const hasMultipleSelection = selectedObjects.length > 1;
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
        <ContextMenuItem disabled={!hasMultipleSelection} onClick={groupSelected}>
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
            <ContextMenuSubTrigger>
              <ArrowUp />
              Layer
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {layerActions.map(({ action, icon: Icon, label }) => (
                <ContextMenuItem key={label} onClick={designer[action]}>
                  <Icon />
                  {label}
                </ContextMenuItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}
        {hasMultipleSelection && (
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <AlignCenter />
              Align
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {horizontalAlignments.map(({ value, icon: Icon, label }) => (
                <ContextMenuItem key={label} onClick={() => alignObjects(value)}>
                  <Icon />
                  {label}
                </ContextMenuItem>
              ))}
              <ContextMenuSeparator />
              {verticalAlignments.map(({ value, icon: Icon, label }) => (
                <ContextMenuItem key={label} onClick={() => alignObjects(value)}>
                  <Icon />
                  {label}
                </ContextMenuItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}
        {selectedObjects.length >= 3 && (
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <AlignHorizontalDistributeCenter />
              Distribute
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {distributions.map(({ value, icon: Icon, label }) => (
                <ContextMenuItem key={label} onClick={() => distributeObjects(value)}>
                  <Icon />
                  {label}
                </ContextMenuItem>
              ))}
            </ContextMenuSubContent>
          </ContextMenuSub>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
