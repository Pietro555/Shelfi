import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { PriceCheck } from '@/price/PriceCheck';

const album = { title: 'Abbey Road', artistCredit: 'The Beatles', barcode: null, format: 'VINYL' };

test('„Sprawdź cenę” rozwija wybór sklepów, wybór otwiera link', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await render(<PriceCheck album={album} />);

  expect(screen.queryByLabelText('Sprawdź cenę w Empik')).toBeNull();
  await fireEvent.press(screen.getByText('Sprawdź cenę'));

  expect(screen.getByLabelText('Sprawdź cenę w Winylownia')).toBeTruthy();
  expect(screen.getByLabelText('Sprawdź cenę w Discogs')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Sprawdź cenę w Empik'));
  expect(open).toHaveBeenCalledWith('https://www.empik.com/szukaj/produkt?q=The%20Beatles%20Abbey%20Road%20winyl');

  await fireEvent.press(screen.getByText('Sprawdź cenę'));
  expect(screen.queryByLabelText('Sprawdź cenę w Empik')).toBeNull();
  open.mockRestore();
});

test('przyciski sklepów mają barwy sklepu; Empik pokazuje napis „empik”', async () => {
  await render(<PriceCheck album={album} />);
  await fireEvent.press(screen.getByText('Sprawdź cenę'));
  expect(screen.getByText('empik')).toBeOnTheScreen();
  expect(screen.getByLabelText('Sprawdź cenę w Winylownia')).toHaveStyle({ backgroundColor: '#ED7112' });
  expect(screen.getByLabelText('Sprawdź cenę w Discogs')).toHaveStyle({ backgroundColor: '#333333' });
});
