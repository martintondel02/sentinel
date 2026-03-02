# Calculator Webapp Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a standard React/Vite calculator webapp with basic arithmetic using the immediate-execution model.

**Architecture:** Custom `useCalculator` hook holds all state/logic; composed into Display + Keypad + Button components, assembled in Calculator. Vitest + React Testing Library for testing throughout.

**Tech Stack:** React 18, Vite, Vitest, @testing-library/react, @testing-library/jest-dom, plain CSS (no UI libraries)

---

### Task 1: Scaffold Vite + React project

**Files:**
- Create: `calculator/` (project root, created by Vite)

**Step 1: Scaffold the project**

Run in `/home/martintondel/Claude-Code/`:
```bash
npm create vite@latest calculator -- --template react
cd calculator
npm install
```
Expected: `calculator/` directory with React boilerplate, no errors.

**Step 2: Install testing dependencies**

```bash
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

**Step 3: Configure Vitest in vite.config.js**

Replace `calculator/vite.config.js` contents:
```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
})
```

**Step 4: Create test setup file**

Create `calculator/src/test/setup.js`:
```js
import '@testing-library/jest-dom'
```

**Step 5: Add test scripts to package.json**

In `calculator/package.json`, add to the `"scripts"` block:
```json
"test": "vitest",
"test:run": "vitest run"
```

**Step 6: Clear boilerplate**

Delete: `calculator/src/App.css`, `calculator/src/assets/` (whole dir), `calculator/public/vite.svg`

Replace `calculator/src/App.jsx`:
```jsx
import Calculator from './components/Calculator'

function App() {
  return <Calculator />
}

export default App
```

Replace `calculator/src/index.css` with an empty file (will be filled in Task 7).

**Step 7: Verify dev server starts**

```bash
npm run dev
```
Expected: Vite dev server starts at http://localhost:5173. Console shows no errors (blank page is fine).

**Step 8: Commit**

```bash
cd /home/martintondel/Claude-Code
git add calculator/
git commit -m "feat: scaffold React/Vite calculator with Vitest"
```

---

### Task 2: Button component (TDD)

**Files:**
- Create: `calculator/src/components/Button.jsx`
- Test: `calculator/src/components/Button.test.jsx`

**Step 1: Write the failing test**

Create `calculator/src/components/Button.test.jsx`:
```jsx
import { render, screen, fireEvent } from '@testing-library/react'
import Button from './Button'

describe('Button', () => {
  it('renders its label', () => {
    render(<Button label="7" onClick={() => {}} />)
    expect(screen.getByText('7')).toBeInTheDocument()
  })

  it('calls onClick with the label when clicked', () => {
    const handleClick = vi.fn()
    render(<Button label="+" onClick={handleClick} />)
    fireEvent.click(screen.getByRole('button'))
    expect(handleClick).toHaveBeenCalledWith('+')
  })

  it('sets data-variant attribute', () => {
    render(<Button label="÷" onClick={() => {}} variant="operator" />)
    expect(screen.getByRole('button')).toHaveAttribute('data-variant', 'operator')
  })

  it('sets data-wide attribute when wide prop is true', () => {
    render(<Button label="0" onClick={() => {}} wide />)
    expect(screen.getByRole('button')).toHaveAttribute('data-wide', 'true')
  })

  it('does not set data-wide when wide is false', () => {
    render(<Button label="1" onClick={() => {}} />)
    expect(screen.getByRole('button')).not.toHaveAttribute('data-wide')
  })
})
```

**Step 2: Run to verify it fails**

```bash
cd calculator && npm run test:run -- --reporter=verbose Button.test
```
Expected: FAIL — `Cannot find module './Button'`

**Step 3: Implement Button**

Create `calculator/src/components/Button.jsx`:
```jsx
function Button({ label, onClick, variant = 'number', wide = false }) {
  return (
    <button
      data-variant={variant}
      data-wide={wide ? 'true' : undefined}
      onClick={() => onClick(label)}
    >
      {label}
    </button>
  )
}

