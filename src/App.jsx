import React, { Component, Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import Landing from './landing/Landing';
import { useVersionWatch } from './demo/version';
import { preloadDemo } from './preloadDemo';

/* global __BELL_LIVE_DEMO__ */
// The no-login Bell Live demo exists only in dev and preview builds (see
// vite.config.js); in a production build this is false and the demo is left out.
const LIVE_DEMO = typeof __BELL_LIVE_DEMO__ !== 'undefined' && __BELL_LIVE_DEMO__;
const LiveDemo = LIVE_DEMO ? lazy(() => import('./live/LiveDemo')) : null;
// with no sign-in settings the app itself can't start, so Live goes straight to the demo
const NO_SIGN_IN = !import.meta.env.VITE_SUPABASE_URL;

// "/" is the public landing (eager, so the hero needs no second round trip).
// Everything under /demo is the app, loaded as its own chunk. Any other path
// still lands in the app.
const DemoApp = lazy(preloadDemo);

// reloads onto a new deploy at a safe moment (see demo/version.js)
const VersionWatch = () => {
    useVersionWatch();
    return null;
};

const Splash = () => (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', background: 'var(--d-bg, #f6f7fb)' }}>
        <img src="/brand/bell-mark.svg" width="56" height="56" alt="" />
    </div>
);

// A lazy chunk that fails to load (usually an old tab after a deploy) reloads
// the page once instead of leaving a blank screen.
const RELOAD_KEY = 'bell-chunk-reload';
class ChunkErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { failed: false };
    }
    static getDerivedStateFromError() {
        return { failed: true };
    }
    componentDidCatch() {
        let tried = false;
        try { tried = sessionStorage.getItem(RELOAD_KEY) === '1'; sessionStorage.setItem(RELOAD_KEY, '1'); } catch { /* storage blocked */ }
        if (!tried) window.location.reload();
    }
    render() {
        if (!this.state.failed) return this.props.children;
        return (
            <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', padding: 24, textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
                <div>
                    <p style={{ marginBottom: 16 }}>Bell couldn't finish loading.</p>
                    <button type="button" onClick={() => window.location.reload()} style={{ padding: '0 20px', borderRadius: 999, background: '#12142a', color: '#fff' }}>Reload</button>
                </div>
            </div>
        );
    }
}

const App = () => (
    <BrowserRouter>
        <VersionWatch />
        <ChunkErrorBoundary>
            <Suspense fallback={<Splash />}>
                <Routes>
                    <Route path="/" element={<Landing />} />
                    {LIVE_DEMO && <Route path="/demo/live/try" element={<LiveDemo />} />}
                    {LIVE_DEMO && NO_SIGN_IN && <Route path="/demo/live/*" element={<Navigate to="/demo/live/try" replace />} />}
                    <Route path="/demo/*" element={<DemoApp />} />
                    <Route path="*" element={<Navigate to="/demo" replace />} />
                </Routes>
            </Suspense>
        </ChunkErrorBoundary>
    </BrowserRouter>
);

export default App;
