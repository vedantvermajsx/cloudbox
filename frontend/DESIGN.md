# CloudBox interaction rules

Timing (styles/index.css): press 100ms, hover 140ms, enter 200ms, glide 240ms. One curve: --ease-snap. Exits are never slower than enters.

Components (components/ui.jsx)
- Switch: squash-and-stretch thumb. For settings that apply immediately.
- HoldButton: hold 700ms (pointer, Space or Enter) to confirm. Used for bulk delete via ConfirmDialog `hold`.
- PillTabs: one indicator glides between options. Used for file-type filters.
- Menu: opens from the trigger (transform-origin follows the button, flips above when there is no room).
- Skeleton handoff: placeholders match row geometry; loaded rows fade in (.handoff-in).

Laws applied
- Hick: row menu has 4 choices, destructive one split off by a divider; one primary button per view.
- Miller: file types in 6 pills, lists paged, bulk bar shows only count, clear and delete.
- Jakob: kebab menu at row end, checkbox at row start, search top, upload top right, theme at the far edge.
- Secondary action: Cancel and Share/Download use .btn2 (quiet); only the main action is filled.
- Contrast: text on the brand fill uses --color-on-brand (white on light, black on dark), both above 4.5:1.
