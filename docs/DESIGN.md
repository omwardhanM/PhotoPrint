## Overview

PhotoPrint (A4-PDF) is a browser-based, fully offline, privacy-first PDF generator for passport and ID photos. It is engineered as a utility, but deliberately rejects the weightless, generic feel of modern SaaS dashboards. Instead, its visual language is built around **"Mechanical Precision meets Digital Warmth."** 

Every page opens on a deep, warm carbon canvas (`{colors.canvas}` — `#11100f`). The aesthetic is highly physical and tactile. Panels and buttons don't just float; they appear machined and recessed, utilizing heavy drop shadows and sharp inner highlights (`{component.tactile-panel}`, `{component.tactile-btn}`). The application feels like a piece of high-end photography hardware sitting on a darkroom desk.

The environment is strictly dark-mode with no light-mode alternative. The interface exudes absolute security and offline reliability. To counteract the heavy, industrial charcoal tones, a searing "Spicy Paprika" orange (`{colors.accent}` — `#eb5e28`) acts as the singular source of energy and branding, used sparingly for active states and highlights.

Typography is architectural. Rather than friendly conversational prose, the system relies on highly tracked, uppercase micro-labels (`{typography.label-uppercase}`) to mimic the precise engravings found on camera lenses or aviation instruments. 

**Key Characteristics:**
- Near-pitch-black canvas (`{colors.canvas}` — `#11100f`) paired with off-white floral text (`{colors.ink}` — `#fffcf2`). There is no light mode.
- Neu-skeumorphic depth: The system relies on custom tactile CSS classes (`tactile-panel`, `tactile-recessed`, `tactile-btn`) that simulate physical thickness, inner light, and mechanical depression when clicked.
- Strict 3-pane architectural layout. The UI never scrolls globally; it behaves like a fullscreen native application.
- Minimal colour palette. The Spicy Paprika (`{colors.accent}`) orange provides the only brand voltage, while Emerald Green (`{colors.success}`) is strictly reserved for privacy-first security indicators.
- Display text uses tight tracking, while structural metadata uses extremely wide tracking (`tracking-[0.2em]`) in small caps.

## Colors

### Brand & Accent
- **Spicy Paprika** (`{colors.accent}` — `#eb5e28`): The brand's signature accent. Used for primary actions, active states, active borders, and glowing accents. The singular source of creative warmth.
- **Floral White** (`{colors.ink}` — `#fffcf2`): The primary text and foreground color. Slightly warm to avoid the harshness of pure `#ffffff`.

### Surface
- **Canvas** (`{colors.canvas}` — `#11100f`): The default desk/page background. A very dark, warm carbon black.
- **Surface** (`{colors.surface}` — `#252422` / `zinc-900`): The base elevation for structural panels, sidebars, and main containers.
- **Surface Elevated** (`{colors.surface-elevated}` — `#403d39` / `zinc-800`): Used for interactive cards, inner wells, and unselected segmented control backgrounds. 
- **Glass Surface** (`{colors.surface-glass}` — `bg-zinc-800/95`): Used exclusively with `backdrop-blur-md` for ethereal, floating tooltips (like the privacy badge).

### Text
- **Ink** (`{colors.ink}` — `#fffcf2`): Primary text colour.
- **Body / Secondary** (`{colors.body}` — `#bfb7ae` / `zinc-300`): Standard inactive text or secondary list items.
- **Muted** (`{colors.muted}` — `#8c857b` / `zinc-500`): Structural labels, tiny metadata, and footer credits.

### Borders & Dividers
- **Divider Soft** (`{colors.border-soft}` — `border-zinc-800/50`): Used universally to separate structural zones (sidebars vs workspace) and outline tactile panels.
- **Divider Strong** (`{colors.border-strong}` — `border-zinc-700/50`): Used for higher-contrast borders on image thumbnails or input fields.

### Semantic
- **Success / Secure** (`{colors.success}` — `#10b981` / `emerald-500`): Used exclusively for the "Processed locally" privacy badge and the completion checkmarks on cropped photos. Communicates safety and offline processing.

## Typography

### Font Family
The system utilizes **Outfit** as its primary sans-serif workhorse, falling back to standard system sans-serif (`system-ui, -apple-system, BlinkMacSystemFont`). Outfit's geometric nature complements the precision-machined aesthetic of the UI.

### Hierarchy

