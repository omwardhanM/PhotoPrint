# Project Context: PhotoPrint (A4 Passport Photo Generator)

## 1. Overview & Core Philosophy
The **PhotoPrint (A4 Passport Photo Generator)** is a 100% client-side React application for generating print-ready sheets of passport/ID photos. 

**Core Principles:**
- **Privacy First:** No backend, no API calls, no cloud storage. All image processing happens locally in the browser using HTML5 Canvas and native APIs.
- **Performance & Memory Safe:** Handles high-resolution images by strictly managing `Blob`, `ObjectURL`, and `Canvas` lifecycles to prevent memory leaks and browser crashes.
- **Premium Native Feel:** (Upcoming in Phase 3) Must feel responsive, fast, and feature touch-friendly interactions (pinch-to-zoom, pan).
- **Engine-First Development:** The core logic (cropping, bin-packing, PDF generation) was built and stabilized *before* any production UI.

---

## 2. Architecture & Directory Structure
The project follows a **Feature-First Architecture** with a flat, domain-driven structure.

```text
src/
├── app/               # Orchestrator
│   ├── App.tsx        # Main application wireframe & debug viewer
│   ├── store.ts       # Global Zustand state management
│   └── styles.css     # Global baseline styles
├── features/          # Core business domains (Logic + UI paired)
│   ├── crop/          # cropImage.ts (math/canvas) & Crop.tsx (drag UI)
│   ├── pdf/           # generatePdf.ts (jsPDF engine) & Export.tsx (UI)
│   ├── sheet/         # arrangePhotos.ts (Bin-packing layout engine)
│   └── upload/        # Upload.tsx (File ingestion) & heicWorker.ts (WASM Decoder)
└── shared/
    └── types/         # Core Domain Models (index.ts)
```

---

## 3. Data Flow & Domain Entities (Glossary)
The app is driven by a unidirectional data flow managed by `Zustand` (`app/store.ts`).

1. **`SourceImage`**: The raw asset provided by the user. 
   - *Origin:* Upload component.
   - *Contains:* Original file metadata and an `ObjectURL` for UI rendering.
2. **`EditedImage`**: A cropped, processed version of a `SourceImage`.
   - *Origin:* Crop component.
   - *Contains:* A raw `Blob` (the actual JPEG data) and a temporary `previewUrl`.
3. **`PrintItem`**: The user's intent to print an `EditedImage`.
   - *Origin:* UI (Add to Sheet).
   - *Contains:* The target physical dimensions (e.g., 35x45mm) and number of `copies`.
4. **`SheetLayout`**: Physical constraints of the paper (e.g., A4).
   - *Contains:* Page size, spacing rules, cut-line preferences, and export quality.
5. **`LayoutItem` / `LayoutResult`**: The finalized blueprint.
   - *Origin:* `arrangePhotos.ts` (Layout Engine).
   - *Contains:* Exact X/Y coordinates in millimeters for every photo and cut-line on the page.
6. **`PdfInstruction` / `PdfPageInstruction`**: Dumb instructions for the PDF stamper.
   - *Origin:* Mapped from `LayoutResult` in `Export.tsx`.
   - *Contains:* The actual image `Blob` paired with X/Y/W/H coordinates.

---

## 4. The Engines: How It Works Under the Hood

### A. Upload & HEIC Engine (`features/upload/`)
- Intercepts uploaded files. Standard images are instantly converted to `ObjectURL`s.
- **HEIC Support:** If a `.heic` or `.heif` file is detected, it is sent to `heicWorker.ts` as an `ArrayBuffer`.
- **Zero-Bloat Web Worker:** The worker dynamically imports the `heic-decode` WASM library. Vite splits this into a separate 1.4MB chunk, ensuring standard users never download it.
- **Memory specific:** The worker extracts raw `ImageData` (bypassing heavy intermediate Blobs), paints it to an off-screen `<canvas>`, converts to a standard JPEG Blob, and instantly releases the canvas GPU memory.

### B. Crop Engine (`features/crop/cropImage.ts`)
- Draws the selected sub-rectangle of the original image to an off-screen HTML5 `<canvas>`.
- Converts the canvas to a JPEG `Blob`.
- **Memory specific:** Explicitly sets `canvas.width = 0; canvas.height = 0` immediately after `toBlob` finishes to release GPU memory.

