# Adobe React Spectrum di Parakarsa

Library: `@adobe/react-spectrum` (v3) + `@spectrum-icons/workflow`.

## Struktur
- `src/spectrum/SpectrumRoot.jsx` — `Provider` Spectrum (tema light, locale id-ID, terhubung ke React Router).
- `src/spectrum/theme.css` — tema Parakarsa (hijau/amber) lewat CSS variable `--spectrum-accent-*`.
- `src/components/ui/Btn.jsx` — tombol standar (`tone`: primary | amber | ghost | outline | white | white-outline; `to`, `href`, `icon`, `iconEnd`, `block`).
- `src/components/ui/ModalDialog.jsx` — modal (`DialogContainer` + `Dialog`).
- `src/components/ui/PasswordField.jsx`, `CarouselArrow.jsx`.

## Komponen yang dipakai
Button, ActionButton, ToggleButton, Link, MenuTrigger/Menu, ActionGroup (bottom nav),
TextField, SearchField, Switch, Tabs, Accordion/Disclosure, Dialog.

## Belum diganti (sengaja)
Baris daftar bergaya kartu (`m-link-row`, `m-feed__item`, `m-panel__row`), chip filter (`m-chip`, `swf-tag`),
ShareSheet, ScannerModal, dan tombol kustom lain yang bukan tombol aksi standar.
