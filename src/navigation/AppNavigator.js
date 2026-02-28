import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { onAuthStateChanged } from 'firebase/auth';
import { ref, get } from 'firebase/database';
import { auth, db } from './firebase';

// Screens
import HomeMapScreen from './screens/HomeMapScreen';
import LoginScreen from './screens/LoginScreen';
import QRScanScreen from './screens/QRScanScreen';
import DriverDashboard from './screens/DriverDashboard';
import SplashScreen from './screens/SplashScreen';

const Stack = createStackNavigator();

export default function AppNavigator() {
    const [user, setUser] = useState(null);
    const [driverData, setDriverData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsub = onAuthStateChanged(auth, async (u) => {
            if (u) {
                const snap = await get(ref(db, `drivers/${u.uid}`));
                if (snap.exists()) {
                    setUser(u);
                    setDriverData(snap.val());
                } else {
                    // Not a driver, sign out
                    await auth.signOut();
                    setUser(null);
                    setDriverData(null);
                }
            } else {
                setUser(null);
                setDriverData(null);
            }
            setLoading(false);
        });
        return unsub;
    }, []);

    if (loading) return <SplashScreen />;

    return (
        <NavigationContainer>
            <Stack.Navigator
                initialRouteName={user ? 'DriverDashboard' : 'Home'}
                screenOptions={{
                    headerStyle: { backgroundColor: '#1e293b' },
                    headerTintColor: '#f1f5f9',
                    headerTitleStyle: { fontWeight: '700' },
                    cardStyle: { backgroundColor: '#0f172a' },
                }}
            >
                {/* Public — Student Map */}
                <Stack.Screen
                    name="Home"
                    component={HomeMapScreen}
                    options={{ title: '🚌 Pachora–Jalgaon Tracker', headerShown: true }}
                />

                {/* Driver Auth */}
                <Stack.Screen
                    name="Login"
                    component={LoginScreen}
                    options={{ title: '🔐 Driver Login' }}
                />
                <Stack.Screen
                    name="QRScan"
                    component={QRScanScreen}
                    options={{ title: '📱 Scan QR Code' }}
                />

                {/* Driver Panel */}
                <Stack.Screen
                    name="DriverDashboard"
                    component={DriverDashboard}
                    options={{ title: '🚗 Driver Panel', headerLeft: () => null }}
                    initialParams={{ driverData }}
                />
            </Stack.Navigator>
        </NavigationContainer>
    );
}
