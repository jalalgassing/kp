import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { ActionButton, Item, Link, Menu, MenuTrigger, SearchField, Text } from "@adobe/react-spectrum";
import Add from "@spectrum-icons/workflow/Add";
import Bell from "@spectrum-icons/workflow/Bell";
import Chat from "@spectrum-icons/workflow/Chat";
import LogOut from "@spectrum-icons/workflow/LogOut";
import User from "@spectrum-icons/workflow/User";
import { useAuth } from "../context/AuthContext.jsx";
import { ADMIN_NAV, SIDEBAR_NAV } from "../data/sidebarNav.js";
import Btn from "../components/ui/Btn.jsx";
import { Icon } from "./icons.jsx";
import logo from "../assets/images/logo.png";
import "./DashboardLayout.css";

/**
 * Shell aplikasi untuk semua halaman "Main" (setelah login): sidebar kiri +
 * topbar atas, kontennya di-render lewat <Outlet /> (diisi oleh route anak
 * di App.jsx).
 *
 * Komponen Adobe Spectrum yang dipakai di sini:
 *  - <Link>        -> item navigasi sidebar (href + aria-current, router-aware)
 *  - <MenuTrigger> -> menu profil/logout di dasar sidebar
 *  - <SearchField> -> kolom pencarian topbar
 *  - <ActionButton>-> tombol ikon (tambah, notifikasi, pesan)
 *  - <Button>      -> tombol "Invite"
 */
export default function DashboardLayout({ pageTitle }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const initials = (user?.name || "P")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  // Menu "Admin" hanya muncul untuk akun berperan admin.
  const navGroups = user?.accessRole === "admin" ? [...SIDEBAR_NAV, ADMIN_NAV] : SIDEBAR_NAV;

  const isActive = (to) => (to === "/main" ? pathname === "/main" : pathname === to || pathname.startsWith(`${to}/`));

  return (
    <div className="dash">
      <aside className="dash-sidebar">
        <div className="dash-sidebar__brand">
          <img src={logo} alt="Parakarsa" />
        </div>

        <nav className="dash-sidebar__nav" aria-label="Menu utama">
          {navGroups.map((group) => (
            <div className="dash-sidebar__group" key={group.group}>
              <p className="dash-sidebar__group-label">{group.group}</p>
              {group.items.map((item) => {
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    href={item.to}
                    isQuiet
                    variant="secondary"
                    aria-current={active ? "page" : undefined}
                    UNSAFE_className={`dash-sidebar__link ${active ? "dash-sidebar__link--active" : ""}`}
                  >
                    <Icon name={item.icon} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <MenuTrigger direction="top" align="start">
          <ActionButton UNSAFE_className="dash-sidebar__profile" aria-label="Menu akun">
            <span className="dash-sidebar__avatar">{initials}</span>
            <span className="dash-sidebar__profile-text">
              <strong>{user?.name || "Pengguna"}</strong>
              <small>{user?.role || "Anggota"}</small>
            </span>
          </ActionButton>
          <Menu
            onAction={(key) => {
              if (key === "profile") navigate("/main/profile");
              else if (key === "logout") handleLogout();
            }}
          >
            <Item key="profile" textValue="Profil Saya">
              <User size="S" />
              <Text>Profil Saya</Text>
            </Item>
            <Item key="logout" textValue="Logout">
              <LogOut size="S" />
              <Text>Logout</Text>
            </Item>
          </Menu>
        </MenuTrigger>
      </aside>

      <div className="dash-main">
        <header className="dash-topbar">
          <h1 className="dash-topbar__title">{pageTitle}</h1>

          <SearchField aria-label="Cari" placeholder="Search" UNSAFE_className="dash-topbar__search" width="size-3600" />

          <div className="dash-topbar__actions">
            <ActionButton aria-label="Tambah" UNSAFE_className="dash-icon-btn dash-icon-btn--round">
              <Add />
            </ActionButton>
            <div className="dash-avatar-group" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <Btn UNSAFE_className="dash-invite-btn">Invite</Btn>
            <ActionButton aria-label="Notifikasi" UNSAFE_className="dash-icon-btn">
              <Bell />
            </ActionButton>
            <ActionButton aria-label="Pesan" UNSAFE_className="dash-icon-btn dash-icon-btn--dark">
              <Chat />
            </ActionButton>
          </div>
        </header>

        <main className="dash-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
