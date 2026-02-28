import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, SafeAreaView, StatusBar,
    TouchableOpacity, Alert, ActivityIndicator,
} from 'react-native';
import { Camera, CameraType } from 'expo-camera';
import { ref, get, signInAnonymously } from 'firebase/database';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../firebase';
import { useNavigation } from '@react-navigation/native';

export default function QRScanScreen() {
    const navigation = useNavigation();
    const [hasPermission, setHasPermission] = useState(null);
    const [scanned, setScanned] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [torchOn, setTorchOn] = useState(false);

    useEffect(() => {
        (async () => {
            const { status } = await Camera.requestCameraPermissionsAsync();
            setHasPermission(status === 'granted');
        })();
    }, []);

    const handleBarCodeScanned = async ({ type, data }) => {
        if (scanned || verifying) return;
        setScanned(true);
        setVerifying(true);

        try {
            // data = travelId from QR code
            const travelId = data.trim();

            // Fetch travel from Firebase
            const snap = await get(ref(db, `travels/${travelId}`));
            if (!snap.exists()) {
                Alert.alert('Invalid QR', 'This QR code is not recognized. Please ask your admin for a valid QR code.', [
                    { text: 'Try Again', onPress: () => { setScanned(false); setVerifying(false); } }
                ]);
                return;
            }

            const travelData = snap.val();
            const driverId = travelData.driverId;

            if (!driverId) {
                Alert.alert('Error', 'No driver linked to this travel. Contact admin.', [
                    { text: 'OK', onPress: () => { setScanned(false); setVerifying(false); } }
                ]);
                return;
            }

            // Get driver's email/password (stored in database for QR login)
            const driverSnap = await get(ref(db, `drivers/${driverId}`));
            if (!driverSnap.exists()) {
                Alert.alert('Error', 'Driver profile not found for this QR code.', [
                    { text: 'OK', onPress: () => { setScanned(false); setVerifying(false); } }
                ]);
                return;
            }

            const driverProfile = driverSnap.val();

            // Navigate to driver dashboard with travelId (they're already identified via QR)
            // We use a special QR token sign-in approach: the QR contains the travelId
            // Driver signs in with their email/password after QR scan confirms travel identity
            Alert.alert(
                '✅ Travel Found!',
                `Welcome to ${travelData.name}!\nDriver: ${travelData.driverName}\nRoute: ${travelData.route}\n\nTap "Go Online" to start sharing your location.`,
                [
                    {
                        text: 'Continue',
                        onPress: () => {
                            navigation.reset({
                                index: 0,
                                routes: [{
                                    name: 'DriverDashboard',
                                    params: {
                                        driverData: { ...driverProfile, travelId },
                                        travelData: { id: travelId, ...travelData },
                                        fromQR: true,
                                    }
                                }]
                            });
                        }
                    }
                ]
            );
        } catch (err) {
            Alert.alert('Error', err.message, [
                { text: 'Try Again', onPress: () => { setScanned(false); setVerifying(false); } }
            ]);
        } finally {
            setVerifying(false);
        }
    };

    if (hasPermission === null) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.center}>
                    <ActivityIndicator color="#f97316" size="large" />
                    <Text style={styles.infoText}>Requesting camera permission...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (hasPermission === false) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.center}>
                    <Text style={{ fontSize: 48 }}>📷</Text>
                    <Text style={styles.infoText}>Camera access denied</Text>
                    <Text style={styles.infoSub}>Please allow camera access in Android Settings to scan QR codes.</Text>
                    <TouchableOpacity style={styles.retryBtn} onPress={() => navigation.navigate('Login')}>
                        <Text style={styles.retryBtnText}>Use Email Login Instead</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

            <Camera
                style={StyleSheet.absoluteFillObject}
                type={CameraType.back}
                onBarCodeScanned={handleBarCodeScanned}
                flashMode={torchOn ? 'torch' : 'off'}
                barCodeScannerSettings={{ barCodeTypes: ['qr'] }}
            />

            {/* Dark overlay with cutout */}
            <View style={styles.overlay}>
                {/* Top dark area */}
                <View style={styles.overlayTop}>
                    <Text style={styles.overlayTitle}>📱 Scan Travel QR Code</Text>
                    <Text style={styles.overlaySubtitle}>Point camera at the QR code on your bus</Text>
                </View>

                {/* QR frame */}
                <View style={styles.qrFrame}>
                    {/* Corners */}
                    <View style={[styles.corner, styles.cornerTL]} />
                    <View style={[styles.corner, styles.cornerTR]} />
                    <View style={[styles.corner, styles.cornerBL]} />
                    <View style={[styles.corner, styles.cornerBR]} />
                    {verifying && (
                        <View style={styles.verifyingOverlay}>
                            <ActivityIndicator color="#f97316" size="large" />
                            <Text style={{ color: '#fff', marginTop: 8, fontWeight: '600' }}>Verifying...</Text>
                        </View>
                    )}
                </View>

                {/* Bottom controls */}
                <View style={styles.overlayBottom}>
                    <TouchableOpacity style={styles.torchBtn} onPress={() => setTorchOn(v => !v)}>
                        <Text style={{ fontSize: 24 }}>{torchOn ? '🔦' : '🔦'}</Text>
                        <Text style={styles.torchText}>{torchOn ? 'Flash On' : 'Flash Off'}</Text>
                    </TouchableOpacity>

                    {scanned && !verifying && (
                        <TouchableOpacity
                            style={styles.scanAgainBtn}
                            onPress={() => setScanned(false)}
                        >
                            <Text style={styles.scanAgainText}>🔄 Scan Again</Text>
                        </TouchableOpacity>
                    )}

                    <TouchableOpacity
                        style={styles.loginFallback}
                        onPress={() => navigation.navigate('Login')}
                    >
                        <Text style={styles.loginFallbackText}>Use Email Login Instead</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}

