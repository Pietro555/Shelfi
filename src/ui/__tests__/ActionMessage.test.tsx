import { render, screen } from '@testing-library/react-native';

import { ActionMessage, textFor } from '../ActionMessage';

test('textFor zwraca tekst tylko dla akcji, która go wywołała', () => {
  const result = { action: 'save' as 'save' | 'import', text: 'Zapisano' };
  expect(textFor(result, 'save')).toBe('Zapisano');
  expect(textFor(result, 'import')).toBeNull();
  expect(textFor(null, 'save')).toBeNull();
});

test('ActionMessage pokazuje tekst albo nic', async () => {
  await render(<ActionMessage text="Gotowe" />);
  expect(screen.getByText('Gotowe')).toBeOnTheScreen();
  await render(<ActionMessage text={null} />);
  expect(screen.queryByText('Gotowe')).toBeNull();
});