| Token | Size | Weight | Tracking | Use |
|---|---|---|---|---|
| `{typography.display-lg}` | 24px (`text-2xl`) | 800 (extrabold) | Tight | Brand wordmark ("PhotoPrint"), rendered with a metallic gradient mask. |
| `{typography.heading-md}` | 14px (`text-sm`) | 700 (bold) | Normal | Image filenames, primary button labels, active state text. |
| `{typography.body-sm}` | 14px (`text-sm`) | 500/600 (medium/semibold) | Normal | Body text inside tooltips or secondary descriptions. |
| `{typography.label-uppercase}` | 11px-12px (`text-xs`) | 600 (semibold) | `0.1em` | Standard section headers ("Upload Image", "Gallery", "Export Settings"). |
| `{typography.label-micro}` | 10px-11px | 700 (bold) | `0.2em` / `0.25em` | Architectural metadata ("Print-Ready PDF Sheets", "Adjust Composition"). The extreme tracking feels like engraved technical text. |

### Principles
- **Micro-labelling over prose:** The UI relies heavily on highly-tracked, tiny uppercase labels (`{typography.label-micro}`) paired with Lucide icons. We do not use conversational sentences to guide the user.
- **Tight vs. Loose:** Large display headers (like the logo) are tracked tightly. Tiny structural labels are tracked extremely loosely. The contrast creates the mechanical tension.

## Layout

### Grid & Container
- **3-Pane Architecture:** The layout is divided into three strict zones, mimicking native professional software (e.g., Lightroom).
  - **Left Sidebar:** 340px to 370px wide. Houses the input bin (Upload, Gallery).
  - **Right Sidebar:** 400px to 420px wide. Houses the output press (Settings, Export).
  - **Center Stage:** Fluid. Takes the remaining space. Houses the composition tools (Crop).
- **Fullscreen Native:** The `<body>` and `#root` are locked to `h-screen overflow-hidden`. The page never scrolls globally. Only the inner sidebars and center workspace scroll vertically (`overflow-y-auto`).

### Spacing System
- **Generous internal padding:** Panels use `p-6` (24px) or `p-8` (32px) to prevent the dark UI from feeling claustrophobic.
- **Rhythm:** Elements within a section use `gap-2` (8px) for tight groupings (icon + text), and `gap-8` (32px) between major functional blocks.

## Elevation & Depth

| Level | Treatment | Use |
|---|---|---|
| 0 — Flat Floor | `{colors.canvas}` (`#11100f`) | The center workspace background. |
| 1 — Structural Surface | `{colors.surface}` (`bg-zinc-900`) + `{colors.border-soft}` | The left and right sidebars. |
| 2 — Tactile Panel | `{colors.surface}` + `{component.tactile-panel}` shadow | Floating containers, settings blocks, gallery image wrappers. |
| -1 — Recessed Well | `bg-black/60` + `{component.tactile-recessed}` inner shadow | Segmented control tracks, number input containers. Elements appear carved into the surface. |
| 3 — Tactile Button | `{colors.surface-elevated}` + `{component.tactile-btn}` shadow | Clickable actions. Imitates physical mass and thickness. |
| 4 — Accent Glow | `box-shadow: 0 0 20px rgba(235, 94, 40, 0.2)` | Accent buttons (`tactile-btn-accent`) or active selections. Emits LED-like light. |
| 5 — Glassmorphism | `bg-zinc-800/95` + `backdrop-blur-md` | Floating tooltips. The only non-solid surface in the system. |

The system uses **Neu-skeumorphism**. Depth is created through explicit shadow physics (top inner highlights + heavy bottom drop shadows). Flat design is intentionally rejected.

## Shapes

### Border Radius Scale

| Token | Value | Use |
|---|---|---|
| `{rounded.none}` | 0px | Sidebar structural borders meeting the canvas, fullscreen edges. |
| `{rounded.md}` | 6px | Tiny inner elements, checkboxes. |
| `{rounded.lg}` | 8px | Inner sliding pills, buttons inside segmented controls. |
| `{rounded.xl}` | 12px | All structural cards, `{component.tactile-panel}`, input wells, gallery thumbnails. This is the dominant radius. |
| `{rounded.full}` | 9999px | Status dots, privacy indicator icons. |

## Components

### Containers & Surfaces

