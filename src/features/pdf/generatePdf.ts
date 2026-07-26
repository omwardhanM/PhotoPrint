import { jsPDF } from 'jspdf';
import type { PdfPageInstruction, Dimensions, ExportQuality } from '../../shared/types';

export async function generatePdf(
  pages: PdfPageInstruction[],
  pageSize: Dimensions,
  options: { drawPhotoFrame: boolean, exportQuality?: ExportQuality }
): Promise<Blob> {
  const orientation = pageSize.width > pageSize.height ? 'landscape' : 'portrait';

  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: [pageSize.width, pageSize.height]
  });

  const imageCache = new Map<Blob, { dataUrl: string, alias: string }>();
  let imageAliasCounter = 0;

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];

    // jsPDF starts with one page automatically
    if (i > 0) {
      doc.addPage([pageSize.width, pageSize.height], orientation);
    }

    for (const item of page.items) {
      let cachedImage = imageCache.get(item.blob);
      if (!cachedImage) {
        const quality = options.exportQuality || { preset: 'original' };
        const dataUrl = await processImageForExport(item.blob, quality, item.width, item.height);
        
        cachedImage = {
          dataUrl,
          alias: `img_${imageAliasCounter++}`
        };
        imageCache.set(item.blob, cachedImage);
      }
      
      // Pass the alias so jsPDF reuses the embedded JPEG stream for duplicate images!
      doc.addImage(
        cachedImage.dataUrl, 
        'JPEG', 
        item.x, 
        item.y, 
        item.width, 
        item.height, 
        cachedImage.alias, 
        'NONE', 
        0
      );

      if (options.drawPhotoFrame) {
        // Draw thin black frame around the photo itself
        doc.setDrawColor(0, 0, 0); // Solid black
        doc.setLineWidth(0.2); // Thin frame
        doc.setLineDashPattern([], 0); // Solid line (reset any dashes)
        doc.rect(item.x, item.y, item.width, item.height);
      }
    }

    if (page.cutLines && page.cutLines.length > 0) {
      doc.setDrawColor(180, 180, 180); // Subtle light gray
      doc.setLineCap('round'); // Round caps look much more refined for dots/dashes

      for (const line of page.cutLines) {
        if (line.type === 'dashed') {
          doc.setLineDashPattern([0.4, 1.5], 0); // Micro dash, very fine gap
          doc.setLineWidth(0.1); // Ultra-thin hairline for guides
        } else {
          doc.setLineDashPattern([], 0); // Solid line for crosses and corner marks
          doc.setLineWidth(0.15); // Slightly thicker hairline for visibility
        }
        doc.line(line.x1, line.y1, line.x2, line.y2);
      }
    }

    // --- Watermark Logic ---
    let maxRight = 0;
    let maxBottom = 0;

    for (const item of page.items) {
      if (item.x + item.width > maxRight) maxRight = item.x + item.width;
      if (item.y + item.height > maxBottom) maxBottom = item.y + item.height;
    }

    // Add margin buffer
    maxRight += 5;
    maxBottom += 5;

    const emptySpaceRight = pageSize.width - maxRight;
    const emptySpaceBottom = pageSize.height - maxBottom;

    doc.setFont("helvetica", "normal");

    const text1 = "photoprint.pages.dev";
    const text2 = "Developed by Omwardhan Mishra";
    const url = "https://photoprint.pages.dev";

    if (orientation === 'landscape' && emptySpaceBottom > 20) {
      const textX = pageSize.width / 2;
      const textY = maxBottom + (emptySpaceBottom / 2);

      doc.setFontSize(10);
      doc.setTextColor(150, 150, 150);

      const t1Width = doc.getTextWidth(text1);
      doc.text(text1, textX - (t1Width / 2), textY);

      // Draw arrow
      const arrowX = textX + (t1Width / 2) + 2;
      const arrowY = textY - 1;
      doc.setDrawColor(150, 150, 150);
      doc.setLineWidth(0.3);
      doc.setLineDashPattern([], 0);
      doc.line(arrowX, arrowY, arrowX + 2.5, arrowY - 2.5);
      doc.line(arrowX + 2.5, arrowY - 2.5, arrowX + 2.5, arrowY - 0.5);
      doc.line(arrowX + 2.5, arrowY - 2.5, arrowX + 0.5, arrowY - 2.5);

      // Link
      doc.link(textX - (t1Width / 2), textY - 4, t1Width + 6, 6, { url });

      doc.setFontSize(8);
      const t2Width = doc.getTextWidth(text2);
      doc.text(text2, textX - (t2Width / 2), textY + 5);

    } else if (orientation === 'portrait' && emptySpaceRight > 20) {
      const textX = maxRight + (emptySpaceRight / 2);
      const textY = pageSize.height / 2;

      doc.setFontSize(10);
      doc.setTextColor(150, 150, 150);
      const t1Width = doc.getTextWidth(text1);

      doc.setFontSize(8);
      const t2Width = doc.getTextWidth(text2);

      // Center-align the two lines as a group.
      // Angle 90 (Bottom-to-Top). Tops of letters point LEFT.
      // Website is above attribution when rotated clockwise, so it sits closer to LEFT (smaller X).
      const line1X = textX - 1.5;
      const line2X = textX + 2.5;

      doc.setFontSize(10);
      const line1StartY = textY + (t1Width / 2);
      doc.text(text1, line1X, line1StartY, { angle: 90 });

      // Arrow immediately to the right (higher up, smaller Y) of the domain name
      const gap = 1.5; // ~4-5px gap
      const arrowBoxY = line1StartY - t1Width - gap;
      const arrowBoxX = line1X - 1; // Vertically centered with the text

      doc.setDrawColor(150, 150, 150);
      doc.setLineWidth(0.25);
      doc.setLineDashPattern([], 0);

      // Arrow points UP-LEFT (-X, -Y) to appear as North-East when rotated clockwise
      const tipX = arrowBoxX - 0.75;
      const tipY = arrowBoxY - 0.75;
      const baseX = arrowBoxX + 0.75;
      const baseY = arrowBoxY + 0.75;

      doc.line(baseX, baseY, tipX, tipY); // Stem
      doc.line(tipX, tipY, tipX + 1.2, tipY); // Right wing
      doc.line(tipX, tipY, tipX, tipY + 1.2); // Down wing

      // Link box covering both text and arrow
      doc.link(line1X - 3.5, arrowBoxY - 1.5, 5, t1Width + gap + 3, { url });

      doc.setFontSize(8);
      const line2StartY = textY + (t2Width / 2);
      doc.text(text2, line2X, line2StartY, { angle: 90 });
    }
  }

  return doc.output('blob');
}

