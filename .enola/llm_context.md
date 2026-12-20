# Architecture Snapshot

## Repository Map

| Module | Language | Symbols | Exported |
|--------|----------|---------|----------|
| `.` | typescript | 1 | 1 |
| `android/app/src/androidTest/java/com/getcapacitor/myapp` | java | 2 | 2 |
| `android/app/src/main/assets/public` | typescript | 1 | 0 |
| `android/app/src/main/assets/public/assets` | typescript | 10 | 3 |
| `android/app/src/main/java/app/alrafeeq` | java | 2 | 1 |
| `android/app/src/test/java/com/getcapacitor/myapp` | java | 2 | 2 |
| `public` | typescript | 1 | 0 |
| `src` | typescript | 10 | 4 |
| `src/lib` | typescript | 25 | 16 |
| `src/ui` | typescript | 5 | 3 |
| `tests` | typescript | 10 | 0 |

## Extraction Quality

- Files parsed: **31** / 117 seen (0 file(s) + 6 directory tree(s) skipped by ignore globs)
- Parse errors: 0

## Architecture Pattern

_No specific architecture pattern detected._

## Entry Points

_No entry points detected._

## Dependency Rules

- `.` -> `src/lib`
- `.` -> `src/ui`
- `src` -> `src/lib`

## Critical Modules

| Module | Fan-In | Fan-Out | Criticality |
|--------|--------|---------|-------------|
| `.` | 0 | 2 | low |
| `src/lib` | 2 | 0 | low |
| `src` | 0 | 1 | low |
| `src/ui` | 1 | 0 | low |

## Risk Zones

- **Cyclic dependency detected (3 modules)** (confidence: 100%): The following modules form a dependency cycle: src -> src/lib -> src/ui -> src. This can cause initialization issues, make refactoring harder, and indicates tight coupling.

---

*Generated at 2026-12-20T18:01:46Z in 593.7333ms. 196 facts, 10 insights.*
