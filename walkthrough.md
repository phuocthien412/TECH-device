# Theme Update Walkthrough

## Overview
Addressed user feedback regarding the interface being "too dark" by switching the default theme to Light Mode and refining the Dark Mode palette.

## Changes

### 1. Theme Configuration (`ThemeContext.tsx`)
- **Default Mode**: Changed from `dark` to `light`.
- **Dark Mode Palette**: Softened the background colors to reduce harsh contrast.
    - Background Default: Changed from `#09090b` (Zinc 950) to `#0f172a` (Slate 900).
    - Background Paper: Changed from `#18181b` (Zinc 900) to `#1e293b` (Slate 800).
- **Logic**: Updated `toggleColorMode` and local storage logic to respect the new default.

### 2. Global Styles (`index.css`)
- **Body Background**: Removed hardcoded `#09090b` background color to allow `CssBaseline` to handle it dynamically based on the selected mode.
- **Scrollbar**: Removed custom dark scrollbar styling to ensure visibility in Light Mode (reverted to native browser scrollbar).

### 3. Layout Styles (`App.css`)
- **Root**: Removed restrictive `max-width` and `text-align` styles to allow the dashboard to utilize the full screen width.

## Verification
- **Light Mode**: Now the default. The interface should appear bright and clean with `#f8fafc` background.
- **Dark Mode**: Still available via the toggle button in the top bar. It is now a softer dark blue/slate tone rather than deep black, improving readability and reducing eye strain.
