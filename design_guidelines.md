# PLC Unblocker Design Guidelines

## Design Approach

**System Selection:** Hybrid approach combining developer tool patterns (VS Code, Linear) with modern web application design for a professional, high-tech aesthetic suitable for automation engineers.

**Core Principle:** Clean, function-first interface that prioritizes code readability and conversion workflow efficiency.

---

## Typography

**Primary Font:** Inter or IBM Plex Sans (via Google Fonts CDN)
- Headings: 600 weight, sizes 24px (h1), 18px (h2)
- Body text: 400 weight, 14px
- UI labels: 500 weight, 13px

**Code Font:** JetBrains Mono or Fira Code (via CDN)
- Code areas: 400 weight, 14px
- Line height: 1.6 for optimal code readability

---

## Layout System

**Spacing Units:** Tailwind primitives - 2, 4, 6, 8, 12, 16, 24
- Component padding: p-6, p-8
- Element gaps: gap-4, gap-6
- Section margins: mb-8, mb-12

**Grid Structure:**
- Single-column layout with centered container (max-w-7xl)
- Two-panel horizontal split for input/output (grid-cols-2 on desktop)
- Full width panels on mobile (grid-cols-1)

---

## Component Library

### Main Layout
**App Container:**
- Full viewport height layout
- Fixed header with tool branding
- Main conversion workspace below
- No footer needed (utility tool)

### Header
- Sticky top bar (h-16)
- Logo/title: "PLC Unblocker" with icon (gear or circuit symbol from Heroicons)
- Subtitle: "S7-300 STL → S7-1500 SCL Converter"
- Clean, minimal chrome

### Conversion Workspace
**Two-Panel Layout:**
- Left Panel: STL Input
  - Label: "Input STL Code (S7-300)"
  - Large textarea with monospace font
  - Placeholder text with example STL snippet
  - Character count indicator (bottom-right)
  
- Right Panel: SCL Output
  - Label: "Generated SCL Code (S7-1500)"
  - Read-only code display area
  - Copy to clipboard button (top-right corner)
  - Empty state: Subtle message "Converted code will appear here"

**Panel Styling:**
- Rounded borders (rounded-lg)
- Code areas with subtle inset appearance
- Syntax-appropriate backgrounds (darker for code editor feel)
- Min height: 60vh for comfortable viewing

### Convert Button
- Centered between panels (desktop) or below input (mobile)
- Large, prominent size: px-8 py-4
- Text: "Convert to SCL" with arrow icon
- Loading state: Spinner replaces text, button disabled

### State Indicators

**Loading State:**
- Skeleton pulse animation in output panel
- "Converting..." text with animated dots
- Disabled convert button

**Error State:**
- Error banner above output panel
- Icon + error message from API
- Retry option maintains user's input

**Success State:**
- Smooth fade-in of converted code
- Success icon briefly appears (checkmark)
- Auto-focus on output for immediate review

### Code Display Features
- Line numbers in gutter (subtle, non-selectable)
- Monospace formatting preserved
- Horizontal scroll if needed (no text wrapping)
- Syntax highlighting optional but not critical

---

## Interaction Patterns

**Primary Flow:**
1. User pastes STL code into left panel
2. Click convert button (center)
3. Loading state activates
4. Result appears in right panel
5. Copy button enables for output

**Keyboard Shortcuts:**
- Ctrl/Cmd + Enter: Trigger conversion
- Ctrl/Cmd + K: Clear input
- Ctrl/Cmd + C (in output): Copy result

---

## Visual Hierarchy

**Primary Focus:** Input textarea and Convert button - largest, most prominent
**Secondary:** Output panel and copy functionality
**Tertiary:** Header branding and labels

**Contrast Strategy:**
- High contrast for code text on backgrounds
- Medium contrast for labels and metadata
- Low contrast for dividers and borders

---

## Icons

**Library:** Heroicons (outline style via CDN)
- Convert button: ArrowRightIcon
- Copy: ClipboardDocumentIcon
- Loading: ArrowPathIcon (spinning)
- Error: ExclamationCircleIcon
- Success: CheckCircleIcon
- Logo: CogIcon or CpuChipIcon

---

## Responsive Behavior

**Desktop (lg:):** Side-by-side two-panel layout
**Tablet (md:):** Maintain two-panel but reduce spacing
**Mobile:** Stack vertically - input above, button below, output last

**Critical Breakpoints:**
- Mobile: Single column, full width panels
- Desktop: 50/50 split panels with 24px gap

---

## Professional High-Tech Aesthetic

- Clean lines, generous whitespace
- Technical precision in alignment and spacing
- Industrial sans-serif typography
- Code-editor inspired interface elements
- Minimal decorative elements - focus on functionality
- Subtle depth through borders, not shadows
- Professional tool appearance, not consumer app

---

## Images

**No hero image required** - this is a utility tool, not a marketing page. The interface itself is the experience.