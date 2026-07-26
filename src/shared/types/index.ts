// --- Domain Identifiers & Primitives ---
export type Id = string;

export interface Dimensions {
  width: number;
  height: number;
  unit: 'mm' | 'in';
}


// --- Domain Entities ---

/**
 * Represents the raw, immutable asset provided by the user.
 * Owned by: Upload Feature
 */
export interface SourceImage {
  id: Id;
  url: string;       // Original ObjectURL (e.g. from File API)
  filename: string;
  width: number;     // Original image width in pixels
  height: number;    // Original image height in pixels
  mimeType: string;
  size: number;      // File size in bytes
}

/**
 * Represents the mathematical transformation (crop) applied to a source asset.
 * Owned by: Crop Feature
 */
export interface EditedImage {
  id: Id;
  sourceImageId: Id;
  cropArea: { x: number; y: number; width: number; height: number };
  blob: Blob;        // The canonical cropped image data
  previewUrl: string; // Transient ObjectURL for UI rendering
  targetDimensions: Dimensions; // Selected crop dimensions (e.g. 35x45 or 51x51)
  width: number;     // Cropped image width in pixels
  height: number;    // Cropped image height in pixels
  mimeType: string;
  size: number;
}

/**
 * Represents the user's intent to print an edited image.
 * Owned by: Sheet Feature (User Configuration)
 */
export interface PrintItem {
  id: Id;
  editedImageId: Id;
  targetDimensions: Dimensions;
  copies: number;
}

export interface ExportQuality {
  preset: 'fast' | 'good' | 'best' | 'original' | 'custom';
  customDpi?: number;
  customJpegQuality?: number;
}

/**
 * Represents the physical constraints of the paper and global styling rules.
 * Owned by: Sheet Feature (User Configuration)
 */
export interface SheetLayout {
  pageSize: Dimensions;
  spacingMm: number;
  drawCutLines: boolean;
  cutLineStyle?: 'dashed-grid' | 'corner-marks';
  drawPhotoFrame: boolean;
  exportQuality: ExportQuality;
}

/**
 * Represents a single positioned item on a page.
 * Owned by: Sheet Feature (Layout Engine)
 */
export interface LayoutItem {
  printItemId: Id;
  x: number; // in mm
  y: number; // in mm
  width: number; // in mm
  height: number; // in mm
}

export interface PdfLineInstruction {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  type?: 'solid' | 'dashed';
}

export interface Page {
  items: LayoutItem[];
  cutLines?: PdfLineInstruction[];
}

/**
 * Represents the finalized, completely resolved blueprint.
 * Output of: Layout Engine
 */
export interface LayoutResult {
  pages: Page[];
}

/**
 * Dumb instruction for the PDF stamper.
 * Consumed by: PDF Engine
 */
export interface PdfInstruction {
  blob: Blob;
  x: number; // in mm
  y: number; // in mm
  width: number; // in mm
  height: number; // in mm
}

export interface PdfPageInstruction {
  items: PdfInstruction[];
  cutLines?: PdfLineInstruction[];
}
