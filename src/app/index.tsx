import { StyleSheet, Text, View } from 'react-native';

export default function Home() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Shelfi</Text>
      <Text style={styles.empty}>Twoja półka jest pusta</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    gap: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
  },
  empty: {
    fontSize: 16,
    color: '#666',
  },
});
