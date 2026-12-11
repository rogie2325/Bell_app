// The app behind /demo: sign-in, the studio and the live room. It is a lazy
// chunk, so the landing at / never loads Supabase, LiveKit or the studio.
import React, { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Auth from './components/Auth';
import ResetPassword from './components/ResetPassword';
import InviteWelcome from './demo/InviteWelcome';
import Onboarding from './demo/Onboarding';
import DemoStudio from './demo/DemoStudio';
import DemoRoom from './demo/DemoRoom';

// Bell Live (public lives) loads only when someone opens it
const LiveHome = lazy(() => import('./live/LiveHome'));
const LiveRoom = lazy(() => import('./live/LiveRoom'));
const LiveSplash = () => <div style={{ minHeight: '100vh', background: '#0b0c14' }} />;

// Bell Live: members build decks and host live demos; prospects join a
// room from a guest link without an account.
const Gate = ({ room, live }) => {
    const { currentUser, loading, passwordRecovery } = useAuth();
    if (loading) {
        return (
            <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', background: 'var(--d-bg, #f6f7fb)' }}>
                <img src="/brand/bell-mark.svg" alt="Loading Bell Live" width={56} height={56} />
            </div>
        );
    }
    if (passwordRecovery) return <ResetPassword />;
    // someone who came in on an invitation finishes their account first
    if (currentUser?.needsWelcome) return <InviteWelcome />;
    if (room) {
        const invite = new URLSearchParams(window.location.search).get('invite');
        if (currentUser || invite) return <DemoRoom />;
        return <Auth />;
    }
    if (!currentUser) return <Auth />;
    // Live is for signed-in members only; the server also checks they are 18 or over
    if (live) return <Suspense fallback={<LiveSplash />}>{live === 'room' ? <LiveRoom /> : <LiveHome />}</Suspense>;
    // a new account sets itself up once before the studio opens (never in front of a call)
    return currentUser.onboarded ? <DemoStudio /> : <Onboarding />;
};

export default function DemoApp() {
    useEffect(() => { document.title = 'Bell Studio'; }, []);
    return (
        <AuthProvider>
            <Routes>
                <Route index element={<Gate />} />
                <Route path="new" element={<Gate />} />
                <Route path="edit/:id" element={<Gate />} />
                <Route path="room/:room" element={<Gate room />} />
                <Route path="live" element={<Gate live="home" />} />
                <Route path="live/:room" element={<Gate live="room" />} />
                <Route path="*" element={<Navigate to="/demo" replace />} />
            </Routes>
        </AuthProvider>
    );
}
