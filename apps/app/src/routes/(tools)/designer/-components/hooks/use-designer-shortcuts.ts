import { useShortcuts } from "#/hooks/use-shortcuts";

import { useDesigner } from "./use-designer";

export function useDesignerShortcuts() {
  const designer = useDesigner();
  const { canvas, setActiveTool, triggerAutoSave } = designer;

  const draw = (addObject: () => void) => () => {
    addObject();
    setActiveTool("select");
  };

  const nudge = (x: number, y: number) => (event: KeyboardEvent) => {
    const object = canvas?.getActiveObject();
    if (!object) return;

    const step = event.shiftKey ? 10 : 1;
    object.set({ left: object.left + x * step, top: object.top + y * step });
    object.setCoords();
    canvas?.renderAll();
    triggerAutoSave();
  };

  useShortcuts({
    "Alt+V": () => setActiveTool("select"),
    "Alt+R": draw(designer.addRectangle),
    "Alt+C": draw(designer.addCircle),
    "Alt+T": draw(designer.addTriangle),
    "Alt+L": draw(designer.addLine),
    "Alt+X": draw(designer.addText),
    "Alt+P": () => {
      setActiveTool("draw");
      designer.setDrawingMode(true);
    },
    "Alt+S": () => setActiveTool("shapes"),
    "Alt+K": () => setActiveTool("stickers"),
    "Alt+I": () => setActiveTool("assets"),
    "Alt+A": () => setActiveTool("ai-generator"),
    "Mod+Z": designer.undo,
    "Mod+Shift+Z": designer.redo,
    "Mod+Y": designer.redo,
    "Mod+S": () => designer.saveDesign(),
    "Mod+C": designer.copySelected,
    "Mod+X": designer.cutSelected,
    "Mod+V": designer.paste,
    "Mod+D": designer.duplicateSelected,
    "Mod+G": designer.groupSelected,
    "Mod+Shift+G": designer.ungroupSelected,
    "Mod+A": designer.selectAll,
    "Mod+=": designer.zoomIn,
    "Mod++": designer.zoomIn,
    "Mod+-": designer.zoomOut,
    "Mod+0": designer.resetZoom,
    "Mod+1": designer.fitToScreen,
    Delete: designer.deleteSelected,
    Backspace: designer.deleteSelected,
    Escape: designer.deselectAll,
    ArrowUp: nudge(0, -1),
    ArrowDown: nudge(0, 1),
    ArrowLeft: nudge(-1, 0),
    ArrowRight: nudge(1, 0),
  });
}
