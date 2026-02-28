import React, { useEffect, useState, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    FlatList, Animated, SafeAreaView, StatusBar, Platform,
} from 'react-native';
import MapView, { Marker, AnimatedRegion, PROVIDER_GOOGLE } from 'react-native-maps';
import { ref, onValue } from 'firebase/database';
import { db } from '../firebase';
import { useNavigation } from '@react-navigation/native';

const PACHORA_COORDS = { latitude: 20.7178, longitude: 75.6237 };

export default function HomeMapScreen() {
    const navigation = useNavigation();
    const [travels, setTravels] = useState([]);
    const [selectedTravel, setSelectedTravel] = useState(null);
    const [viewMode, setViewMode] = useState('map'); // 'map' | 'list'
    const mapRef = useRef(null);

    useEffect(() => {
        const unsub = onValue(ref(db, 'travels'), (snap) => {
            const data = snap.val() || {};
            const list = Object.entries(data)
                .map(([id, v]) => ({ id, ...v }))
                .filter(t => t.isOnline && t.location); // Only show online buses with location
            setTravels(list);
        });
        return unsub;
    }, []);

    const formatTime = (ts) => {
        if (!ts) return '—';
        const s = Math.floor((Date.now() - ts) / 1000);
        if (s < 60) return `${s}s ago`;
        if (s < 3600) return `${Math.floor(s / 60)}m ago`;
        return `${Math.floor(s / 3600)}h ago`;
    };

    const flyToTravel = (t) => {
        setSelectedTravel(t);
        mapRef.current?.animateToRegion({
            latitude: t.location.lat,
            longitude: t.location.lng,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
        }, 800);
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>🚌 Live Buses</Text>
                <View style={styles.headerRight}>
                    <View style={[styles.dot, travels.length > 0 ? styles.dotLive : styles.dotOff]} />
                    <Text style={styles.headerCount}>{travels.length} online</Text>
                </View>
            </View>

            {/* Tab Toggle */}
            <View style={styles.tabRow}>
                {['map', 'list'].map(mode => (
                    <TouchableOpacity
                        key={mode}
                        style={[styles.tab, viewMode === mode && styles.tabActive]}
                        onPress={() => setViewMode(mode)}
                    >
                        <Text style={[styles.tabText, viewMode === mode && styles.tabTextActive]}>
                            {mode === 'map' ? '🗺️ Map' : '📋 List'}
                        </Text>
                    </TouchableOpacity>
                ))}

                {/* Driver Login button */}
                <TouchableOpacity
                    style={styles.driverBtn}
                    onPress={() => navigation.navigate('Login')}
                >
                    <Text style={styles.driverBtnText}>🚗 Driver</Text>
                </TouchableOpacity>
            </View>

            {/* Map View */}
            {viewMode === 'map' && (
                <View style={{ flex: 1 }}>
                    <MapView
                        ref={mapRef}
                        provider={PROVIDER_GOOGLE}
                        style={StyleSheet.absoluteFillObject}
                        initialRegion={{
                            latitude: PACHORA_COORDS.latitude,
                            longitude: PACHORA_COORDS.longitude,
                            latitudeDelta: 0.8,
                            longitudeDelta: 0.8,
                        }}
                        customMapStyle={darkMapStyle}
                    >
                        {travels.map(t => (
                            <Marker
                                key={t.id}
                                coordinate={{ latitude: t.location.lat, longitude: t.location.lng }}
                                onPress={() => setSelectedTravel(t)}
                                title={t.name}
                                description={`Driver: ${t.driverName} | ${t.location.speed?.toFixed(0) || 0} km/h`}
                            >
                                <View style={styles.busMarker}>
                                    <Text style={styles.busMarkerIcon}>🚌</Text>
                                </View>
                            </Marker>
                        ))}
                    </MapView>

                    {/* Selected bus info card */}
                    {selectedTravel && (
                        <View style={styles.infoCard}>
                            <View style={styles.infoCardHeader}>
                                <Text style={styles.infoCardTitle}>{selectedTravel.name}</Text>
                                <TouchableOpacity onPress={() => setSelectedTravel(null)}>
                                    <Text style={{ color: '#94a3b8', fontSize: 18 }}>✕</Text>
                                </TouchableOpacity>
                            </View>
                            <Text style={styles.infoCardSub}>🚗 Driver: {selectedTravel.driverName}</Text>
                            <Text style={styles.infoCardSub}>📍 {selectedTravel.route}</Text>
                            <View style={styles.infoCardStats}>
                                <View style={styles.statBox}>
                                    <Text style={styles.statVal}>{selectedTravel.location?.speed?.toFixed(0) || 0}</Text>
                                    <Text style={styles.statLabel}>km/h</Text>
                                </View>
                                <View style={styles.statBox}>
                                    <Text style={styles.statVal}>{formatTime(selectedTravel.location?.updatedAt)}</Text>
                                    <Text style={styles.statLabel}>Updated</Text>
                                </View>
                                <View style={[styles.statBox, { backgroundColor: 'rgba(34,197,94,0.15)' }]}>
                                    <Text style={[styles.statVal, { color: '#22c55e' }]}>🟢</Text>
                                    <Text style={styles.statLabel}>Online</Text>
                                </View>
                            </View>
                        </View>
                    )}

                    {/* No buses message */}
                    {travels.length === 0 && (
                        <View style={styles.noBusesCard}>
                            <Text style={styles.noBusesText}>No buses online right now</Text>
                            <Text style={styles.noBubesSub}>Buses will appear here when drivers go online</Text>
                        </View>
                    )}
                </View>
            )}

            {/* List View */}
            {viewMode === 'list' && (
                <FlatList
                    data={travels}
                    keyExtractor={t => t.id}
                    contentContainerStyle={{ padding: 16, gap: 12 }}
                    ListEmptyComponent={
                        <View style={styles.emptyList}>
                            <Text style={{ fontSize: 48 }}>🚌</Text>
                            <Text style={styles.emptyText}>No buses online right now</Text>
                            <Text style={styles.emptySub}>Drivers will appear here when they go online</Text>
                        </View>
                    }
                    renderItem={({ item: t }) => (
                        <TouchableOpacity
                            style={styles.listCard}
                            onPress={() => { setViewMode('map'); flyToTravel(t); }}
                            activeOpacity={0.85}
                        >
                            <View style={styles.listCardLeft}>
                                <Text style={styles.listBusIcon}>🚌</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                    <Text style={styles.listName}>{t.name}</Text>
                                    <View style={styles.onlineBadge}>
                                        <Text style={styles.onlineBadgeText}>🟢 Live</Text>
                                    </View>
                                </View>
                                <Text style={styles.listDriver}>🚗 {t.driverName}</Text>
                                <Text style={styles.listRoute}>📍 {t.route}</Text>
                                <Text style={styles.listUpdated}>
                                    Updated: {formatTime(t.location?.updatedAt)}
                                    {t.location?.speed ? `  •  🚀 ${t.location.speed.toFixed(0)} km/h` : ''}
                                </Text>
                            </View>
                            <Text style={{ color: '#f97316', fontSize: 18 }}>›</Text>
                        </TouchableOpacity>
                    )}
                />
            )}
        </SafeAreaView>
    );
}