export default Button
```

**Step 4: Run tests to verify they pass**

```bash
npm run test:run -- --reporter=verbose Button.test
```
Expected: All 5 tests PASS.

**Step 5: Commit**

```bash
cd /home/martintondel/Claude-Code
git add calculator/src/components/
git commit -m "feat: add Button component with tests"
```

---

### Task 3: Display component (TDD)

**Files:**
- Create: `calculator/src/components/Display.jsx`
- Test: `calculator/src/components/Display.test.jsx`

**Step 1: Write the failing test**

Create `calculator/src/components/Display.test.jsx`:
```jsx
import { render, screen } from '@testing-library/react'
import Display from './Display'

describe('Display', () => {
  it('shows the current value', () => {
    render(<Display value="123" />)
    expect(screen.getByTestId('display')).toHaveTextContent('123')
  })

  it('shows 0 when value is empty string', () => {
    render(<Display value="" />)
    expect(screen.getByTestId('display')).toHaveTextContent('0')
  })

  it('shows Error string as-is', () => {
    render(<Display value="Error" />)
    expect(screen.getByTestId('display')).toHaveTextContent('Error')
  })
})
```

**Step 2: Run to verify it fails**

```bash
npm run test:run -- --reporter=verbose Display.test
```
Expected: FAIL — `Cannot find module './Display'`

**Step 3: Implement Display**

Create `calculator/src/components/Display.jsx`:
```jsx
function Display({ value }) {
  return (
    <div data-testid="display">
      {value || '0'}
    </div>
  )
}

export default Display
```

**Step 4: Run tests to verify they pass**

```bash
npm run test:run -- --reporter=verbose Display.test
```
Expected: All 3 tests PASS.

**Step 5: Commit**

```bash
cd /home/martintondel/Claude-Code
git add calculator/src/components/Display.jsx calculator/src/components/Display.test.jsx
git commit -m "feat: add Display component with tests"
```

---

### Task 4: useCalculator hook — core logic (TDD)

**Files:**
- Create: `calculator/src/hooks/useCalculator.js`
- Test: `calculator/src/hooks/useCalculator.test.js`

**Step 1: Write the failing tests**

Create `calculator/src/hooks/useCalculator.test.js`:
```js
import { renderHook, act } from '@testing-library/react'
import useCalculator from './useCalculator'

describe('useCalculator', () => {
  it('starts with display "0"', () => {
    const { result } = renderHook(() => useCalculator())
    expect(result.current.display).toBe('0')
  })

  it('inputs a single digit', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('5'))
    expect(result.current.display).toBe('5')
  })

  it('appends multiple digits', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('1'))
    act(() => result.current.inputDigit('2'))
    act(() => result.current.inputDigit('3'))
    expect(result.current.display).toBe('123')
  })

  it('replaces leading zero when digit is pressed', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('0'))
    act(() => result.current.inputDigit('5'))
    expect(result.current.display).toBe('5')
  })

  it('adds decimal point', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDecimal())
    expect(result.current.display).toBe('0.')
  })

  it('does not add a second decimal point', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDecimal())
    act(() => result.current.inputDigit('5'))
    act(() => result.current.inputDecimal())
    expect(result.current.display).toBe('0.5')
  })

  it('clears all state with clear()', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('9'))
    act(() => result.current.clear())
    expect(result.current.display).toBe('0')
  })

  it('toggles sign positive → negative', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('5'))
    act(() => result.current.toggleSign())
    expect(result.current.display).toBe('-5')
  })

  it('toggles sign negative → positive', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('5'))
    act(() => result.current.toggleSign())
    act(() => result.current.toggleSign())
    expect(result.current.display).toBe('5')
  })

  it('applies percentage (50 → 0.5)', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('5'))
    act(() => result.current.inputDigit('0'))
    act(() => result.current.percentage())
    expect(result.current.display).toBe('0.5')
  })

  it('adds two numbers', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('3'))
    act(() => result.current.inputOperator('+'))
    act(() => result.current.inputDigit('5'))
    act(() => result.current.calculate())
    expect(result.current.display).toBe('8')
  })

  it('subtracts two numbers', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('9'))
    act(() => result.current.inputOperator('-'))
    act(() => result.current.inputDigit('4'))
    act(() => result.current.calculate())
    expect(result.current.display).toBe('5')
  })

  it('multiplies two numbers', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('6'))
    act(() => result.current.inputOperator('×'))
    act(() => result.current.inputDigit('7'))
    act(() => result.current.calculate())
    expect(result.current.display).toBe('42')
  })

  it('divides two numbers', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('8'))
    act(() => result.current.inputOperator('÷'))
    act(() => result.current.inputDigit('4'))
    act(() => result.current.calculate())
    expect(result.current.display).toBe('2')
  })

  it('shows Error on division by zero', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('5'))
    act(() => result.current.inputOperator('÷'))
    act(() => result.current.inputDigit('0'))
    act(() => result.current.calculate())
    expect(result.current.display).toBe('Error')
  })

  it('chains operators: 3 + 5 × 2 = 16 (left-to-right)', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('3'))
    act(() => result.current.inputOperator('+'))
    act(() => result.current.inputDigit('5'))
    act(() => result.current.inputOperator('×'))  // evaluates 3+5=8 first
    act(() => result.current.inputDigit('2'))
    act(() => result.current.calculate())
    expect(result.current.display).toBe('16')
  })

  it('repeats last operation on successive equals presses', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('5'))
    act(() => result.current.inputOperator('+'))
    act(() => result.current.inputDigit('3'))
    act(() => result.current.calculate())  // → 8
    act(() => result.current.calculate())  // → 8 + 3 = 11
    expect(result.current.display).toBe('11')
  })

  it('trims trailing zeros from decimal results', () => {
    const { result } = renderHook(() => useCalculator())
    act(() => result.current.inputDigit('1'))
    act(() => result.current.inputOperator('÷'))
    act(() => result.current.inputDigit('2'))
    act(() => result.current.calculate())
    expect(result.current.display).toBe('0.5')
  })
})
```

**Step 2: Run to verify tests fail**

```bash
npm run test:run -- --reporter=verbose useCalculator.test
```
Expected: FAIL — `Cannot find module './useCalculator'`

**Step 3: Implement useCalculator hook**

Create `calculator/src/hooks/useCalculator.js`:
```js
import { useState } from 'react'

