import type { PrintItem, SheetLayout, LayoutResult, Page, LayoutItem } from '../../shared/types';

export function calculateLayout(items: PrintItem[], layout: SheetLayout): LayoutResult {
  const { pageSize, spacingMm } = layout;
  // Standard margins, hardcoded for now, could be in SheetLayout later
  const marginMm = 10;

  const usableWidth = pageSize.width - (marginMm * 2);
  const usableHeight = pageSize.height - (marginMm * 2);

  // 1. Expand copies
  const expandedItems = items.flatMap(item => {
    return Array.from({ length: item.copies }).map(() => item);
  });

  const pages: Page[] = [];
  let currentPageItems: LayoutItem[] = [];
  let currentX = marginMm;
  let currentY = marginMm;
  let currentRowHeight = 0;

  const flushPage = () => {
    if (currentPageItems.length === 0) return;

    if (layout.drawCutLines) {
      const lines: import('../../shared/types').PdfLineInstruction[] = [];
      const gap = spacingMm / 2;

      // Draw cut lines
      const horizontalEdges = new Set<string>();
      const verticalEdges = new Set<string>();
      const corners = new Set<string>();

      // Collect all edges and corners to deduplicate them and form a perfect professional grid
      for (const item of currentPageItems) {
        const left = item.x - gap;
        const right = item.x + item.width + gap;
        const top = item.y - gap;
        const bottom = item.y + item.height + gap;

        const leftStr = left.toFixed(2);
        const rightStr = right.toFixed(2);
        const topStr = top.toFixed(2);
        const bottomStr = bottom.toFixed(2);

        horizontalEdges.add(`${topStr},${leftStr},${rightStr}`);
        horizontalEdges.add(`${bottomStr},${leftStr},${rightStr}`);

        verticalEdges.add(`${leftStr},${topStr},${bottomStr}`);
        verticalEdges.add(`${rightStr},${topStr},${bottomStr}`);

        corners.add(`${leftStr},${topStr}`);
        corners.add(`${rightStr},${topStr}`);
        corners.add(`${leftStr},${bottomStr}`);
        corners.add(`${rightStr},${bottomStr}`);
      }

      const crossRadius = 1.0; // mm (2mm total width for the center cross)
      const dashGap = 1.5; // mm gap from corner center to start of line
      const cornerMarkLen = 2.0; // mm length of the corner mark (starts after the gap)

      // Draw smart center registration crosses at every intersection
      corners.forEach(c => {
        const [cx, cy] = c.split(',').map(Number);
        
        let hasLeft = false;
        let hasRight = false;
        horizontalEdges.forEach(e => {
          const [y, x1, x2] = e.split(',').map(Number);
          // Use a tiny epsilon for float comparison just in case
          if (Math.abs(y - cy) < 0.01) {
            if (x1 < cx - 0.01 && x2 > cx - 0.01) hasLeft = true;
            if (x1 < cx + 0.01 && x2 > cx + 0.01) hasRight = true;
          }
        });

        let hasUp = false;
        let hasDown = false;
        verticalEdges.forEach(e => {
          const [x, y1, y2] = e.split(',').map(Number);
          if (Math.abs(x - cx) < 0.01) {
            if (y1 < cy - 0.01 && y2 > cy - 0.01) hasUp = true;
            if (y1 < cy + 0.01 && y2 > cy + 0.01) hasDown = true;
          }
        });

        // Draw the center cross arms ONLY in the directions that have edges!
        if (hasLeft) lines.push({ x1: cx - crossRadius, y1: cy, x2: cx, y2: cy, type: 'solid' });
        if (hasRight) lines.push({ x1: cx, y1: cy, x2: cx + crossRadius, y2: cy, type: 'solid' });
        if (hasUp) lines.push({ x1: cx, y1: cy - crossRadius, x2: cx, y2: cy, type: 'solid' });
        if (hasDown) lines.push({ x1: cx, y1: cy, x2: cx, y2: cy + crossRadius, type: 'solid' });
      });

      // Draw edges based on the selected style
      horizontalEdges.forEach(e => {
        const [y, x1, x2] = e.split(',').map(Number);
        const startX = x1 + dashGap;
        const endX = x2 - dashGap;

        if (endX > startX) {
          if (layout.cutLineStyle === 'dashed-grid') {
            lines.push({ x1: startX, y1: y, x2: endX, y2: y, type: 'dashed' });
          } else {
            // corner-marks: draw short solid lines at ends
            if (endX - startX > cornerMarkLen * 2) {
              lines.push({ x1: startX, y1: y, x2: startX + cornerMarkLen, y2: y, type: 'solid' });
              lines.push({ x1: endX - cornerMarkLen, y1: y, x2: endX, y2: y, type: 'solid' });
            } else {
              // Too short for separate corner marks, just connect them solidly
              lines.push({ x1: startX, y1: y, x2: endX, y2: y, type: 'solid' });
            }
          }
        }
      });

      verticalEdges.forEach(e => {
        const [x, y1, y2] = e.split(',').map(Number);
        const startY = y1 + dashGap;
        const endY = y2 - dashGap;

        if (endY > startY) {
          if (layout.cutLineStyle === 'dashed-grid') {
            lines.push({ x1: x, y1: startY, x2: x, y2: endY, type: 'dashed' });
          } else {
            // corner-marks
            if (endY - startY > cornerMarkLen * 2) {
              lines.push({ x1: x, y1: startY, x2: x, y2: startY + cornerMarkLen, type: 'solid' });
              lines.push({ x1: x, y1: endY - cornerMarkLen, x2: x, y2: endY, type: 'solid' });
            } else {
              lines.push({ x1: x, y1: startY, x2: x, y2: endY, type: 'solid' });
            }
          }
        }
      });

      pages.push({ items: currentPageItems, cutLines: lines });
    } else {
      pages.push({ items: currentPageItems });
    }

    currentPageItems = [];
    currentX = marginMm;
    currentY = marginMm;
    currentRowHeight = 0;
  };

  // 3. Bin-pack
  for (const item of expandedItems) {
    const itemW = item.targetDimensions.width;
    const itemH = item.targetDimensions.height;

    // Check if we need to wrap to next row
    if (currentX + itemW > marginMm + usableWidth) {
      // If even a single item is wider than the usable width, it will overflow
      // but let's assume valid targetDimensions for Phase 1.
      currentX = marginMm;
      currentY += currentRowHeight + spacingMm;
      currentRowHeight = 0;
    }

    // Check if we need to wrap to next page
    if (currentY + itemH > marginMm + usableHeight) {
      flushPage();
    }

    currentPageItems.push({
      printItemId: item.id,
      x: currentX,
      y: currentY,
      width: itemW,
      height: itemH,
    });

    currentX += itemW + spacingMm;
    currentRowHeight = Math.max(currentRowHeight, itemH);
  }

  flushPage();

  // Handle edge case where there are no items
  if (pages.length === 0) {
    pages.push({ items: [] });
  }

  return { pages };
}
