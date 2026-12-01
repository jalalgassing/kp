import { useEffect, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { ActionButton, Divider, Item, Link, Menu, MenuTrigger, Section, Text } from "@adobe/react-spectrum";
import ShowMenu from "@spectrum-icons/workflow/ShowMenu";
import ChevronDown from "@spectrum-icons/workflow/ChevronDown";
import LogOut from "@spectrum-icons/workflow/LogOut";
import Home from "@spectrum-icons/workflow/Home";
import { useAuth } from "../context/AuthContext.jsx";
import Btn from "./ui/Btn.jsx";
import logo from "../assets/images/logo.png";
import "./Navbar.css";

const NAV_LINKS = [
  { label: "Beranda", to: "/" },
  { label: "Layanan", to: "/layanan" },
  { label: "Tentang Kami", to: "/tentang-kami" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const { user, isLoggedIn, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className={`navbar ${scrolled ? "navbar--scrolled" : ""}`}>
      <div className="container navbar__inner">
        <RouterLink to="/" className="navbar__brand">
          <img src={logo} alt="Parakarsa" />
        </RouterLink>

        {/* Navigasi utama (desktop) — Spectrum <Link> */}
        <nav className="navbar__links" aria-label="Navigasi utama">
          {NAV_LINKS.map((link) => {
            const active = link.to === "/" ? pathname === "/" : pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                href={link.to}
                isQuiet
                variant="secondary"
                aria-current={active ? "page" : undefined}
                UNSAFE_className={`navbar__link ${active ? "navbar__link--active" : ""}`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Aksi (desktop) */}
        <div className="navbar__actions">
          {isLoggedIn ? (
            <ProfileMenu user={user} onLogout={handleLogout} />
          ) : (
            <>
              <Btn tone="ghost" to="/masuk">Masuk</Btn>
              <Btn tone="amber" to="/daftar">Daftar →</Btn>
            </>
          )}
        </div>

        {/* Menu hamburger (mobile) — Spectrum MenuTrigger + Menu */}
        <div className="navbar__toggle">
          <MenuTrigger align="end">
            <ActionButton isQuiet aria-label="Buka menu">
              <ShowMenu />
            </ActionButton>
            <Menu
              onAction={(key) => {
                if (key === "logout") handleLogout();
                else navigate(String(key));
              }}
            >
              <Section>
                {NAV_LINKS.map((l) => (
                  <Item key={l.to}>{l.label}</Item>
                ))}
              </Section>
              <Section>
                {isLoggedIn ? (
                  [
                    <Item key="/main" textValue="Main">
                      <Home size="S" />
                      <Text>Main</Text>
                    </Item>,
                    <Item key="logout" textValue="Logout">
                      <LogOut size="S" />
                      <Text>Logout</Text>
                    </Item>,
                  ]
                ) : (
                  [
                    <Item key="/masuk">Masuk</Item>,
                    <Item key="/daftar">Daftar →</Item>,
                  ]
                )}
              </Section>
            </Menu>
          </MenuTrigger>
        </div>
      </div>
    </header>
  );
}

function ProfileMenu({ user, onLogout }) {
  const navigate = useNavigate();
  const initials = (user?.name || "P")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <MenuTrigger align="end">
      <ActionButton UNSAFE_className="profile-menu__trigger" aria-label="Menu akun">
        <span className="profile-menu__avatar" aria-hidden="true">{initials}</span>
        <span className="profile-menu__name">{user?.name || "Pengguna"}</span>
        <ChevronDown size="S" />
      </ActionButton>
      <Menu onAction={(key) => (key === "logout" ? onLogout() : navigate(String(key)))}>
        <Item key="/main" textValue="Main">
          <Home size="S" />
          <Text>Main</Text>
        </Item>
        <Item key="logout" textValue="Logout">
          <LogOut size="S" />
          <Text>Logout</Text>
        </Item>
      </Menu>
    </MenuTrigger>
  );
}
