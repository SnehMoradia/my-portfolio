import { useEffect, type ReactNode } from 'react';

export interface ModalProps {
  title: string;
  titleId: string;
  onClose: () => void;
  children: ReactNode;
}

export default function Modal({ title, titleId, onClose, children }: ModalProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[rgba(13,15,20,0.78)] backdrop-blur-[6px] flex items-center justify-center p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div
        className="chat-scrollbar w-full max-w-[680px] max-h-[90vh] overflow-y-auto overflow-x-hidden bg-black-blue border border-[rgba(213,255,63,0.28)] rounded-2xl p-8 max-[640px]:p-5 text-white shadow-[0_24px_64px_rgba(0,0,0,0.65)] flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-ui font-bold text-[28px] text-neon-green" id={titleId}>
            {title}
          </h3>
          <button
            type="button"
            className="w-9 h-9 rounded-lg bg-dark-blue text-white text-[20px] inline-flex items-center justify-center hover:text-neon-green focus-visible:outline-2 focus-visible:outline-neon-green focus-visible:outline-offset-4"
            aria-label="Close modal"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
