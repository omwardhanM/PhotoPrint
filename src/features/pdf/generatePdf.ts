import { jsPDF } from 'jspdf';
import type { PdfPageInstruction, Dimensions, ExportQuality } from '../../shared/types';
import qrCodeSvgRaw from '../../../assets/qr-code.svg?raw';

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

    const text1 = "photoprint.pages.dev";
    const devText = "Developed by ";
    const nameText = "Omwardhan Mishra";
    const url = "https://photoprint.pages.dev";

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    const t1Width = doc.getTextWidth(text1);

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    const devWidth = doc.getTextWidth(devText);
    doc.setFont("helvetica", "bold");
    const nameWidth = doc.getTextWidth(nameText);
    const t2Width = devWidth + nameWidth;

    const qrSize = 8.4;
    const gap = 3;
    const textBlockWidth = Math.max(t1Width, t2Width);
    const totalWidth = qrSize + gap + textBlockWidth;

    const canDrawBottom = emptySpaceBottom > 12;
    const canDrawRight = emptySpaceRight > 12;

    let drawAt = '';
    if (orientation === 'landscape') {
      if (canDrawBottom) drawAt = 'bottom';
      else if (canDrawRight) drawAt = 'right';
    } else {
      if (canDrawRight) drawAt = 'right';
      else if (canDrawBottom) drawAt = 'bottom';
    }

    if (drawAt === 'bottom') {
      const textX = pageSize.width / 2;
      const textY = maxBottom + (emptySpaceBottom / 2);
      
      const startX = textX - (totalWidth / 2);
      const textStartX = startX + qrSize + gap;
      
      // Convert QR Code to PNG and Draw
      const qrPngDataUrl = await svgToPngDataUrl(qrCodeSvgRaw, 256, 256);
      doc.addImage(qrPngDataUrl, 'PNG', startX, textY - 6.5, qrSize, qrSize);

      // Line 1
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(150, 150, 150);
      const l1X = textStartX + (textBlockWidth - t1Width) / 2;
      doc.text(text1, l1X, textY - 1.5);

      // Arrow
      const arrowX = l1X + t1Width + 2;
      const arrowY = textY - 2.5;
      doc.setDrawColor(150, 150, 150);
      doc.setLineWidth(0.3);
      doc.setLineDashPattern([], 0);
      doc.line(arrowX, arrowY, arrowX + 2.5, arrowY - 2.5);
      doc.line(arrowX + 2.5, arrowY - 2.5, arrowX + 2.5, arrowY - 0.5);
      doc.line(arrowX + 2.5, arrowY - 2.5, arrowX + 0.5, arrowY - 2.5);

      // Line 2
      doc.setFontSize(8);
      const l2X = textStartX + (textBlockWidth - t2Width) / 2;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(150, 150, 150);
      doc.text(devText, l2X, textY + 2.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(235, 94, 40); // #eb5e28
      doc.text(nameText, l2X + devWidth, textY + 2.5);

      // Link
      doc.link(startX, textY - 7, totalWidth, 12, { url });

    } else if (drawAt === 'right') {
      const textX = maxRight + (emptySpaceRight / 2);
      const textY = pageSize.height / 2;

      const startY = textY + (totalWidth / 2);
      const qrY = startY - qrSize;
      const textStartY = startY - qrSize - gap;
      const qrX = textX - (qrSize / 2);

      // Draw QR Code
      const qrPngDataUrl = await svgToPngDataUrl(qrCodeSvgRaw, 256, 256, -90);
      doc.addImage(qrPngDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

      // Line 1
      const line1StartX = textX - 1.5;
      const l1Y = textStartY - (textBlockWidth - t1Width) / 2;
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(150, 150, 150);
      doc.text(text1, line1StartX, l1Y, { angle: 90 });

      // Arrow
      const arrowBoxY = l1Y - t1Width - 1.5;
      const arrowBoxX = line1StartX - 1;
      doc.setDrawColor(150, 150, 150);
      doc.setLineWidth(0.25);
      doc.setLineDashPattern([], 0);
      const tipX = arrowBoxX - 0.75;
      const tipY = arrowBoxY - 0.75;
      const baseX = arrowBoxX + 0.75;
      const baseY = arrowBoxY + 0.75;
      doc.line(baseX, baseY, tipX, tipY);
      doc.line(tipX, tipY, tipX + 1.2, tipY);
      doc.line(tipX, tipY, tipX, tipY + 1.2);

      // Line 2
      const line2StartX = textX + 2.5;
      const l2Y = textStartY - (textBlockWidth - t2Width) / 2;
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(150, 150, 150);
      doc.text(devText, line2StartX, l2Y, { angle: 90 });
      doc.setFont("helvetica", "bold");
      doc.setTextColor(235, 94, 40); // #eb5e28
      doc.text(nameText, line2StartX, l2Y - devWidth, { angle: 90 });

      // Link
      doc.link(qrX - 2, textY - (totalWidth / 2), qrSize + 5, totalWidth, { url });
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

async function svgToPngDataUrl(svgString: string, width: number, height: number, rotationDegrees: number = 0): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('No canvas context'));
      
      if (rotationDegrees !== 0) {
        ctx.translate(width / 2, height / 2);
        ctx.rotate((rotationDegrees * Math.PI) / 180);
        ctx.translate(-width / 2, -height / 2);
      }
      
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/png');
      // Release canvas GPU memory
      canvas.width = 0;
      canvas.height = 0;
      resolve(dataUrl);
    };
    img.onerror = (e) => reject(new Error('Failed to load SVG: ' + e));
    const base64 = btoa(unescape(encodeURIComponent(svgString)));
    img.src = 'data:image/svg+xml;base64,' + base64;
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
