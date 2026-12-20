import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { AccessCodeGate } from './components/AccessCodeGate';
import { DevLoginPage } from './pages/DevLoginPage';
import { HomePage } from './pages/HomePage';
import { NewBoardPage } from './pages/NewBoardPage';
import { OutboxPage } from './pages/OutboxPage';

const BoardPage = lazy(() => import('./pages/BoardPage'));
// Development-only page used by scripts/model-library/thumbnails.mjs; never part of a production build.
const ModelPreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/ModelPreviewPage')) : null;

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AccessCodeGate>
          <Suspense fallback={<div className="hms-loading">Loading…</div>}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/new" element={<NewBoardPage />} />
              <Route path="/b/:boardId" element={<BoardPage />} />
              <Route path="/login" element={<DevLoginPage />} />
              <Route path="/dev/outbox" element={<OutboxPage />} />
              {ModelPreviewPage && <Route path="/dev/model-preview" element={<ModelPreviewPage />} />}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AccessCodeGate>
      </BrowserRouter>
    </AuthProvider>
  );
}
