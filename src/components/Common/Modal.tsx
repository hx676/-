import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '../ui/button';

type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children?: ReactNode;
  theme?: string;
  className?: string;
};

export const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  theme = 'dark',
  className = '',
}: ModalProps) => {
  if (!isOpen) return null;
  const isDark = theme === 'dark';
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`rounded-xl shadow-2xl w-[680px] max-w-[90vw] overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[85vh] border ${
          isDark ? 'bg-[#09090b] border-zinc-800' : 'bg-white border-zinc-200'
        } ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between p-5 border-b shrink-0 ${
            isDark ? 'border-zinc-800/50' : 'border-zinc-200'
          }`}
        >
          <h3 className={`font-bold text-lg ${isDark ? 'text-white' : 'text-zinc-900'}`}>
            {title}
          </h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className={
              isDark ? 'text-zinc-500 hover:text-white' : 'text-zinc-500 hover:text-zinc-900'
            }
            aria-label="Close"
          >
            <X size={18} />
          </Button>
        </div>
        <div
          className={`p-0 overflow-y-auto custom-scrollbar flex-1 ${isDark ? 'bg-[#09090b]' : 'bg-white'}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
