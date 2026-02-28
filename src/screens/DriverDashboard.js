import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    SafeAreaView, StatusBar, Alert, Switch, ScrollView,
} from 'react-native';
import * as Location from 'expo-location';
import { ref, update, serverTimestamp, onValue } from 'firebase/database';
import { signOut } from 'firebase/auth';
import { auth, db } from '../firebase';
import { useNavigation, useRoute } from '@react-navigation/native';

export default function DriverDashboard() {
    const navigation = useNavigation();
    const route = useRoute();

    const driverData = route.params?.driverData;
    const travelData = route.params?.travelData;
    const fromQR = route.params?.fromQR;
    const travelId = driverData?.travelId || travelData?.id;

    const [isOnline, setIsOnline] = useState(false);
    const [location, setLocation] = useState(null);
    const [travel, setTravel] = useState(travelData || null);
    const [tracking, setTracking] = useState(false);
    const [locationError, setLocationError] = useState('');
    const [updatesCount, setUpdatesCount] = useState(0);

    const locationSubRef = useRef(null);
    const intervalRef = useRef(null);

    // Fetch travel info if not provided
    useEffect(() => {
        if (!travelId) return;
        const unsub = onValue(ref(db, `travels/${travelId}`), (snap) => {
            if (snap.exists()) setTravel({ id: travelId, ...snap.val() });
        });
        return unsub;
    }, [travelId]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopTracking();
        };
    }, []);

    const startTracking = async () => {
        setLocationError('');

        // Request permission
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
            setLocationError('Location permission denied. Please enable in settings.');
            setIsOnline(false);
            return;
        }

        try {
            // Start watching position
            const sub = await Location.watchPositionAsync(
                {
                    accuracy: Location.Accuracy.BestForNavigation,
                    timeInterval: 5000,      // every 5 seconds
                    distanceInterval: 10,    // or every 10 meters
                },
                async (loc) => {
                    const { latitude, longitude, speed, heading, altitude } = loc.coords;
                    const locationData = {
                        lat: latitude,
                        lng: longitude,
                        speed: speed ? speed * 3.6 : 0,   // convert m/s to km/h
                        heading: heading || 0,
                        altitude: altitude || 0,
                        updatedAt: Date.now(),
                    };
                    setLocation(locationData);
                    setUpdatesCount(c => c + 1);

                    // Push to Firebase
                    if (travelId) {
                        await update(ref(db, `travels/${travelId}`), {
                            location: locationData,
                            isOnline: true,
                            lastSeen: Date.now(),
                        });
                    }
                }
            );
            locationSubRef.current = sub;
            setTracking(true);
        } catch (err) {
            setLocationError('Failed to start location: ' + err.message);
            setIsOnline(false);
        }
    };

    const stopTracking = async () => {
        if (locationSubRef.current) {
            locationSubRef.current.remove();
            locationSubRef.current = null;
        }
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        setTracking(false);

        // Mark offline in Firebase
        if (travelId) {
            await update(ref(db, `travels/${travelId}`), {
                isOnline: false,
                lastSeen: Date.now(),
            });
        }
    };

    const handleToggle = async (value) => {
        setIsOnline(value);
        if (value) {
            await startTracking();
        } else {
            await stopTracking();
            Alert.alert('Offline', 'You are now offline. Students can no longer see your location.');
        }
    };

    const handleLogout = async () => {
        Alert.alert(
            'Sign Out',
            'Going offline and signing out?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Sign Out', style: 'destructive',
                    onPress: async () => {
                        await stopTracking();
                        await signOut(auth);
                        navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
                    }
                }
            ]
        );
    };

    const formatCoord = (val) => val ? val.toFixed(6) : '—';

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor={isOnline ? '#064e3b' : '#0f172a'} />

            <ScrollView contentContainerStyle={styles.scroll}>
                {/* Status Banner */}
                <View style={[styles.banner, isOnline ? styles.bannerOnline : styles.bannerOffline]}>
                    <Text style={styles.bannerIcon}>{isOnline ? '🟢' : '⚫'}</Text>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.bannerStatus}>{isOnline ? 'YOU ARE ONLINE' : 'YOU ARE OFFLINE'}</Text>
                        <Text style={styles.bannerSub}>
                            {isOnline
                                ? 'Students can see your live location on the map'
                                : 'Toggle the switch below to go online and share your location'}
                        </Text>
                    </View>
                </View>

                {/* Travel Info */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>🚌 Your Travel</Text>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Travel Name</Text>
                        <Text style={styles.infoValue}>{travel?.name || 'Loading...'}</Text>
                    </View>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Driver</Text>
                        <Text style={styles.infoValue}>{driverData?.name || travel?.driverName || '—'}</Text>
                    </View>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Route</Text>
                        <Text style={styles.infoValue}>{travel?.route || 'Pachora → Jalgaon'}</Text>
                    </View>
                    {fromQR && (
                        <View style={styles.qrBadge}>
                            <Text style={styles.qrBadgeText}>📱 Logged in via QR Code</Text>
                        </View>
                    )}
                </View>

                {/* GO ONLINE TOGGLE */}
                <View style={[styles.card, styles.toggleCard]}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.toggleTitle}>
                            {isOnline ? '🟢 Go Offline' : '🚌 Go Online'}
                        </Text>
                        <Text style={styles.toggleSub}>
                            {isOnline
                                ? 'Tap to stop sharing location'
                                : 'Tap to start sharing your live GPS location'}
                        </Text>
                    </View>
                    <Switch
                        value={isOnline}
                        onValueChange={handleToggle}
                        trackColor={{ false: '#334155', true: '#16a34a' }}
                        thumbColor={isOnline ? '#22c55e' : '#94a3b8'}
                        ios_backgroundColor="#334155"
                        style={{ transform: [{ scaleX: 1.4 }, { scaleY: 1.4 }] }}
                    />
                </View>

                {locationError ? (
                    <View style={styles.errorBox}>
                        <Text style={styles.errorText}>⚠️ {locationError}</Text>
                    </View>
                ) : null}

                {/* GPS Data */}
                {isOnline && (
                    <View style={styles.card}>
                        <Text style={styles.sectionTitle}>📍 Live GPS Data</Text>
                        {location ? (
                            <>
                                <View style={styles.gpsGrid}>
                                    <View style={styles.gpsBox}>
                                        <Text style={styles.gpsVal}>{formatCoord(location.lat)}</Text>
                                        <Text style={styles.gpsLabel}>Latitude</Text>
                                    </View>
                                    <View style={styles.gpsBox}>
                                        <Text style={styles.gpsVal}>{formatCoord(location.lng)}</Text>
                                        <Text style={styles.gpsLabel}>Longitude</Text>
                                    </View>
                                    <View style={[styles.gpsBox, { borderColor: '#f97316' }]}>
                                        <Text style={[styles.gpsVal, { color: '#f97316' }]}>
                                            {location.speed?.toFixed(1) || 0}
                                        </Text>
                                        <Text style={styles.gpsLabel}>km/h</Text>
                                    </View>
                                    <View style={styles.gpsBox}>
                                        <Text style={styles.gpsVal}>{location.heading?.toFixed(0) || 0}°</Text>
                                        <Text style={styles.gpsLabel}>Heading</Text>
                                    </View>
                                </View>
                                <Text style={styles.updateCount}>
                                    ✅ {updatesCount} location updates sent to Firebase
                                </Text>
                            </>
                        ) : (
                            <View style={{ alignItems: 'center', padding: 20 }}>
                                <Text style={{ color: '#94a3b8' }}>📡 Getting GPS signal...</Text>
                            </View>
                        )}
                    </View>
                )}

                {/* Tip */}
                {!isOnline && (
                    <View style={styles.tipBox}>
                        <Text style={styles.tipTitle}>💡 How it works</Text>
                        <Text style={styles.tipText}>
                            1. Toggle "Go Online" above{'\n'}
                            2. Allow location permission when asked{'\n'}
                            3. Students will see your bus on their map{'\n'}
                            4. Toggle "Go Offline" when done for the day
                        </Text>
                    </View>
                )}

                {/* Logout */}
                <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                    <Text style={styles.logoutText}>🚪 Sign Out</Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0f172a' },
    scroll: { padding: 16, gap: 14 },
    banner: {
        flexDirection: 'row', alignItems: 'center', gap: 14,
        borderRadius: 14, padding: 16,
    },
    bannerOnline: { backgroundColor: 'rgba(22,163,74,0.15)', borderWidth: 1, borderColor: 'rgba(34,197,94,0.3)' },
    bannerOffline: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155' },
    bannerIcon: { fontSize: 32 },
    bannerStatus: { fontSize: 16, fontWeight: '800', color: '#f1f5f9' },
    bannerSub: { fontSize: 12, color: '#94a3b8', marginTop: 3 },
    card: { backgroundColor: '#1e293b', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#334155' },
    toggleCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    sectionTitle: { fontSize: 14, fontWeight: '700', color: '#94a3b8', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
    infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#273347' },
    infoLabel: { fontSize: 13, color: '#94a3b8' },
    infoValue: { fontSize: 13, fontWeight: '600', color: '#f1f5f9', textAlign: 'right', flex: 1, marginLeft: 16 },
    qrBadge: {
        marginTop: 10, alignSelf: 'flex-start',
        backgroundColor: 'rgba(249,115,22,0.1)',
        borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4,
        borderWidth: 1, borderColor: 'rgba(249,115,22,0.3)',
    },
    qrBadgeText: { fontSize: 11, color: '#f97316', fontWeight: '600' },
    toggleTitle: { fontSize: 17, fontWeight: '800', color: '#f1f5f9' },
    toggleSub: { fontSize: 12, color: '#94a3b8', marginTop: 4 },
    errorBox: {
        backgroundColor: 'rgba(239,68,68,0.1)', borderRadius: 10,
        padding: 12, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)',
    },
    errorText: { color: '#ef4444', fontSize: 13 },
    gpsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    gpsBox: {
        flex: 1, minWidth: '45%',
        backgroundColor: '#273347', borderRadius: 10, padding: 12,
        alignItems: 'center', borderWidth: 1, borderColor: '#334155',
    },
    gpsVal: { fontSize: 15, fontWeight: '700', color: '#f1f5f9', fontFamily: 'monospace' },
    gpsLabel: { fontSize: 11, color: '#94a3b8', marginTop: 3 },
    updateCount: { fontSize: 12, color: '#22c55e', marginTop: 10, textAlign: 'center' },
    tipBox: {
        backgroundColor: 'rgba(59,130,246,0.08)', borderRadius: 14,
        padding: 16, borderWidth: 1, borderColor: 'rgba(59,130,246,0.2)',
    },
    tipTitle: { fontSize: 14, fontWeight: '700', color: '#3b82f6', marginBottom: 8 },
    tipText: { fontSize: 13, color: '#94a3b8', lineHeight: 24 },
    logoutBtn: {
        backgroundColor: 'rgba(239,68,68,0.1)', borderRadius: 12,
        padding: 14, alignItems: 'center',
        borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)',
    },
    logoutText: { color: '#ef4444', fontWeight: '700', fontSize: 15 },
});
