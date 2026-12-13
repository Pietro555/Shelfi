import { formatGenres, parseGenres } from '../parseGenres';

test('oddzielone przecinkami, przycięte, bez pustych', () => {
  expect(parseGenres(' rock ,, pop ,')).toEqual(['rock', 'pop']);
});

test('bez duplikatów (bez względu na wielkość liter), maks. 3', () => {
  expect(parseGenres('Rock, rock, jazz, blues, soul')).toEqual(['Rock', 'jazz', 'blues']);
});

test('pusty tekst – pusta lista', () => {
  expect(parseGenres('  ')).toEqual([]);
});

test('formatGenres łączy przecinkami', () => {
  expect(formatGenres(['rock', 'pop'])).toBe('rock, pop');
});
