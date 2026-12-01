import { Provider, defaultTheme } from "@adobe/react-spectrum";
import { useHref, useNavigate } from "react-router-dom";
import "./theme.css";

/**
 * Akar Adobe React Spectrum untuk seluruh aplikasi.
 *
 * - `theme={defaultTheme}` memuat token & CSS komponen Spectrum.
 * - `router` menghubungkan <Link>/<MenuItem href> Spectrum ke React Router,
 *   jadi pindah halaman tetap client-side (tanpa reload).
 * - `colorScheme="light"` sengaja dikunci karena desain Parakarsa terang
 *   (sama dengan <meta name="color-scheme" content="light"> di index.html).
 * - Skala (medium/large) dipilih otomatis oleh Spectrum: di layar sentuh
 *   (Android / mode mobile di DevTools) tombol otomatis lebih besar (>= 44px).
 */
export default function SpectrumRoot({ children }) {
  const navigate = useNavigate();
  return (
    <Provider
      theme={defaultTheme}
      colorScheme="light"
      locale="id-ID"
      router={{ navigate, useHref }}
      UNSAFE_className="pk-spectrum"
    >
      {children}
    </Provider>
  );
}
