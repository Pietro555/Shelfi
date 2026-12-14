import { fireEvent, render, screen } from '@testing-library/react-native';

import { SearchResults } from '@/add/components/SearchResults';
import type { ReleaseCandidate } from '@/musicbrainz/types';

const candidate: ReleaseCandidate = {
  mbid: 'rel-1',
  releaseGroupMbid: 'rg',
  title: 'Abbey Road',
  artistCredit: 'The Beatles',
  year: 1987,
  country: 'XE',
  label: 'Parlophone',
  catalogNumber: 'CDP 7 46446 2',
  barcode: null,
  formats: ['CD'],
  trackCount: 17,
  thumbnailUrl: 'https://coverartarchive.org/release/rel-1/front-250',
};

test('SearchResults pokazuje meta i wybór', async () => {
  const onSelect = jest.fn();
  await render(<SearchResults results={[candidate]} onSelect={onSelect} onManual={jest.fn()} />);
  expect(screen.getByText('The Beatles')).toBeOnTheScreen();
  expect(screen.getByText('1987 · Europa · CD · Parlophone · Nr kat. CDP 7 46446 2')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Abbey Road'));
  expect(onSelect).toHaveBeenCalledWith('rel-1');
});

test('SearchResults pusty pokazuje Dodaj ręcznie', async () => {
  const onManual = jest.fn();
  await render(<SearchResults results={[]} onSelect={jest.fn()} onManual={onManual} />);
  expect(screen.getByText('Nic nie znaleziono')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Dodaj ręcznie'));
  expect(onManual).toHaveBeenCalled();
});

test('SearchResults bez wyników pokazuje własną etykietę ręcznego dodania', async () => {
  const onManual = jest.fn();
  await render(
    <SearchResults results={[]} onSelect={() => {}} onManual={onManual} manualLabel="Dodaj ręcznie z tym kodem" />,
  );
  await fireEvent.press(screen.getByText('Dodaj ręcznie z tym kodem'));
  expect(onManual).toHaveBeenCalled();
});

test('SearchResults oznacza wydania albumów, które są już na półce', async () => {
  const other = { ...candidate, mbid: 'rel-2', releaseGroupMbid: 'rg-other', title: 'Let It Be' };
  await render(
    <SearchResults
      results={[candidate, other]}
      onSelect={jest.fn()}
      onManual={jest.fn()}
      ownedGroups={new Set(['rg'])}
    />,
  );
  expect(screen.getAllByText('Masz ten album')).toHaveLength(1);
  expect(screen.getByLabelText('Abbey Road, masz ten album')).toBeOnTheScreen();
});
