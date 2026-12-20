import { Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { downloadDiscImage, fetchBioForArtist, findDiscImage, musicBrainz } from '@/add/services';
import { fillMissingArtistImages } from '@/artistBio/fillMissingImages';
import { fillReportMessage } from '@/artistBio/fillReportMessage';
import { deleteCoverFile, downloadCoverFile, downloadImageFile } from '@/covers/coverFiles';
import { downloadCover } from '@/covers/covers';
import { coverFillMessage, fillMissingCovers } from '@/covers/fillMissingCovers';
import { useDb } from '@/db/DbProvider';
import { detailsFillMessage, fillMissingDetails } from '@/details/fillMissingDetails';
import { fillReleaseInfo, releaseInfoMessage } from '@/details/fillReleaseInfo';
import { fillVinylSides, vinylSidesMessage } from '@/details/fillVinylSides';
import { discFillMessage, fillMissingDiscImages } from '@/disc/fillMissingDiscImages';
import { OfflineBanner } from '@/offline/OfflineBanner';
import { useOfflineMode } from '@/offline/offlineMode';
import type { Theme } from '@/theme/themes';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { ActionMessage, textFor, type ActionResult } from '@/ui/ActionMessage';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useBottomPadding } from '@/ui/useBottomPadding';

type Action = 'covers' | 'images' | 'discs' | 'details' | 'sides' | 'release';
type Busy = null | Action;