function evaluate(a, op, b) {
  const left = parseFloat(a)
  const right = parseFloat(b)
  switch (op) {
    case '+': return left + right
    case '-': return left - right
    case '×': return left * right
    case '÷': return right === 0 ? null : left / right
    default:  return right
  }
}

function formatResult(num) {
  if (num === null) return 'Error'
  // Strip floating-point noise (e.g. 0.1+0.2 = 0.30000000000000004)
  return parseFloat(num.toPrecision(12)).toString()
}

export default function useCalculator() {
  const [display, setDisplay]               = useState('0')
  const [operator, setOperator]             = useState(null)
  const [storedValue, setStoredValue]       = useState(null)
  const [waitingForOperand, setWaiting]     = useState(false)
  const [lastOperator, setLastOperator]     = useState(null)
  const [lastOperand, setLastOperand]       = useState(null)

  function inputDigit(digit) {
    if (waitingForOperand) {
      setDisplay(digit === '0' ? '0' : digit)
      setWaiting(false)
    } else {
      setDisplay(prev => (prev === '0' && digit !== '.') ? digit : prev + digit)
    }
  }

  function inputDecimal() {
    if (waitingForOperand) {
      setDisplay('0.')
      setWaiting(false)
      return
    }
    if (!display.includes('.')) {
      setDisplay(prev => prev + '.')
    }
  }

  function inputOperator(op) {
    if (operator && !waitingForOperand) {
      // Chain: evaluate pending operation first
      const result = evaluate(storedValue, operator, display)
      const formatted = formatResult(result)
      setDisplay(formatted)
      setStoredValue(formatted)
    } else {
      setStoredValue(display)
    }
    setOperator(op)
    setWaiting(true)
  }

  function calculate() {
    if (operator && !waitingForOperand) {
      // First equals press
      const op = operator
      const operand = display
      const result = evaluate(storedValue, op, operand)
      const formatted = formatResult(result)
      setDisplay(formatted)
      setStoredValue(null)
      setOperator(null)
      setWaiting(true)
      setLastOperator(op)
      setLastOperand(operand)
    } else if (lastOperator && lastOperand) {
      // Repeated equals: re-apply last operation to current display
      const result = evaluate(display, lastOperator, lastOperand)
      setDisplay(formatResult(result))
    }
  }

  function clear() {
    setDisplay('0')
    setOperator(null)
    setStoredValue(null)
    setWaiting(false)
    setLastOperator(null)
    setLastOperand(null)
  }

  function toggleSign() {
    setDisplay(prev => {
      if (prev === '0' || prev === 'Error') return prev
      return prev.startsWith('-') ? prev.slice(1) : '-' + prev
    })
  }

  function percentage() {
    setDisplay(prev => {
      const num = parseFloat(prev)
      return isNaN(num) ? prev : formatResult(num / 100)
    })
  }

  return { display, inputDigit, inputDecimal, inputOperator, calculate, clear, toggleSign, percentage }
}
```

**Step 4: Run tests to verify they pass**

```bash
npm run test:run -- --reporter=verbose useCalculator.test
```
Expected: All 19 tests PASS.

**Step 5: Commit**

```bash
cd /home/martintondel/Claude-Code
git add calculator/src/hooks/
git commit -m "feat: implement useCalculator hook with full test coverage"
```

---

### Task 5: Keypad component (TDD)

**Files:**
- Create: `calculator/src/components/Keypad.jsx`
- Test: `calculator/src/components/Keypad.test.jsx`

**Step 1: Write the failing test**

Create `calculator/src/components/Keypad.test.jsx`:
```jsx
import { render, screen, fireEvent } from '@testing-library/react'
import Keypad from './Keypad'

