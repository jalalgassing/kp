import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { useEffect } from "react";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import HomePage from "./pages/home/HomePage.jsx";
import LayananPage from "./pages/layanan/LayananPage.jsx";
import TentangKamiPage from "./pages/tentang-kami/TentangKamiPage.jsx";
import LoginPage from "./pages/auth/LoginPage.jsx";
import RegisterPage from "./pages/auth/RegisterPage.jsx";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage.jsx";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage.jsx";
import VerifyPage from "./pages/verify/VerifyPage.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";
import DashboardHomePage from "./pages/dashboard/DashboardHomePage.jsx";
import AiGenerativeStudioPage from "./pages/dashboard/AiGenerativeStudioPage.jsx";
import SharedWorkforcePage from "./pages/dashboard/SharedWorkforcePage.jsx";
import HakiStudioPage from "./pages/dashboard/HakiStudioPage.jsx";
import MemberCardPage from "./pages/member-card/MemberCardPage.jsx";
import ProfilePage from "./pages/dashboard/ProfilePage.jsx";
import DashboardComingSoon from "./pages/dashboard/DashboardComingSoon.jsx";
import AdminMembersPage from "./pages/admin/AdminMembersPage.jsx";
import AdminLogPage from "./pages/admin/AdminLogPage.jsx";
import AdminHakiPage from "./pages/admin/AdminHakiPage.jsx";
import AdminWorkforcePage from "./pages/admin/AdminWorkforcePage.jsx";
import AdminAiPage from "./pages/admin/AdminAiPage.jsx";
import { ADMIN_NAV, SIDEBAR_NAV } from "./data/sidebarNav.js";
import { useAuth } from "./context/AuthContext.jsx";

const AUTH_ROUTES = ["/masuk", "/daftar", "/lupa-password"];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

// Mencegah akses /main/* tanpa "login" (sesi simulasi) — lempar ke halaman
// Masuk kalau belum ada sesi. Lihat src/context/AuthContext.jsx.
function RequireAuth({ children }) {
  const { isLoggedIn } = useAuth();
  const location = useLocation();
  // "from" dipakai LoginPage untuk kembali ke halaman tujuan setelah login.
  if (!isLoggedIn) return <Navigate to="/masuk" replace state={{ from: location }} />;
  return children;
}

// Halaman khusus admin. Ini hanya pengaman tampilan; data admin sendiri dijaga di server (403 kalau bukan admin).
function RequireAdmin({ children }) {
  const { user } = useAuth();
  if (user?.accessRole !== "admin") return <Navigate to="/main" replace />;
  return children;
}

// Komponen generik untuk halaman dashboard yang belum didesain, supaya
// tiap link sidebar tetap render judul yang sesuai tanpa bikin file baru.
function ComingSoonRoute({ title }) {
  return <DashboardComingSoon title={title} />;
}

// Peta item sidebar -> elemen halaman yang sudah punya desain asli.
const READY_PAGES = {
  "/main": <DashboardHomePage />,
  "/main/ai-generative-studio": <AiGenerativeStudioPage />,
  "/main/shared-workforce": <SharedWorkforcePage />,
  "/main/haki-studio": <HakiStudioPage />,
   "/main/member-card": <MemberCardPage />,
};

export default function App() {
  const { pathname } = useLocation();
  // Halaman login/daftar dan verifikasi QR tampil polos (tanpa navbar & footer).
  const isAuthRoute =
    AUTH_ROUTES.includes(pathname) || pathname.startsWith("/verifikasi/") || pathname.startsWith("/reset-password/");
  const isDashboardRoute = pathname.startsWith("/main");

  return (
    <>
      <ScrollToTop />
      {!isAuthRoute && !isDashboardRoute && <Navbar />}
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/layanan" element={<LayananPage />} />
          <Route path="/tentang-kami" element={<TentangKamiPage />} />
          <Route path="/masuk" element={<LoginPage />} />
          <Route path="/daftar" element={<RegisterPage />} />
          <Route path="/lupa-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          {/* Publik: tujuan scan QR kartu anggota */}
          <Route path="/verifikasi/:token" element={<VerifyPage />} />

          <Route
            element={
              <RequireAuth>
                <DashboardLayout pageTitle={<DashboardTitle />} />
              </RequireAuth>
            }
          >
            {SIDEBAR_NAV.flatMap((group) =>
              group.items.map((item) => (
                <Route
                  key={item.to}
                  path={item.to}
                  element={READY_PAGES[item.to] || <ComingSoonRoute title={item.label} />}
                />
              ))
            )}
            <Route path="/main/profile" element={<ProfilePage />} />
            <Route path="/main/admin/anggota" element={<RequireAdmin><AdminMembersPage /></RequireAdmin>} />
            <Route path="/main/admin/haki" element={<RequireAdmin><AdminHakiPage /></RequireAdmin>} />
            <Route path="/main/admin/workforce" element={<RequireAdmin><AdminWorkforcePage /></RequireAdmin>} />
            <Route path="/main/admin/ai" element={<RequireAdmin><AdminAiPage /></RequireAdmin>} />
            <Route path="/main/admin/log" element={<RequireAdmin><AdminLogPage /></RequireAdmin>} />
          </Route>
        </Routes>
      </main>
      {!isAuthRoute && !isDashboardRoute && <Footer />}
    </>
  );
}

// Judul topbar mengikuti label menu sidebar yang sedang aktif.
function DashboardTitle() {
  const { pathname } = useLocation();
  if (pathname === "/main/profile") return "Profil Saya";
  const allItems = [...SIDEBAR_NAV.flatMap((g) => g.items), ...ADMIN_NAV.items];
  const match = allItems.find((i) => i.to === pathname);
  return match?.label || "Main";
}
