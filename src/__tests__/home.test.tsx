import { render, screen } from '@testing-library/react-native';

import Home from '@/app/index';

test('ekran startowy pokazuje nazwę aplikacji i pustą półkę', async () => {
  await render(<Home />);
  expect(screen.getByText('Shelfi')).toBeOnTheScreen();
  expect(screen.getByText('Twoja półka jest pusta')).toBeOnTheScreen();
});
