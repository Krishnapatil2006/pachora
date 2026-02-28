import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';

export default function SplashScreen() {
    return (
        <View style={styles.container}>
            <Text style={styles.icon}>🚌</Text>
            <Text style={styles.title}>Pachora–Jalgaon</Text>
            <Text style={styles.subtitle}>Travel Tracker</Text>
            <ActivityIndicator size="large" color="#f97316" style={{ marginTop: 32 }} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0f172a',
        alignItems: 'center',
        justifyContent: 'center',
    },
    icon: { fontSize: 64, marginBottom: 16 },
    title: { fontSize: 28, fontWeight: '800', color: '#f97316', letterSpacing: 1 },
    subtitle: { fontSize: 16, color: '#94a3b8', marginTop: 4 },
});
