## What changed

The Launchpad release board adds a way to find and triage launch work without leaving the board:

- Search by task title or ID and combine the search with Team and Priority filters.
- See launch readiness across **all** tasks, even when filters narrow the board.
- Move tasks between status lanes in place. The readiness meter and lane counts update immediately. Status changes last until the page is reloaded.
- Scan a dark dashboard with a compact readiness card, a filter bar, and purple and blue accents for priority and workflow status. On narrow screens the layout and lanes stack instead of scrolling sideways.

## Reviewer focus

- **Combined filters:** Engineering + High should show only **Review staging access** and **Confirm the rollback plan**. Searching for `  la-104  ` should narrow that to one task without changing the whole-board readiness count.
- **Status changes:** Move **Review staging access** to Done. It should leave To do, appear in Done with focus on its status control, and raise the whole-board completed count from three to four. Reloading should restore the sample board.
- **Empty results and reset:** Support + High should show an empty state. Reset should restore all nine tasks and return focus to Search.
- **Mobile layout:** At 390 px, all controls and lanes should be reachable without horizontal scrolling.
