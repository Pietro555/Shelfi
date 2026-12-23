import { nativeSoundEngine } from '../nativeSoundEngine';

const mockCalls: string[] = [];
jest.mock('expo-audio', () => ({
  setAudioModeAsync: async (m: { playsInSilentMode?: boolean }) => {
    await Promise.resolve();
    mockCalls.push(`tryb cichy: ${m.playsInSilentMode}`);
  },
  createAudioPlayer: () => ({ seekTo: () => Promise.resolve(), play: () => mockCalls.push('gra') }),
}));

test('pierwszy dźwięk czeka na tryb, który respektuje wyciszenie telefonu', async () => {
  nativeSoundEngine.play('scan');
  for (let i = 0; i < 6; i++) await Promise.resolve();
  expect(mockCalls).toEqual(['tryb cichy: false', 'gra']);
});
