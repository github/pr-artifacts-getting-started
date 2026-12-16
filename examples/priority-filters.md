## What changed

The Launchpad release board adds a way to find and triage launch work without leaving the board:

- Search by task title or ID and combine the search with Team and Priority filters.
- See launch readiness across **all** tasks, even when filters narrow the board.
- Move tasks between status lanes in place. Status changes are saved in the browser and restored on reload.
- Add a task from the board with **Quick add**. New tasks start in To do with Medium priority.
- Press `/` anywhere on the board to jump to Search.
- Scan a dark dashboard with a compact readiness card, a filter bar, and purple and blue accents for priority and workflow status. On narrow screens the layout and lanes stack instead of scrolling sideways.

## Reviewer focus

- **Combined filters:** Engineering + High should show only **Review staging access** and **Confirm the rollback plan**. Searching for `  la-104  ` should narrow that to one task without changing the whole-board readiness count.
- **Status changes:** Move **Review staging access** to Done. It should appear in Done with focus on its status control, raise the whole-board completed count, and stay in Done after a reload.
- **Quick add:** Add two tasks in a row. Each should get a unique ID and appear in To do.
- **Empty results and reset:** Support + High should show an empty state. Reset should restore the full board and return focus to Search.
- **Mobile layout:** At 390 px, all controls and lanes should be reachable without horizontal scrolling.
