# UI/UX Structure & Architecture Guide

This document serves as the absolute source of truth for the **UI Structure, Layout, and User Flows** of the A4-PDF Passport Photo application. 
When proceeding to the **Visual Design / Hi-Fi UI phase**, AI agents must read this document to understand the context, states, and functionality of every single button, dropdown, and checkbox before applying styles.

---

## 1. Global Layout Architecture

The application uses a **3-Column Dashboard Layout** taking up the full screen height (100vh).
The columns are structured logically to guide the user left-to-right through the workflow:

1. **Left Panel (Upload & Manage):** `src/features/upload/Upload.tsx`
2. **Middle Panel (Crop & Edit):** `src/features/crop/Crop.tsx`
3. **Right Panel (Export Settings):** `src/features/pdf/Export.tsx`

---

## 2. Left Panel: Upload & Manage (`Upload.tsx`)

**Purpose:** Allows users to drag-and-drop raw image files and manage their uploaded sources.

### Structural Elements:
- **Header:** Application title and branding.
- **Dropzone Area:** 
  - A dashed/dotted bounding box to accept drag-and-drop files.
  - Contains an upload icon, a primary "Click to Upload" instruction, and subtext: *"Supports JPG, PNG, HEIC and more"*.
  - Hidden file input triggered by clicking the dropzone.
- **Uploaded Images List:**
  - A grid or vertical list of image thumbnails representing the `sourceImages` stored in the global state.
  - **Thumbnail Item:** 
    - Displays the raw image.
    - Has a "Remove" (X) button positioned typically in the top-right corner to delete the image from the app's memory.
    - Clicking the image thumbnail makes it the `activeImageId`, loading it into the Middle Panel for cropping.

---

## 3. Middle Panel: Crop & Edit (`Crop.tsx`)

**Purpose:** The core interaction zone where users draw precise aspect-ratio locked bounding boxes to crop their photos.

### Structural Elements:
- **Header/Controls:**
  - **Preset Selection:** A segmented control or dropdown to select standard passport sizes (e.g., "Standard Passport (35x45mm)", "US Passport (2x2in)", "Custom").
  - **Custom Size Inputs:** If "Custom" is selected, two number inputs (Width, Height) and a unit dropdown (`mm`, `in`, `cm`) appear.
- **Canvas Area:**
  - The container is designed to "shrink-wrap" tightly around the rendered image to ensure crop coordinates map perfectly to the pixels.
  - Displays the active high-res image scaled down using `object-contain`.
  - **Empty State Overlay:** When no crop box is drawn, a dark semi-transparent pill overlay sits in the center with the text: *"Click and drag to select crop area"*.
  - **Crop Box Overlay:** When the user clicks and drags, a blue bounding box is drawn over the image. It is aspect-ratio locked based on the chosen preset. It features 4 corner handles for visual clarity (currently non-resizable, purely visual).
  - **Image Navigation:** Overlaid at the bottom center of the canvas are "Previous" (Left Arrow) and "Next" (Right Arrow) buttons. These cycle through the `sourceImages` list. They are visually disabled (opacity reduced) if there is no previous or next image.
- **Action Buttons (Bottom Center):**
  - Grouped together in a flex layout.
  - **"Crop & Add to Print Queue" Button:**
    - State: Primary color (blue). 
    - Behavior: Generates a cropped high-res blob and saves it to the global `printItems` queue. 
    - Disabled State: Greyed out if the `cropBox` is empty (width = 0) or if the app is currently `isProcessing`. 
    - Text changes to *"Processing Image..."* during heavy operations.
  - **"Generate PDF" Button (Shortcut):**
    - State: Secondary color (white/light grey).
    - Behavior: Programmatically triggers a hidden button in the Right Panel to launch the PDF generation.
    - Disabled State: Stylistically disabled (`cursor-not-allowed`) if the user has NOT cropped every single uploaded image (`!allCropped`). 
    - Interactivity: Even when visually disabled, it is clickable. If clicked while disabled, it fires a native browser `alert()` stating: *"Please crop all uploaded photos before generating the PDF."*

---

## 4. Right Panel: Export Settings (`Export.tsx`)

**Purpose:** Configure how the cropped photos are laid out on the physical paper and preview the final output.

### Structural Elements:
- **Header:** "Export Settings".
- **Page Layout Section:**
  - **Paper Size Dropdown:** Options for "A4", "Letter", and "Legal".
  - **Gap Between Photos:** A slider to set spacing (0mm to 10mm).
- **Cut Lines Section:**
  - A visual selector (radio buttons or styled cards) for choosing the cut line style: "None", "Dashed Grid", or "Corner Marks".
- **Photo Settings Section:**
  - **Smart Auto-Fill & Arrange Checkbox:** 
    - Next to the label is a "?" icon. Hovering triggers a tooltip: *"Automatically fills and arranges as many photo copies as possible on a single page. Turn this off to manually choose the number of copies for each photo."*
  - **Manual Quantity Warning:**
    - Only visible when Smart Auto-Fill is ON.
    - A blue/info-styled box explaining that manual quantity controls are disabled because the app is maximizing paper space.
  - **Add Black Border Checkbox:** 
    - Next to the label is a "?" icon. Hovering triggers a tooltip: *"Draws a black frame around each photo."*
- **Print Items List (Manual Mode):**
  - Only visible when Smart Auto-Fill is OFF.
  - Displays a list of the cropped photos (`printItems`).
  - Each item has a (+ / -) counter to manually set how many copies of that specific photo should be printed.
- **Hidden Trigger Button:**
  - A hidden `<button id="generate-pdf-btn" className="hidden">` exists in the DOM. This is what the Middle Panel shortcut clicks to trigger the PDF generation logic (`handleGeneratePdf`).

### PDF Preview Modal (`Export.tsx`)
- **Trigger:** Opened when PDF generation completes and a Blob URL is created.
- **Backdrop:** Fixed position, full-screen, dark semi-transparent overlay with background blur.
- **Modal Container:** Max-width 5xl, rounded corners, overflow hidden.
- **Modal Header:**
  - Title: "PDF Preview" with an icon.
  - Controls (Right aligned):
    - **"Download PDF" Button:** A styled `<a>` tag with the `download` attribute pointing to the Blob URL.
    - **Close Button:** An "X" icon button that clears the Blob URL state, closing the modal.
- **Modal Body:**
  - An `<iframe>` that spans the remaining height of the modal, displaying the native browser PDF viewer with the generated blob.

---

## Context for AI UI/UX Designers
When tasked with skinning or redesigning the UI:
1. **Preserve Logic:** Do not change HTML element structures that rely on `id`s (like `generate-pdf-btn`) or structural DOM nesting that handles clicks on disabled elements (like the middle panel Generate PDF button).
2. **Tooltip Architecture:** Tooltips currently use group-hover CSS (`group/tooltip`, `group-hover/tooltip:block`). Keep this Tailwind logic intact or migrate it to a robust library like Radix UI / Floating UI if requested.
3. **Canvas Constraints:** The `<img>` in the middle panel MUST dictate the width of its wrapper container so that `getBoundingClientRect()` accurately measures the rendered pixels. Do not force the image container to stretch `w-full` if the image inside it is smaller.
4. **State Feedback:** Ensure that disabled states (opacity, cursor) are clearly communicated through the theme design, and active states (processing, generating) have clear visual spinners or loaders.
