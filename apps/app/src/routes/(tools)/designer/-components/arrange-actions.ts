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
} from "lucide-react";

/** What the toolbar and the canvas menu both offer for arranging layers. `action` names a function of the designer. */
export const layerActions = [
  { action: "bringToFront", icon: ArrowUpToLine, label: "Bring to Front" },
  { action: "bringForward", icon: ArrowUp, label: "Bring Forward" },
  { action: "sendBackward", icon: ArrowDown, label: "Send Backward" },
  { action: "sendToBack", icon: ArrowDownToLine, label: "Send to Back" },
] as const;

export const horizontalAlignments = [
  { icon: AlignLeft, label: "Align Left", value: "left" },
  { icon: AlignCenter, label: "Align Center", value: "center" },
  { icon: AlignRight, label: "Align Right", value: "right" },
] as const;

export const verticalAlignments = [
  { icon: ArrowUpToLine, label: "Align Top", value: "top" },
  { icon: AlignCenter, label: "Align Middle", value: "middle" },
  { icon: ArrowDownToLine, label: "Align Bottom", value: "bottom" },
] as const;

export const distributions = [
  { icon: AlignHorizontalDistributeCenter, label: "Distribute Horizontally", value: "horizontal" },
  { icon: AlignVerticalDistributeCenter, label: "Distribute Vertically", value: "vertical" },
] as const;
