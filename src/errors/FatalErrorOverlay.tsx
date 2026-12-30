import { useLayoutEffect, useState } from 'react';
import { Modal } from 'react-native';

import { errorText } from '@/log/log';
import { Button } from '@/ui/Button';

import { ErrorView } from './ErrorView';
import { onFatalError } from './fatalError';

/** Błąd spoza rysowania (np. po stuknięciu): okno nad aplikacją, a ekran pod spodem zostaje bez zmian. */
export function FatalErrorOverlay() {
  const [failed, setFailed] = useState<{ error: unknown } | null>(null);
  // Przy serii błędów zostaje pierwszy – zwykle to on jest przyczyną; wszystkie są w dzienniku.
  useLayoutEffect(() => onFatalError((error) => setFailed((current) => current ?? { error })), []);
  if (!failed) return null;
  const close = () => setFailed(null);
  return (
    <Modal animationType="fade" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <ErrorView
        title="Coś poszło nie tak"
        text="Ostatnia czynność mogła się nie udać. Możesz wrócić do aplikacji i spróbować jeszcze raz."
        detail={errorText(failed.error)}
        fullScreen
      >
        <Button label="Wróć do aplikacji" icon="arrow-back" onPress={close} />
      </ErrorView>
    </Modal>
  );
}