function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Failed to read blob for PDF generation"));
    reader.readAsDataURL(blob);
  });
}

async function processImageForExport(blob: Blob, exportQuality: ExportQuality, targetWidthMm: number, targetHeightMm: number): Promise<string> {
  if (exportQuality.preset === 'original') {
    return blobToDataURL(blob);
  }

  let maxDpi = 300;
  let jpegQuality = 0.85;

  switch (exportQuality.preset) {
    case 'fast':
      maxDpi = 180;
      jpegQuality = 0.75;
      break;
    case 'good':
      maxDpi = 320;
      jpegQuality = 0.85;
      break;
    case 'best':
      maxDpi = 600;
      jpegQuality = 0.95;
      break;
    case 'custom':
      maxDpi = exportQuality.customDpi || 300;
      jpegQuality = exportQuality.customJpegQuality || 0.85;
      break;
  }

  const maxPxWidth = Math.ceil((targetWidthMm / 25.4) * maxDpi);
  const maxPxHeight = Math.ceil((targetHeightMm / 25.4) * maxDpi);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    return blobToDataURL(blob);
  }

  if (bitmap.width <= maxPxWidth && bitmap.height <= maxPxHeight && jpegQuality >= 0.95) {
    // Already smaller than target dimensions and high quality — skip resampling
    bitmap.close();
    return blobToDataURL(blob);
  }

  const ratio = Math.min(maxPxWidth / bitmap.width, maxPxHeight / bitmap.height);
  const scale = Math.min(1, ratio); // Never upscale
  const canvasWidth = Math.floor(bitmap.width * scale);
  const canvasHeight = Math.floor(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    bitmap.close();
    return blobToDataURL(blob);
  }

  ctx.drawImage(bitmap, 0, 0, canvasWidth, canvasHeight);
  bitmap.close();
  const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
  // Release canvas GPU memory
  canvas.width = 0;
  canvas.height = 0;
  return dataUrl;
}
