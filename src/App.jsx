import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import SimpleLiveKitApp from './components/SimpleLiveKitApp';
import Auth from './components/Auth';
import ResetPassword from './components/ResetPassword';
import SpotifyCallback from './components/SpotifyCallback';
import DemoStudio from './demo/DemoStudio';
import DemoRoom from './demo/DemoRoom';

// Bell Demo: the stripped-down meeting for live sales demos. Members prep decks
// and host; prospects join a room from a guest link without an account.
const DemoGate = ({ room }) => {
    const { currentUser, passwordRecovery } = useAuth();
    if (passwordRecovery) return <ResetPassword />;
    if (room) {
        const invite = new URLSearchParams(window.location.search).get('invite');
        if (currentUser || invite) return <DemoRoom />;
        return <Auth />;
    }
    return currentUser ? <DemoStudio /> : <Auth />;
};

const AppContent = () => {
    const { currentUser, loading, passwordRecovery } = useAuth();

    if (loading) {
        return (
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '100vh',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
            }}>
                <div style={{
                    width: '3rem',
                    height: '3rem',
                    border: '4px solid rgba(255, 255, 255, 0.3)',
                    borderTopColor: 'white',
                    borderRadius: '50%',
                    animation: 'spin 0.6s linear infinite'
                }} />
            </div>
        );
    }

    if (passwordRecovery) return <ResetPassword />;
    if (currentUser) return <SimpleLiveKitApp />;

    // Guest links (?room=...&invite=...) join without a Bell account
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    const invite = params.get('invite');
    if (room && invite) return <SimpleLiveKitApp guestInvite={{ room, invite }} />;

    return <Auth />;
};

const App = () => {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route path="/" element={<AppContent />} />
                    <Route path="/callback" element={<SpotifyCallback />} />
                    <Route path="/demo" element={<DemoGate />} />
                    <Route path="/demo/new" element={<DemoGate />} />
                    <Route path="/demo/edit/:id" element={<DemoGate />} />
                    <Route path="/demo/room/:room" element={<DemoGate room />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
};

export default App;