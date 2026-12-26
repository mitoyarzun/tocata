import { expect, test } from 'vitest';
import { titleLines } from '../src/ui/text.js';

test('a short title stays in one line', () => {
  expect(titleLines('Lámpara de sodio')).toEqual(['Lámpara de sodio', '']);
});

test('a long title breaks between words, and the rest goes to the second line', () => {
  expect(titleLines('A Very Long Goodbye to the Last Telephone Box')).toEqual(['A Very Long Goodbye', 'to the Last Telephone Box']);
});

test('text without spaces breaks between characters and loses none', () => {
  const wide = '夜の高速道路とナトリウムランプ';
  const [first, second] = titleLines(wide);
  expect(first).toHaveLength(10);
  expect(first + second).toBe(wide);
  expect(titleLines('a'.repeat(30))).toEqual(['a'.repeat(21), 'a'.repeat(9)]);
  expect(titleLines('😀'.repeat(12))).toEqual(['😀'.repeat(10), '😀'.repeat(2)]);
});
