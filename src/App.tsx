/**
 * STB Delivery — routing.
 *
 * Route table:
 *   /                  → Token delivery (reads token from #fragment)
 *   /reveal/:token     → Token delivery (legacy path form)
 *   /admin/*           → Reserved for Phase 4 admin dashboard
 *   /:slug             → Public slug delivery (published only)
 *   *                  → 404
 *
 * Reserved system paths (/admin, /login, /assets, /api, etc.) are protected
 * by the database's reserved_slugs table: a delivery can never be published
 * with one of these slugs. The router places /admin/* above /:slug so it
 * is never matched as a slug even if the DB check failed.
 */
import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import { TokenDelivery } from "./pages/TokenDelivery";
import { SlugDelivery } from "./pages/SlugDelivery";
import { NotFound } from "./pages/NotFound";

function AdminPlaceholder() {
  return <Navigate to="/" replace />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Token-based private delivery: reads from #fragment or /reveal/:token */}
        <Route path="/" element={<TokenDelivery />} />
        <Route path="/reveal/:token" element={<TokenDelivery />} />

        {/* Admin dashboard: reserved for Phase 4, redirects to home for now */}
        <Route path="/admin/*" element={<AdminPlaceholder />} />

        {/* Other reserved system paths — redirect to home */}
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/logout" element={<Navigate to="/" replace />} />
        <Route path="/signup" element={<Navigate to="/" replace />} />
        <Route path="/auth" element={<Navigate to="/" replace />} />
        <Route path="/assets/*" element={<Navigate to="/" replace />} />
        <Route path="/api/*" element={<Navigate to="/" replace />} />
        <Route path="/health" element={<Navigate to="/" replace />} />
        <Route path="/status" element={<Navigate to="/" replace />} />

        {/* Public slug delivery — must come after all reserved routes */}
        <Route path="/:slug" element={<SlugDelivery />} />

        {/* Catch-all 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
