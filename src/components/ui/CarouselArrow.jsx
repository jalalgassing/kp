import { ActionButton } from "@adobe/react-spectrum";
import ArrowLeft from "@spectrum-icons/workflow/ArrowLeft";
import ArrowRight from "@spectrum-icons/workflow/ArrowRight";

/** Tombol panah carousel = Spectrum <ActionButton>. dir: "prev" | "next" */
export default function CarouselArrow({ dir = "next", label, onPress, isDisabled }) {
  return (
    <ActionButton UNSAFE_className="wc-arrow" aria-label={label} onPress={onPress} isDisabled={isDisabled}>
      {dir === "prev" ? <ArrowLeft /> : <ArrowRight />}
    </ActionButton>
  );
}
