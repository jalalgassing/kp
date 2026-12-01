import { ActionButton, Dialog, DialogContainer } from "@adobe/react-spectrum";
import Close from "@spectrum-icons/workflow/Close";

/**
 * Pembungkus modal = Adobe Spectrum <DialogContainer> + <Dialog>.
 * Memberi focus-trap, tombol Esc, klik di luar untuk menutup, dan scrim bawaan Spectrum.
 * Isi modal (children) tetap memakai CSS Parakarsa masing-masing.
 * Tombol tutup (X) = Spectrum <ActionButton>.
 */
export default function ModalDialog({ onClose, label, closeClassName = "", children }) {
  return (
    <DialogContainer onDismiss={onClose} isDismissable>
      <Dialog aria-label={label} UNSAFE_className="pk-dialog">
        <ActionButton
          isQuiet
          aria-label="Tutup"
          UNSAFE_className={`pk-dialog__close ${closeClassName}`}
          onPress={onClose}
        >
          <Close size="S" />
        </ActionButton>
        {children}
      </Dialog>
    </DialogContainer>
  );
}
