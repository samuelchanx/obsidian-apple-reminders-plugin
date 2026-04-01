# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an Obsidian plugin that integrates Apple Reminders into Obsidian via AppleScript. It only works on macOS devices.

## Build Commands

```bash
npm run dev       # Watch mode: builds and copies to test-vault/.obsidian/plugins/
npm run dev-build # Single development build (no watch)
npm run build     # Production build: runs TypeScript check, then esbuild
```

## Architecture

### Data Flow
1. `main.ts` registers a `apple-reminders` code block processor
2. YAML config is parsed (`AppleReminderSpec`) to determine list name, filters, and specific reminders
3. `RemindersDataService` executes AppleScript via `node-osascript` to interact with Reminders.app
4. Results flow into Lit Web Components (`ListElement`, `ReminderElement`) for rendering

### Key Files

| File | Purpose |
|------|---------|
| `src/main.ts` | Obsidian plugin entry point, registers code block processor |
| `src/data/apple-integration.ts` | Executes AppleScript with 30s timeout |
| `src/data/reminders-data.service.ts` | Service layer wrapping AppleScript calls |
| `src/data/utilities.ts` | Filter logic using chrono-node + moment.js |
| `src/ui/list.element.ts` | Lit component rendering a reminder list |
| `src/ui/reminder.element.ts` | Lit component for individual reminders |
| `src/models/shared.models.ts` | TypeScript interfaces |

### Services Pattern

`RemindersDataService` is a revealing module pattern (IIFE) that provides:
- `getList()`, `getReminders()`, `getOrCreateReminder()`, `toggleReminderDoneStatus()`
- `setLogger()` and `setSettings()` for dependency injection
- `fetchData()` aggregates list + reminders + custom reminders in parallel

### UI Components

All UI components extend **Lit** (`LitElement`) with `@customElement` decorators:
- `apple-list-element` - Renders a list with reminders and refresh button
- `apple-reminder-element` - Renders individual reminder with checkbox
- `apple-list-loading-bar` - SVG spinner

### AppleScript Integration

AppleScript commands are defined inline in `reminders-data.service.ts` and executed via `executor()` from `apple-integration.ts`. The `refreshReminder` function in the service is currently a no-op stub.

### Filtering

Date filters use **chrono-node** for natural language parsing (e.g., "today - next month") and **moment.js** for comparison. Priority filters use numeric values (1=high, 5=medium, 9=low).

### Auto-Refresh

Each code block creates an RxJS `interval` subscription that re-fetches data periodically. The interval is controlled by `settings.autoRefreshTime` (in seconds, default 60).

## Limitations

- Nested/indented reminders not supported (AppleScript limitation)
- `refreshReminder()` in RemindersDataService is unimplemented
- No test suite exists in this repository