const FRAME_SIZE = 260;

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
    infoText: { color: '#f1f5f9', fontSize: 18, fontWeight: '700', textAlign: 'center' },
    infoSub: { color: '#94a3b8', fontSize: 14, textAlign: 'center' },
    retryBtn: { backgroundColor: '#f97316', borderRadius: 10, padding: 12, paddingHorizontal: 24, marginTop: 8 },
    retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
    overlay: { flex: 1 },
    overlayTop: {
        flex: 1, backgroundColor: 'rgba(0,0,0,0.65)',
        alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 24,
    },
    overlayTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
    overlaySubtitle: { color: '#94a3b8', fontSize: 14, marginTop: 4 },
    qrFrame: {
        width: FRAME_SIZE, height: FRAME_SIZE,
        alignSelf: 'center', position: 'relative',
    },
    corner: {
        position: 'absolute', width: 32, height: 32,
        borderColor: '#f97316', borderWidth: 3,
    },
    cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0 },
    cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0 },
    cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0 },
    cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0 },
    verifyingOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.7)',
        alignItems: 'center', justifyContent: 'center', borderRadius: 8,
    },
    overlayBottom: {
        flex: 1, backgroundColor: 'rgba(0,0,0,0.65)',
        alignItems: 'center', justifyContent: 'flex-start',
        paddingTop: 32, gap: 12,
    },
    torchBtn: { alignItems: 'center' },
    torchText: { color: '#f97316', fontSize: 12, fontWeight: '600', marginTop: 2 },
    scanAgainBtn: {
        backgroundColor: '#f97316', borderRadius: 10,
        paddingHorizontal: 24, paddingVertical: 10,
    },
    scanAgainText: { color: '#fff', fontWeight: '700', fontSize: 15 },
    loginFallback: { padding: 8 },
    loginFallbackText: { color: '#94a3b8', fontSize: 14, textDecorationLine: 'underline' },
});
