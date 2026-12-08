import { useState, type FormEvent } from 'react';
import { add } from './bignum';
import { evaluate } from './evaluate';

export default function App() {
  const [expression, setExpression] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  function run(compute: () => string) {
    try {
      const value = compute();
      setResult(value);
      setError('');
      document.title = `${expression} = ${value.slice(0, 20)}`;
    } catch (err) {
      setResult('');
      setError(err instanceof Error ? err.message : String(err));
      document.title = 'Infinite Calc';
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    run(() => evaluate(expression));
  }

  return (
    <main>
      <h1>Infinite Calc</h1>
      <form onSubmit={handleSubmit}>
        <label>
          Expression (+ - * / % ^ and parentheses)
          <input value={expression} onChange={(e) => setExpression(e.target.value)} placeholder="(2 + 3) * 4" />
        </label>
        <button type="submit">=</button>
        <button type="button" onClick={() => run(() => add(result || '0', '1'))}>
          Result + 1
        </button>
      </form>
      {result && <output>{result}</output>}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
