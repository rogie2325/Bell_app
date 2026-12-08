import React from 'react';
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Auth from './components/Auth';
import ResetPassword from './components/ResetPassword';
import DemoStudio from './demo/DemoStudio';
import DemoRoom from './demo/DemoRoom';
import BellLogo from './demo/BellLogo';
import { useVersionWatch } from './demo/version';

// Bell is Bell Demo: members build decks and host live demos; prospects join a
// room from a guest link without an account. Every other path lands here too.
const Gate = ({ room }) => {
    const { currentUser, loading, passwordRecovery } = useAuth();
    if (loading) {
        return (
            <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', background: 'var(--d-bg, #f6f7fb)' }}>
                <BellLogo size={64} />
            </div>
        );
    }
    if (passwordRecovery) return <ResetPassword />;
    if (room) {
        const invite = new URLSearchParams(window.location.search).get('invite');
        if (currentUser || invite) return <DemoRoom />;
        return <Auth />;
    }
    return currentUser ? <DemoStudio /> : <Auth />;
};

// reloads onto a new deploy at a safe moment (see demo/version.js)
const VersionWatch = () => {
    useVersionWatch();
    return null;
};

const App = () => (
    <AuthProvider>
        <BrowserRouter>
            <VersionWatch />
            <Routes>
                <Route path="/demo" element={<Gate />} />
                <Route path="/demo/new" element={<Gate />} />
                <Route path="/demo/edit/:id" element={<Gate />} />
                <Route path="/demo/room/:room" element={<Gate room />} />
                <Route path="*" element={<Navigate to="/demo" replace />} />
            </Routes>
        </BrowserRouter>
    </AuthProvider>
);

export default App;