// ---- Styles ----
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0f172a' },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingVertical: 12,
        backgroundColor: '#1e293b', borderBottomWidth: 1, borderBottomColor: '#334155',
    },
    headerTitle: { fontSize: 18, fontWeight: '800', color: '#f1f5f9' },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    dot: { width: 8, height: 8, borderRadius: 4 },
    dotLive: { backgroundColor: '#22c55e' },
    dotOff: { backgroundColor: '#64748b' },
    headerCount: { fontSize: 13, color: '#94a3b8' },
    tabRow: {
        flexDirection: 'row', backgroundColor: '#1e293b',
        paddingHorizontal: 16, paddingVertical: 8, gap: 8, alignItems: 'center',
    },
    tab: {
        paddingHorizontal: 16, paddingVertical: 6,
        borderRadius: 20, backgroundColor: '#273347',
    },
    tabActive: { backgroundColor: '#f97316' },
    tabText: { color: '#94a3b8', fontSize: 13, fontWeight: '600' },
    tabTextActive: { color: '#fff' },
    driverBtn: {
        marginLeft: 'auto', paddingHorizontal: 14, paddingVertical: 6,
        borderRadius: 20, borderWidth: 1, borderColor: '#f97316',
    },
    driverBtnText: { color: '#f97316', fontSize: 13, fontWeight: '600' },
    busMarker: {
        backgroundColor: '#1e293b', borderRadius: 20, padding: 6,
        borderWidth: 2, borderColor: '#22c55e',
        shadowColor: '#22c55e', shadowOpacity: 0.6, shadowRadius: 8, elevation: 6,
    },
    busMarkerIcon: { fontSize: 20 },
    infoCard: {
        position: 'absolute', bottom: 20, left: 16, right: 16,
        backgroundColor: '#1e293b',
        borderRadius: 16, padding: 16,
        borderWidth: 1, borderColor: '#334155',
        shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
    },
    infoCardHeader: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6,
    },
    infoCardTitle: { fontSize: 18, fontWeight: '800', color: '#f1f5f9' },
    infoCardSub: { fontSize: 13, color: '#94a3b8', marginBottom: 2 },
    infoCardStats: {
        flexDirection: 'row', gap: 10, marginTop: 12,
    },
    statBox: {
        flex: 1, backgroundColor: '#273347',
        borderRadius: 10, padding: 10, alignItems: 'center',
    },
    statVal: { fontSize: 16, fontWeight: '700', color: '#f1f5f9' },
    statLabel: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
    noBusesCard: {
        position: 'absolute', top: '40%', left: 20, right: 20,
        backgroundColor: '#1e293b', borderRadius: 12, padding: 20, alignItems: 'center',
        borderWidth: 1, borderColor: '#334155',
    },
    noBusesText: { color: '#f1f5f9', fontWeight: '700', fontSize: 16 },
    noBubesSub: { color: '#94a3b8', fontSize: 13, marginTop: 4, textAlign: 'center' },
    emptyList: { alignItems: 'center', paddingTop: 80, gap: 8 },
    emptyText: { fontSize: 18, fontWeight: '700', color: '#f1f5f9' },
    emptySub: { fontSize: 13, color: '#94a3b8', textAlign: 'center' },
    listCard: {
        backgroundColor: '#1e293b', borderRadius: 12, padding: 14,
        flexDirection: 'row', alignItems: 'center', gap: 12,
        borderWidth: 1, borderColor: '#334155', borderLeftWidth: 3, borderLeftColor: '#22c55e',
    },
    listCardLeft: {
        width: 48, height: 48, borderRadius: 24,
        backgroundColor: 'rgba(34,197,94,0.1)',
        alignItems: 'center', justifyContent: 'center',
    },
    listBusIcon: { fontSize: 24 },
    listName: { fontSize: 15, fontWeight: '700', color: '#f1f5f9' },
    listDriver: { fontSize: 13, color: '#94a3b8', marginTop: 2 },
    listRoute: { fontSize: 12, color: '#64748b' },
    listUpdated: { fontSize: 11, color: '#64748b', marginTop: 3 },
    onlineBadge: { backgroundColor: 'rgba(34,197,94,0.15)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
    onlineBadgeText: { fontSize: 10, color: '#22c55e', fontWeight: '600' },
});

// Dark Google Maps style
const darkMapStyle = [
    { elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#334155' }] },
    { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#1e293b' }] },
    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#f97316' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];
