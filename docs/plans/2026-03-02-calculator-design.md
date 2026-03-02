# Calculator Webapp Design

**Date:** 2026-03-02
**Type:** Standard calculator (basic arithmetic)
**Stack:** React + Vite, plain CSS, no external UI libraries
**Style:** Clean / minimal

---

## Architecture

Single-page React/Vite app. No routing, no external UI libraries. Run locally with `npm run dev`.

## Component Structure

```
App
└── Calculator
    ├── Display         — shows current expression and result
    └── Keypad          — renders the button grid
        └── Button      — individual key (number, operator, action)
```

## State (in Calculator)

Three pieces of state (all strings or null):

- `display` — value shown on screen
- `operator` — pending operator (`+`, `-`, `×`, `÷`)
- `storedValue` — left-hand operand waiting for evaluation

## Logic Model

Immediate execution (left-to-right, like a physical calculator):
- Chaining operators auto-evaluates the pending operation first
- Pressing `=` repeatedly re-applies the last operator/operand
- Division by zero shows "Error"
- Decimal point guard prevents two dots in one number

## Key Behaviors

| Key   | Behavior                            |
|-------|-------------------------------------|
| `C`   | Clear all state                     |
| `+/-` | Toggle sign of current display      |
| `%`   | Divide current display by 100       |
| `=`   | Evaluate and repeat last op on hold |

## Layout (4×5 grid)

```
[ AC ] [ +/- ] [  % ] [  ÷ ]
[  7 ] [   8 ] [  9 ] [  × ]
[  4 ] [   5 ] [  6 ] [  - ]
[  1 ] [   2 ] [  3 ] [  + ]
[      0     ] [  . ] [  = ]
```

## Styling

- Light gray page background
- White rounded calculator card
- Rounded square buttons
- Orange accent color for operator keys (`÷`, `×`, `-`, `+`, `=`)
- Dark gray for action keys (`AC`, `+/-`, `%`)
- White/light for number keys
- Clean sans-serif font, large display text
