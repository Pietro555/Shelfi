import { Component, type ErrorInfo, type ReactNode } from 'react';

import { appLog, errorText } from '@/log/log';
import { Button } from '@/ui/Button';

import { ErrorView } from './ErrorView';

interface Props {
  children: ReactNode;
  /** Granica wokół całej aplikacji, bez nagłówka nawigacji nad ekranem błędu. */
  fullScreen?: boolean;
}

/** Błąd rysowania w `children`: wpis w dzienniku i ekran błędu zamiast zamknięcia aplikacji. */
export class AppErrorBoundary extends Component<Props, { failed: { error: unknown } | null }> {
  state: { failed: { error: unknown } | null } = { failed: null };

  static getDerivedStateFromError(error: unknown) {
    return { failed: { error } };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    const where = (info.componentStack ?? '').trim().split('\n').slice(0, 3).join(' ').replace(/\s+/g, ' ');
    appLog.error('ekran', where ? `${errorText(error)} | ${where}` : errorText(error));
  }

  render() {
    const { failed } = this.state;
    if (!failed) return this.props.children;
    return (
      <ErrorView
        title="Coś poszło nie tak"
        text="Tego ekranu nie udało się wyświetlić. Kolekcja zostaje zapisana w telefonie."
        detail={errorText(failed.error)}
        fullScreen={this.props.fullScreen}
      >
        <Button label="Spróbuj ponownie" icon="refresh" onPress={() => this.setState({ failed: null })} />
      </ErrorView>
    );
  }
}
