import { Button, Text } from "@adobe/react-spectrum";
import { useNavigate } from "react-router-dom";

/**
 * Tombol standar Parakarsa = Adobe Spectrum <Button>.
 *
 * Menggantikan class lama `.btn .btn-primary/.btn-amber/.btn-ghost/.btn-outline`.
 *
 *   tone="primary"  -> Spectrum variant "accent"  (hijau Parakarsa)  [default]
 *   tone="amber"    -> Spectrum variant "accent"  (amber)
 *   tone="ghost"    -> Spectrum variant "secondary" + style outline
 *   tone="outline"  -> Spectrum variant "primary"   + style outline
 *   tone="white"    -> staticColor white (di atas latar gelap), isi putih
 *   tone="white-outline" -> staticColor white, outline
 *
 *   to="/path"      -> pindah halaman lewat React Router
 *   href="https://" -> link eksternal (tab baru)
 *   block           -> penuh lebar
 */
const TONES = {
  primary: { variant: "accent" },
  amber: { variant: "accent", className: "pk-btn--amber" },
  ghost: { variant: "secondary", style: "outline" },
  outline: { variant: "primary", style: "outline" },
  white: { variant: "primary", staticColor: "white" },
  "white-outline": { variant: "primary", style: "outline", staticColor: "white" },
};

export default function Btn({
  tone = "primary",
  to,
  href,
  onPress,
  block = false,
  icon = null,
  iconEnd = false,
  className = "",
  UNSAFE_className = "",
  children,
  ...rest
}) {
  const navigate = useNavigate();
  const t = TONES[tone] || TONES.primary;

  const handlePress = (e) => {
    onPress?.(e);
    if (to) navigate(to);
    else if (href) window.open(href, "_blank", "noopener,noreferrer");
  };

  const classes = [t.className, block && "pk-btn--block", iconEnd && "pk-btn--icon-end", className, UNSAFE_className].filter(Boolean).join(" ");

  return (
    <Button
      variant={t.variant}
      style={t.style}
      staticColor={t.staticColor}
      UNSAFE_className={classes}
      onPress={handlePress}
      {...rest}
    >
      {icon}
      {typeof children === "string" ? <Text>{children}</Text> : children}
    </Button>
  );
}