/** Uzupełnianie danych płyt z internetu: okładki, zdjęcia artystów i płyt, gatunki, linki, numer i kraj, strony winyli. */
export default function EnrichScreen() {
  const styles = useThemedStyles(makeStyles);
  const bottomPadding = useBottomPadding(16);
  const db = useDb();
  const [busy, setBusy] = useState<Busy>(null);
  // Wszystko tu wymaga internetu, więc w trybie offline przyciski są wyłączone.
  const [offline] = useOfflineMode();
  const [message, setMessage] = useState<ActionResult<Action> | null>(null);
  const [detailsProgress, setDetailsProgress] = useState<string | null>(null);
  const [sidesProgress, setSidesProgress] = useState<string | null>(null);
  const [releaseProgress, setReleaseProgress] = useState<string | null>(null);

  const run = async (kind: Action, job: () => Promise<string>) => {
    setBusy(kind);
    setMessage(null);
    try {
      setMessage({ action: kind, text: await job() });
    } catch (e) {
      setMessage({ action: kind, text: `Coś poszło nie tak: ${e instanceof Error ? e.message : e}` });
    } finally {
      setBusy(null);
    }
  };

  const fillCovers = () =>
    run('covers', async () => {
      const report = await fillMissingCovers(db, {
        downloadCover: (urls) => downloadCover(urls, { download: downloadCoverFile }),
        discard: deleteCoverFile,
      });
      return coverFillMessage(report);
    });

  const fillImages = () =>
    run('images', async () => {
      const report = await fillMissingArtistImages(db, {
        fetchBio: fetchBioForArtist,
        download: (url) => downloadImageFile(url, 'artist'),
      });
      return fillReportMessage(report);
    });

  const fillDiscImages = () =>
    run('discs', async () => {
      const report = await fillMissingDiscImages(db, { findDiscImage, download: downloadDiscImage });
      return discFillMessage(report);
    });

  const fillDetails = () =>
    run('details', async () => {
      try {
        const report = await fillMissingDetails(
          db,
          {
            getReleaseDetails: musicBrainz.getReleaseDetails,
            getReleaseGroupGenres: musicBrainz.getReleaseGroupGenres,
            getReleaseGroupLinks: musicBrainz.getReleaseGroupLinks,
          },
          (done, total) => setDetailsProgress(total > 0 ? `Uzupełniam ${done} z ${total}…` : null),
        );
        return detailsFillMessage(report);
      } finally {
        setDetailsProgress(null);
      }
    });

  const fillSides = () =>
    run('sides', async () => {
      try {
        const report = await fillVinylSides(db, { getRelease: musicBrainz.getRelease }, (done, total) =>
          setSidesProgress(total > 0 ? `Uzupełniam ${done} z ${total}…` : null),
        );
        return vinylSidesMessage(report);
      } finally {
        setSidesProgress(null);
      }
    });

  const fillRelease = () =>
    run('release', async () => {
      try {
        const report = await fillReleaseInfo(db, { getRelease: musicBrainz.getRelease }, (done, total) =>
          setReleaseProgress(total > 0 ? `Uzupełniam ${done} z ${total}…` : null),
        );
        return releaseInfoMessage(report);
      } finally {
        setReleaseProgress(null);
      }
    });

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomPadding]}>
      <Stack.Screen options={{ title: 'Uzupełnij dane płyt' }} />
      <Text style={styles.text}>
        Dane pobierane z internetu dla płyt, które już są na półce. Nowe płyty dostają je przy dodawaniu.
      </Text>
      <OfflineBanner text="Tryb offline: uzupełnianie danych z internetu jest wyłączone." />

      <View style={styles.card}>
        <Text style={styles.section}>Okładki</Text>
        <Text style={styles.text}>
          Pobiera z Cover Art Archive okładki płyt z MusicBrainz, które ich nie mają, np. po zwolnieniu pamięci (wymaga
          internetu).
        </Text>
        <Button
          label="Pobierz brakujące okładki"
          icon="albums-outline"
          variant="secondary"
          busy={busy === 'covers'}
          disabled={busy !== null || offline}
          onPress={fillCovers}
        />
        <ActionMessage text={textFor(message, 'covers')} />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Zdjęcia artystów</Text>
        <Text style={styles.text}>
          Pobiera z Wikipedii zdjęcia artystów, którzy jeszcze ich nie mają (wymaga internetu).
        </Text>
        <Button
          label="Pobierz brakujące zdjęcia"
          icon="image-outline"
          variant="secondary"
          busy={busy === 'images'}
          disabled={busy !== null || offline}
          onPress={fillImages}
        />
        <ActionMessage text={textFor(message, 'images')} />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Zdjęcia płyt</Text>
        <Text style={styles.text}>
          Pobiera z Cover Art Archive zdjęcia samych płyt (CD lub winylu), jeśli ktoś je tam dodał (wymaga internetu).
          Pozostałe płyty są rysowane.
        </Text>
        <Button
          label="Pobierz brakujące zdjęcia płyt"
          icon="disc-outline"
          variant="secondary"
          busy={busy === 'discs'}
          disabled={busy !== null || offline}
          onPress={fillDiscImages}
        />
        <ActionMessage text={textFor(message, 'discs')} />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Gatunki i linki</Text>
        <Text style={styles.text}>
          Pobiera z MusicBrainz gatunki oraz linki do Spotify i YouTube dla płyt, które ich jeszcze nie mają (wymaga
          internetu, ok. 2 s na płytę).
        </Text>
        <Button
          label="Uzupełnij gatunki i linki"
          icon="pricetags-outline"
          variant="secondary"
          busy={busy === 'details'}
          disabled={busy !== null || offline}
          onPress={fillDetails}
        />
        {detailsProgress ? <Text style={styles.text}>{detailsProgress}</Text> : null}
        <ActionMessage text={textFor(message, 'details')} />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Numer katalogowy i kraj</Text>
        <Text style={styles.text}>
          Pobiera z MusicBrainz numer katalogowy i kraj wydania dla płyt dodanych wcześniej (wymaga internetu, ok. 1 s
          na płytę).
        </Text>
        <Button
          label="Uzupełnij numer i kraj"
          icon="barcode-outline"
          variant="secondary"
          busy={busy === 'release'}
          disabled={busy !== null || offline}
          onPress={fillRelease}
        />
        {releaseProgress ? <Text style={styles.text}>{releaseProgress}</Text> : null}
        <ActionMessage text={textFor(message, 'release')} />
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Strony i obroty winyli</Text>
        <Text style={styles.text}>
          Pobiera z MusicBrainz podział utworów na strony (A, B, C…) i szacowane obroty dla winyli dodanych wcześniej
          (wymaga internetu, ok. 1 s na płytę).
        </Text>
        <Button
          label="Uzupełnij strony winyli"
          icon="disc-outline"
          variant="secondary"
          busy={busy === 'sides'}
          disabled={busy !== null || offline}
          onPress={fillSides}
        />
        {sidesProgress ? <Text style={styles.text}>{sidesProgress}</Text> : null}
        <ActionMessage text={textFor(message, 'sides')} />
      </View>
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    content: { padding: 16, gap: 12 },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.l,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: 16,
      gap: 10,
    },
    section: { fontSize: 17, fontWeight: '700' },
    text: { color: t.colors.textMuted, lineHeight: 20 },
  });