const noop = () => {}
const defaultProps = {
  onDigit: noop, onOperator: noop, onEquals: noop,
  onClear: noop, onToggleSign: noop, onPercentage: noop, onDecimal: noop,
}

describe('Keypad', () => {
  it('renders all digits 0–9', () => {
    render(<Keypad {...defaultProps} />)
    for (let i = 0; i <= 9; i++) {
      expect(screen.getByText(String(i))).toBeInTheDocument()
    }
  })

  it('renders operator keys', () => {
    render(<Keypad {...defaultProps} />)
    ;['+', '-', '×', '÷', '='].forEach(op => {
      expect(screen.getByText(op)).toBeInTheDocument()
    })
  })

  it('calls onDigit with the digit label', () => {
    const onDigit = vi.fn()
    render(<Keypad {...defaultProps} onDigit={onDigit} />)
    fireEvent.click(screen.getByText('7'))
    expect(onDigit).toHaveBeenCalledWith('7')
  })

  it('calls onOperator with the operator label', () => {
    const onOperator = vi.fn()
    render(<Keypad {...defaultProps} onOperator={onOperator} />)
    fireEvent.click(screen.getByText('+'))
    expect(onOperator).toHaveBeenCalledWith('+')
  })

  it('calls onEquals when = is pressed', () => {
    const onEquals = vi.fn()
    render(<Keypad {...defaultProps} onEquals={onEquals} />)
    fireEvent.click(screen.getByText('='))
    expect(onEquals).toHaveBeenCalled()
  })

  it('calls onClear when AC is pressed', () => {
    const onClear = vi.fn()
    render(<Keypad {...defaultProps} onClear={onClear} />)
    fireEvent.click(screen.getByText('AC'))
    expect(onClear).toHaveBeenCalled()
  })

  it('calls onDecimal when . is pressed', () => {
    const onDecimal = vi.fn()
    render(<Keypad {...defaultProps} onDecimal={onDecimal} />)
    fireEvent.click(screen.getByText('.'))
    expect(onDecimal).toHaveBeenCalled()
  })
})
```

**Step 2: Run to verify it fails**

```bash
npm run test:run -- --reporter=verbose Keypad.test
```
Expected: FAIL — `Cannot find module './Keypad'`

**Step 3: Implement Keypad**

Create `calculator/src/components/Keypad.jsx`:
```jsx
import Button from './Button'

