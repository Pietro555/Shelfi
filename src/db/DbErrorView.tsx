import { ErrorView } from '@/errors/ErrorView';
import { Button } from '@/ui/Button';

interface Props {
  message: string;
  /** Udostępnienie kopii bazy sprzed migracji; `null`, gdy kopii nie ma. */
  onShareSnapshot: (() => void) | null;
}

/** Ekran, gdy półki nie da się otworzyć (np. nieudana migracja po aktualizacji). */
export function DbErrorView({ message, onShareSnapshot }: Props) {
  return (
    <ErrorView
      title="Nie udało się otworzyć półki"
      text={
        onShareSnapshot
          ? 'Kolekcja sprzed aktualizacji jest zachowana. Zapisz jej kopię, zanim zainstalujesz poprawioną wersję.'
          : undefined
      }
      detail={message}
      fullScreen
    >
      {onShareSnapshot ? (
        <Button label="Udostępnij kopię sprzed aktualizacji" icon="share-outline" onPress={onShareSnapshot} />
      ) : null}
    </ErrorView>
  );
}
