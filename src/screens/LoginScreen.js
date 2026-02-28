import React, { useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity,
    StyleSheet, SafeAreaView, StatusBar, KeyboardAvoidingView,
    Platform, ScrollView, Alert,
} from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { ref, get } from 'firebase/database';
import { auth, db } from '../firebase';
import { useNavigation } from '@react-navigation/native';

export default function LoginScreen() {
    const navigation = useNavigation();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const handleLogin = async () => {
        if (!email || !password) {
            setError('Please enter email and password.');
            return;
        }
        setError('');
        setLoading(true);
        try {
            const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
            const snap = await get(ref(db, `drivers/${cred.user.uid}`));
            if (!snap.exists()) {
                await auth.signOut();
                setError('This account is not registered as a driver. Contact your admin.');
                return;
            }
            navigation.reset({ index: 0, routes: [{ name: 'DriverDashboard', params: { driverData: snap.val() } }] });
        } catch (err) {
            if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
                setError('Invalid email or password.');
            } else if (err.code === 'auth/user-not-found') {
                setError('No account found with this email. Contact admin.');
            } else {
                setError(err.message);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <ScrollView contentContainerStyle={styles.scroll}>
                    {/* Logo area */}
                    <View style={styles.logoArea}>
                        <Text style={styles.logoIcon}>🚗</Text>
                        <Text style={styles.logoTitle}>Driver Login</Text>
                        <Text style={styles.logoSub}>Pachora–Jalgaon Travel Tracker</Text>
                    </View>

                    {/* Form */}
                    <View style={styles.card}>
                        <Text style={styles.label}>Email Address</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="driver@travels.com"
                            placeholderTextColor="#64748b"
                            value={email}
                            onChangeText={setEmail}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoCorrect={false}
                        />

                        <Text style={[styles.label, { marginTop: 12 }]}>Password</Text>
                        <View style={styles.passwordRow}>
                            <TextInput
                                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                                placeholder="••••••••"
                                placeholderTextColor="#64748b"
                                value={password}
                                onChangeText={setPassword}
                                secureTextEntry={!showPassword}
                                autoCapitalize="none"
                            />
                            <TouchableOpacity
                                style={styles.eyeBtn}
                                onPress={() => setShowPassword(v => !v)}
                            >
                                <Text style={{ fontSize: 18 }}>{showPassword ? '🙈' : '👁️'}</Text>
                            </TouchableOpacity>
                        </View>

                        {error ? (
                            <View style={styles.errorBox}>
                                <Text style={styles.errorText}>⚠️ {error}</Text>
                            </View>
                        ) : null}

                        <TouchableOpacity
                            style={[styles.loginBtn, loading && styles.loginBtnDisabled]}
                            onPress={handleLogin}
                            disabled={loading}
                            activeOpacity={0.85}
                        >
                            <Text style={styles.loginBtnText}>
                                {loading ? '⏳ Signing in...' : '🔐 Sign In as Driver'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* OR Divider */}
                    <View style={styles.divider}>
                        <View style={styles.dividerLine} />
                        <Text style={styles.dividerText}>or</Text>
                        <View style={styles.dividerLine} />
                    </View>

                    {/* QR Scan option */}
                    <TouchableOpacity
                        style={styles.qrBtn}
                        onPress={() => navigation.navigate('QRScan')}
                        activeOpacity={0.85}
                    >
                        <Text style={styles.qrBtnIcon}>📱</Text>
                        <View>
                            <Text style={styles.qrBtnText}>Scan QR Code</Text>
                            <Text style={styles.qrBtnSub}>Scan the QR on your bus to go online instantly</Text>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.backBtn}
                        onPress={() => navigation.goBack()}
                    >
                        <Text style={styles.backBtnText}>← Back to Passenger View</Text>
                    </TouchableOpacity>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0f172a' },
    scroll: { flexGrow: 1, padding: 20, paddingTop: 32 },
    logoArea: { alignItems: 'center', marginBottom: 28 },
    logoIcon: { fontSize: 56, marginBottom: 12 },
    logoTitle: { fontSize: 24, fontWeight: '800', color: '#f1f5f9' },
    logoSub: { fontSize: 13, color: '#94a3b8', marginTop: 4 },
    card: {
        backgroundColor: '#1e293b', borderRadius: 16,
        padding: 20, borderWidth: 1, borderColor: '#334155',
    },
    label: { fontSize: 12, fontWeight: '600', color: '#94a3b8', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
    input: {
        backgroundColor: '#273347', borderRadius: 10,
        color: '#f1f5f9', padding: 12, fontSize: 15,
        borderWidth: 1, borderColor: '#334155', marginBottom: 0,
    },
    passwordRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    eyeBtn: { padding: 12, backgroundColor: '#273347', borderRadius: 10, borderWidth: 1, borderColor: '#334155' },
    errorBox: {
        backgroundColor: 'rgba(239,68,68,0.1)', borderRadius: 8,
        padding: 10, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)',
        marginTop: 12,
    },
    errorText: { color: '#ef4444', fontSize: 13 },
    loginBtn: {
        backgroundColor: '#f97316', borderRadius: 12,
        padding: 14, alignItems: 'center', marginTop: 16,
    },
    loginBtnDisabled: { opacity: 0.6 },
    loginBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
    divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 20 },
    dividerLine: { flex: 1, height: 1, backgroundColor: '#334155' },
    dividerText: { color: '#64748b', fontSize: 13 },
    qrBtn: {
        backgroundColor: '#1e293b', borderRadius: 14,
        padding: 18, flexDirection: 'row', alignItems: 'center', gap: 16,
        borderWidth: 1, borderColor: '#f97316',
    },
    qrBtnIcon: { fontSize: 32 },
    qrBtnText: { fontSize: 16, fontWeight: '700', color: '#f97316' },
    qrBtnSub: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
    backBtn: { alignItems: 'center', marginTop: 20, padding: 12 },
    backBtnText: { color: '#64748b', fontSize: 14 },
});
