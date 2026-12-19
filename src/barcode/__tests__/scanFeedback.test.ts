import { NotificationFeedbackType } from 'expo-haptics';

import { scanFeedback } from '../scanFeedback';

const silent = () => {};

describe('scanFeedback', () => {
  it('dźwięk: „pik” przy przyjętym kodzie, dwa tony przy powtórce', async () => {
    const notify = jest.fn().mockResolvedValue(undefined);
    const sound = jest.fn();
    await scanFeedback('accepted', notify, sound);
    await scanFeedback('duplicate', notify, sound);
    expect(sound.mock.calls).toEqual([['scan'], ['scanDuplicate']]);
  });

  it('dźwięk gra także wtedy, gdy wibracja zawiedzie', async () => {
    const sound = jest.fn();
    await scanFeedback('accepted', jest.fn().mockRejectedValue(new Error('brak')), sound);
    expect(sound).toHaveBeenCalledWith('scan');
  });

  it('przyjęty kod: wibracja „sukces”', async () => {
    const notify = jest.fn().mockResolvedValue(undefined);
    await scanFeedback('accepted', notify, silent);
    expect(notify).toHaveBeenCalledWith(NotificationFeedbackType.Success);
  });

  it('kod już na liście: wibracja „ostrzeżenie”', async () => {
    const notify = jest.fn().mockResolvedValue(undefined);
    await scanFeedback('duplicate', notify, silent);
    expect(notify).toHaveBeenCalledWith(NotificationFeedbackType.Warning);
  });

  it('błąd wibracji nie przerywa skanowania', async () => {
    const notify = jest.fn().mockRejectedValue(new Error('brak silnika'));
    await expect(scanFeedback('accepted', notify, silent)).resolves.toBeUndefined();
  });

  it('wyjątek synchroniczny też jest połykany', async () => {
    const notify = jest.fn(() => {
      throw new Error('web');
    });
    await expect(scanFeedback('accepted', notify, silent)).resolves.toBeUndefined();
  });
});
