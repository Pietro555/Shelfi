import { createSoundPlayer } from '../playSound';
import { soundAllowed, type SoundLevel, type SoundName } from '../sounds';

test('„Wyłączone” wycisza wszystko, „Tylko skaner” przepuszcza tylko dźwięki skanera', () => {
  const all: SoundName[] = ['scan', 'scanDuplicate', 'added', 'sleeveCd', 'sleeveVinyl', 'tick', 'ding'];
  expect(all.filter((s) => soundAllowed('off', s))).toEqual([]);
  expect(all.filter((s) => soundAllowed('scanner', s))).toEqual(['scan', 'scanDuplicate']);
  expect(all.filter((s) => soundAllowed('all', s))).toEqual(all);
});

test('gra tylko dozwolone dźwięki, według aktualnego ustawienia', () => {
  const played: SoundName[] = [];
  let level: SoundLevel = 'scanner';
  const play = createSoundPlayer({ play: (name) => played.push(name) }, () => level);
  play('scan');
  play('ding');
  level = 'all';
  play('ding');
  level = 'off';
  play('scan');
  expect(played).toEqual(['scan', 'ding']);
});

test('błąd odtwarzania nigdy nie wychodzi poza dźwięk', () => {
  const play = createSoundPlayer(
    {
      play: () => {
        throw new Error('brak modułu audio');
      },
    },
    () => 'all',
  );
  expect(() => play('added')).not.toThrow();
});