### C. Layout Engine (Bin-Packing) (`features/sheet/arrangePhotos.ts`)
- **Bin-packing:** A linear O(n) algorithm that places photos left-to-right, wrapping to a new row when the width is exceeded, and wrapping to a new page when the height is exceeded.
- **Auto-Fill:** Simulated recursively in `Export.tsx`. It runs the layout engine repeatedly with increasing copy counts to perfectly pack exactly 1 sheet of paper without overflowing.
- **Cut-Lines Deduplication:** Generates horizontal/vertical edges and corner crosses. To avoid drawing duplicate lines where photos touch, it uses `Set<string>` with coordinates rounded to 2 decimals to deduplicate edges before passing them to the PDF engine.

### D. PDF Engine (`features/pdf/generatePdf.ts`)
- Uses `jsPDF`. The engine receives a list of blobs and millimeter coordinates.
- **Image Processing (`processImageForExport`):** 
  - Uses modern `createImageBitmap(blob)` for fast, memory-safe decoding without temporary ObjectURLs.
  - Resamples images via `<canvas>` if their resolution exceeds the requested Export Quality (e.g., 300 DPI), then converts to a base64 Data URL.
- **Image Caching (Critical!):** 
  - Maintains a `Map<Blob, { dataUrl, alias }>` during generation. 
  - If a user prints 30 copies of the same crop, the image data is converted to base64 and embedded into the PDF exactly **once** using a jsPDF alias (`img_0`). This keeps a 30-photo PDF at ~100KB instead of ~3MB.

---

## 5. Memory Management Guidelines (For AI Agents)
Because this app handles raw images entirely in-memory, you **MUST** respect the following rules when modifying code:

1. **ObjectURLs:** `URL.createObjectURL()` must always have a corresponding `URL.revokeObjectURL()`. 
   - Source images are revoked when deleted.
   - Edited images (crops) are revoked when deleted.
   - PDF preview URLs are revoked when `Export.tsx` unmounts or when a new PDF is generated.
2. **Canvas Cleanup:** Browsers are slow to garbage collect detached DOM canvases. If you create a temporary canvas to process an image, set its dimensions to `0` when done.
3. **Avoid `new Image()`:** Prefer `createImageBitmap(blob)` over creating an `Image` object and setting its `src` to an ObjectURL. It is asynchronous, non-blocking, and doesn't pollute the DOM string pool.

---

## 6. Current State & Next Steps (Phase 2 -> Phase 3)

### Current State (UI Structural Phase Completed)
- **Engine is rock solid.** The math, memory management, and PDF generation work perfectly.
- **Strictly Typed:** The project is under `strict: true` TypeScript rules. No `any` casts.
- **Zero bloat:** Unnecessary dependencies (like `uuid`, `html2canvas`) have been purged. Native APIs (like `crypto.randomUUID()`) are used instead.
- **UI Structure is wired up:** The 3-panel layout, tooltips, nested constraints, and interactive logic (e.g., disabling buttons until all images are cropped, hidden triggers) are fully functional and wireframed using Tailwind CSS. It is now ready for high-fidelity visual styling.

### Next Step: Phase 3 (Visual Design & Hi-Fi UI)
When the user asks to start building the UI, the goal is to transform the wireframed structure into a **premium, gorgeous, responsive interface**.

**AI Directives for Phase 3:**
1. **CRITICAL:** Before styling, you MUST read `docs/UI_STRUCTURE.md`. It contains the absolute source of truth for the DOM structure, hidden logic, and disabled states. Do not break structural nesting or `id`s.
2. Do not break the underlying engine logic. Only apply visual CSS/Tailwind styles.
3. `Export.tsx` is currently a 300+ line monolith. It can be split into smaller UI components (e.g., `SettingsPanel`, `PrintQueue`, `PdfPreviewer`) if needed for maintainability.
4. Retain the exact same data flow (Zustand store -> UI -> Engine).
5. Ensure the premium aesthetic is prioritized (smooth transitions, dark mode if requested, high-end styling).

## AI Development Rules (Reminder)
- Prioritize correctness over cleverness.
- Do not introduce new NPM dependencies unless explicitly approved by the user (especially avoid heavy libraries if native browser APIs suffice).
- Do not optimize prematurely, but never write code that causes memory leaks.
- Always consult this document if you are confused about how the PDF alias cache, the layout bin-packer, or the Blob lifecycles work.
