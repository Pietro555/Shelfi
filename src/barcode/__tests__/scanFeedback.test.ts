import { NotificationFeedbackType } from 'expo-haptics';

import { scanFeedback } from '../scanFeedback';

describe('scanFeedback', () => {
  it('przyjęty kod: wibracja „sukces”', async () => {
    const notify = jest.fn().mockResolvedValue(undefined);
    await scanFeedback('accepted', notify);
    expect(notify).toHaveBeenCalledWith(NotificationFeedbackType.Success);
  });

  it('kod już na liście: wibracja „ostrzeżenie”', async () => {
    const notify = jest.fn().mockResolvedValue(undefined);
    await scanFeedback('duplicate', notify);
    expect(notify).toHaveBeenCalledWith(NotificationFeedbackType.Warning);
  });

  it('błąd wibracji nie przerywa skanowania', async () => {
    const notify = jest.fn().mockRejectedValue(new Error('brak silnika'));
    await expect(scanFeedback('accepted', notify)).resolves.toBeUndefined();
  });

  it('wyjątek synchroniczny też jest połykany', async () => {
    const notify = jest.fn(() => {
      throw new Error('web');
    });
    await expect(scanFeedback('accepted', notify)).resolves.toBeUndefined();
  });
});