const KEYS = [
  { label: 'AC',  action: 'clear',      variant: 'action' },
  { label: '+/-', action: 'toggleSign', variant: 'action' },
  { label: '%',   action: 'percentage', variant: 'action' },
  { label: '÷',   action: 'operator',   variant: 'operator' },

  { label: '7',   action: 'digit',      variant: 'number' },
  { label: '8',   action: 'digit',      variant: 'number' },
  { label: '9',   action: 'digit',      variant: 'number' },
  { label: '×',   action: 'operator',   variant: 'operator' },

  { label: '4',   action: 'digit',      variant: 'number' },
  { label: '5',   action: 'digit',      variant: 'number' },
  { label: '6',   action: 'digit',      variant: 'number' },
  { label: '-',   action: 'operator',   variant: 'operator' },

  { label: '1',   action: 'digit',      variant: 'number' },
  { label: '2',   action: 'digit',      variant: 'number' },
  { label: '3',   action: 'digit',      variant: 'number' },
  { label: '+',   action: 'operator',   variant: 'operator' },

  { label: '0',   action: 'digit',      variant: 'number',   wide: true },
  { label: '.',   action: 'decimal',    variant: 'number' },
  { label: '=',   action: 'equals',     variant: 'operator' },
]

function Keypad({ onDigit, onOperator, onEquals, onClear, onToggleSign, onPercentage, onDecimal }) {
  function handlePress(key) {
    switch (key.action) {
      case 'digit':      return onDigit(key.label)
      case 'operator':   return onOperator(key.label)
      case 'equals':     return onEquals()
      case 'clear':      return onClear()
      case 'toggleSign': return onToggleSign()
      case 'percentage': return onPercentage()
      case 'decimal':    return onDecimal()
    }
  }

  return (
    <div data-testid="keypad">
      {KEYS.map(key => (
        <Button
          key={key.label}
          label={key.label}
          variant={key.variant}
          wide={key.wide}
          onClick={() => handlePress(key)}
        />
      ))}
    </div>
  )
}

export default Keypad
```

**Step 4: Run tests to verify they pass**

```bash
npm run test:run -- --reporter=verbose Keypad.test
```
Expected: All 7 tests PASS.

**Step 5: Commit**

```bash
cd /home/martintondel/Claude-Code
git add calculator/src/components/Keypad.jsx calculator/src/components/Keypad.test.jsx
git commit -m "feat: add Keypad component with tests"
```

---

### Task 6: Calculator component — wire everything together (TDD)

**Files:**
- Create: `calculator/src/components/Calculator.jsx`
- Test: `calculator/src/components/Calculator.test.jsx`

**Step 1: Write integration test**

Create `calculator/src/components/Calculator.test.jsx`:
```jsx
import { render, screen, fireEvent } from '@testing-library/react'
import Calculator from './Calculator'

function click(label) {
  fireEvent.click(screen.getByText(label))
}

describe('Calculator integration', () => {
  it('shows 0 on initial load', () => {
    render(<Calculator />)
    expect(screen.getByTestId('display')).toHaveTextContent('0')
  })

  it('computes 3 + 5 = 8', () => {
    render(<Calculator />)
    click('3'); click('+'); click('5'); click('=')
    expect(screen.getByTestId('display')).toHaveTextContent('8')
  })

  it('computes 9 × 6 = 54', () => {
    render(<Calculator />)
    click('9'); click('×'); click('6'); click('=')
    expect(screen.getByTestId('display')).toHaveTextContent('54')
  })

  it('shows Error on division by zero', () => {
    render(<Calculator />)
    click('5'); click('÷'); click('0'); click('=')
    expect(screen.getByTestId('display')).toHaveTextContent('Error')
  })

  it('resets to 0 after AC', () => {
    render(<Calculator />)
    click('9'); click('AC')
    expect(screen.getByTestId('display')).toHaveTextContent('0')
  })
})
```

**Step 2: Run to verify it fails**

```bash
npm run test:run -- --reporter=verbose Calculator.test
```
Expected: FAIL — `Cannot find module './Calculator'`

**Step 3: Implement Calculator**

Create `calculator/src/components/Calculator.jsx`:
```jsx
import useCalculator from '../hooks/useCalculator'
import Display from './Display'
import Keypad from './Keypad'

