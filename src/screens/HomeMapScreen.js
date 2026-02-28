import React, { useEffect, useState, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    FlatList, Animated, SafeAreaView, StatusBar, Platform,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { ref, onValue } from 'firebase/database';
import { db } from '../firebase';
import { useNavigation } from '@react-navigation/native';

const PACHORA_COORDS = { latitude: 20.7178, longitude: 75.6237 };

const mapHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <style>
        body { padding: 0; margin: 0; background-color: #0f172a; }
        html, body, #map { height: 100%; width: 100vw; }
        .bus-marker {
            background-color: #1e293b; 
            border: 2px solid #22c55e; 
            border-radius: 50%; 
            width: 32px; 
            height: 32px; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            font-size: 16px; 
            box-shadow: 0 0 10px #22c55e;
        }
    </style>
</head>
<body>
    <div id="map"></div>
    <script>
        var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([20.7178, 75.6237], 10);
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            maxZoom: 19
        }).addTo(map);

        var markers = {};

        window.updateMarkers = function(travels) {
            var currentIds = travels.map(function(t) { return t.id; });
            
            for (var id in markers) {
                if (currentIds.indexOf(id) === -1) {
                    map.removeLayer(markers[id]);
                    delete markers[id];
                }
            }

            travels.forEach(function(t) {
                var lat = t.location.lat;
                var lng = t.location.lng;
                
                if (markers[t.id]) {
                    markers[t.id].setLatLng([lat, lng]);
                } else {
                    var icon = L.divIcon({ 
                        html: '<div class="bus-marker">🚌</div>', 
                        className: '', 
                        iconSize: [32, 32],
                        iconAnchor: [16, 16]
                    });
                    var m = L.marker([lat, lng], {icon: icon}).addTo(map);
                    
                    m.on('click', function() {
                        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'marker_click', id: t.id }));
                    });
                    
                    markers[t.id] = m;
                }
            });
        };

        window.flyTo = function(lat, lng) {
            map.flyTo([lat, lng], 14, { animate: true, duration: 1.0 });
        };
    </script>
</body>
</html>
`;

export default function HomeMapScreen() {
    const navigation = useNavigation();
    const [travels, setTravels] = useState([]);
    const [selectedTravel, setSelectedTravel] = useState(null);
    const [viewMode, setViewMode] = useState('map'); // 'map' | 'list'
    const webViewRef = useRef(null);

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

    // Push new markers to WebView whenever travels change
    useEffect(() => {
        if (webViewRef.current && viewMode === 'map') {
            const jsCode = `
                if (window.updateMarkers) {
                    window.updateMarkers(${JSON.stringify(travels)});
                }
                true;
            `;
            webViewRef.current.injectJavaScript(jsCode);
        }
    }, [travels, viewMode]);

    const formatTime = (ts) => {
        if (!ts) return '—';
        const s = Math.floor((Date.now() - ts) / 1000);
        if (s < 60) return `${s}s ago`;
        if (s < 3600) return `${Math.floor(s / 60)}m ago`;
        return `${Math.floor(s / 3600)}h ago`;
    };

    const flyToTravel = (t) => {
        setSelectedTravel(t);
        if (webViewRef.current) {
            const jsCode = `
                if (window.flyTo) {
                    window.flyTo(${t.location.lat}, ${t.location.lng});
                }
                true;
            `;
            webViewRef.current.injectJavaScript(jsCode);
        }
    };

    const onMessage = (event) => {
        try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data.type === 'marker_click') {
                const tr = travels.find(x => x.id === data.id);
                if (tr) setSelectedTravel(tr);
            }
        } catch (e) { }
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
                    <WebView
                        ref={webViewRef}
                        source={{ html: mapHtml }}
                        style={StyleSheet.absoluteFillObject}
                        onMessage={onMessage}
                        javaScriptEnabled={true}
                        domStorageEnabled={true}
                        onLoadEnd={() => {
                            // Inject initial markers once loaded
                            const jsCode = `
        if (window.updateMarkers) {
            window.updateMarkers(${JSON.stringify(travels)});
        }
        true;
        `;
                            webViewRef.current.injectJavaScript(jsCode);
                        }}
                    />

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