**`tactile-panel`**
- Background `{colors.surface}` (`zinc-900`), border `{colors.border-soft}`, `rounded.xl`.
- Employs a custom CSS shadow: `inset 0 1px 0 0 rgba(255, 255, 255, 0.04), 0 8px 24px rgba(0, 0, 0, 0.4)`.
- Used for grouping settings (e.g., Export Settings block, Gallery Image blocks). The inner top-highlight gives it physical thickness.

**`tactile-recessed`**
- Background `bg-black/60`, border `{colors.border-soft}`, `rounded.xl`.
- Employs custom CSS inner shadow: `inset 0 2px 6px rgba(0, 0, 0, 0.54), inset 0 1px 2px rgba(0, 0, 0, 0.72)`.
- Used as a track for segmented controls or background wells for inputs.

### Buttons & Inputs

**`tactile-btn`** (Standard Action)
- Background `{colors.surface-elevated}` (`bg-zinc-800`), `rounded.lg`.
- CSS shadow: Extruded box shadow with inner highlights.
- **Crucial Interaction:** On `:active`, the shadow disappears, and the button physically translates down (`translateY(2px)`) to mimic a mechanical switch being depressed.

**`tactile-btn-accent`** (Primary Action)
- Background `{colors.accent}`, text white, `rounded.xl`.
- CSS shadow: Extruded box shadow + an orange LED glow (`0 4px 12px rgba(235, 94, 40, 0.35)`).
- Used solely for the final "Generate PDF" action or highly critical paths.

**`segmented-control`**
- Replaces native `<select>` dropdowns.
- Outer container uses `{component.tactile-recessed}`.
- Inner "pill" background dynamically slides (`transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]`) behind text labels. Text transitions to `{colors.ink}` when active, or `{colors.muted}` when inactive.

### Signature Components

**`privacy-tooltip`**
- A hovering glassmorphic panel (`backdrop-blur-md bg-zinc-800/95`) triggered by the "Processed locally" shield icon.
- Uses `{colors.success}` emerald dots to list privacy guarantees. Reminds the user that the app operates entirely offline.

**`dynamic-watermark`**
- Embedded in the generated PDF. Calculates the physical layout of the photos and dynamically places a highly-branded "photoprint.pages.dev" watermark in the safest empty margin (prioritizing the right side, falling back to the bottom) to avoid overlapping the photos.

## Do's and Don'ts

### Do
- Maintain the strict 3-pane native-app layout. Treat the browser as an application window, not a scrolling web document.
- Use `{component.tactile-panel}` and `{component.tactile-btn}` for all new interactive surfaces to maintain the physical, mechanical feel.
- Apply extreme letter-spacing (`tracking-[0.2em]` or `tracking-widest`) and uppercase styling to structural labels and section headers.
- Lean on Lucide React icons to pair with `{typography.label-micro}` headers.
- Continue using the sliding pill `segmented-control` pattern for mutually exclusive choices instead of standard dropdowns.

### Don't
- Don't use flat, borderless colored rectangles for buttons. They must have tactile depth.
- Don't introduce pure white (`#ffffff`) or pure black (`#000000`) surfaces. Stick to the Carbon and Floral White scales.
- Don't introduce new brand colors. Spicy Paprika (`#eb5e28`) is the only acceptable accent.
- Don't use standard scrollbars. Always apply the `.custom-scrollbar` class to scrolling containers to keep them dark and recessed.
- Don't add cloud sync, analytics, or server-side calls. The identity relies fundamentally on client-side, offline execution.

## Responsive Behavior

### Breakpoints
- **Desktop (≥ 1024px):** The full 3-pane architecture is active. Left sidebar (340-370px), Center Stage, Right sidebar (400-420px).
- **Mobile/Tablet (< 1024px):** The current architecture is explicitly designed for desktop/laptop screens where complex cropping and layout configuration happen. If expanded to mobile, the 3-pane layout must **not** blindly stack. It should be re-architected into a stepped wizard or tabbed interface to preserve the un-scrollable native app feel.

### Touch Targets
- Segmented control buttons and standard buttons ship with generous padding (`py-2`, `px-4`), ensuring hit areas remain well above 44px.

### Component Scaling
- The segmented controls explicitly use fixed widths on desktop (`sm:w-[480px]`) to ensure the CSS grid columns divide perfectly equally. On smaller screens, they revert to fluid widths (`w-full`).
- Images in the Gallery sidebar use fixed `14x14` (56px) thumbnail containers to maintain structural rhythm regardless of aspect ratio.