function Calculator() {
  const calc = useCalculator()

  return (
    <div data-testid="calculator">
      <Display value={calc.display} />
      <Keypad
        onDigit={calc.inputDigit}
        onOperator={calc.inputOperator}
        onEquals={calc.calculate}
        onClear={calc.clear}
        onToggleSign={calc.toggleSign}
        onPercentage={calc.percentage}
        onDecimal={calc.inputDecimal}
      />
    </div>
  )
}

export default Calculator
```

**Step 4: Run Calculator tests**

```bash
npm run test:run -- --reporter=verbose Calculator.test
```
Expected: All 5 tests PASS.

**Step 5: Run the full test suite**

```bash
npm run test:run
```
Expected: All tests across all files PASS. No failures.

**Step 6: Commit**

```bash
cd /home/martintondel/Claude-Code
git add calculator/src/components/Calculator.jsx calculator/src/components/Calculator.test.jsx
git commit -m "feat: add Calculator component wiring Display + Keypad + useCalculator"
```

---

### Task 7: CSS Styling

**Files:**
- Modify: `calculator/src/index.css`
- Create: `calculator/src/components/Calculator.css`
- Modify: `calculator/src/components/Calculator.jsx` (add import)

No new tests — styling is visual only.

**Step 1: Write global reset/layout in index.css**

Replace `calculator/src/index.css`:
```css
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background: #e0e0e0;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
}
```

**Step 2: Write component styles**

Create `calculator/src/components/Calculator.css`:
```css
[data-testid="calculator"] {
  background: #fff;
  border-radius: 20px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.18);
  overflow: hidden;
  width: 280px;
}

[data-testid="display"] {
  background: #f5f5f5;
  padding: 24px 20px 14px;
  text-align: right;
  font-size: 2.6rem;
  font-weight: 300;
  letter-spacing: -1px;
  min-height: 88px;
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
  overflow: hidden;
  word-break: break-all;
  color: #1a1a1a;
}

[data-testid="keypad"] {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1px;
  background: #cacaca;
}

[data-testid="keypad"] button {
  background: #f0f0f0;
  border: none;
  cursor: pointer;
  font-size: 1.2rem;
  font-weight: 400;
  height: 66px;
  color: #1a1a1a;
  transition: filter 0.08s;
}

[data-testid="keypad"] button:hover {
  filter: brightness(0.95);
}

[data-testid="keypad"] button:active {
  filter: brightness(0.82);
}

[data-testid="keypad"] button[data-variant="action"] {
  background: #d4d4d4;
}

[data-testid="keypad"] button[data-variant="operator"] {
  background: #f5a623;
  color: #fff;
  font-weight: 500;
  font-size: 1.4rem;
}

[data-testid="keypad"] button[data-wide="true"] {
  grid-column: span 2;
  text-align: left;
  padding-left: 24px;
}
```

**Step 3: Import styles in Calculator.jsx**

Add this line at the top of `calculator/src/components/Calculator.jsx` (before the other imports):
```jsx
import './Calculator.css'
```

**Step 4: Verify visually in browser**

```bash
cd calculator && npm run dev
```

Open http://localhost:5173. Confirm:
- White rounded calculator card centered on gray background
- Orange buttons for `÷`, `×`, `-`, `+`, `=`
- Gray buttons for `AC`, `+/-`, `%`
- Light gray number buttons
- `0` button spans two columns
- Display shows `0` on load, updates as keys are pressed

**Step 5: Run tests to confirm styling didn't break anything**

```bash
npm run test:run
```
Expected: All tests PASS.

**Step 6: Commit**

```bash
cd /home/martintondel/Claude-Code
git add calculator/src/index.css calculator/src/components/Calculator.css calculator/src/components/Calculator.jsx
git commit -m "feat: add clean minimal CSS styling"
```

---

### Task 8: Verify production build

**Step 1: Run full test suite one final time**

```bash
cd calculator && npm run test:run
```
Expected: All tests PASS, zero failures.

**Step 2: Build for production**

```bash
npm run build
```
Expected: No errors. `dist/` directory created.

**Step 3: Preview production build**

```bash
npm run preview
```
Expected: App works correctly at http://localhost:4173.

**Step 4: Final commit**

```bash
cd /home/martintondel/Claude-Code
git add calculator/
git commit -m "feat: complete basic calculator webapp"
```
