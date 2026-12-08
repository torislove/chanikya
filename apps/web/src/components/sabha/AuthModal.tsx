import type { ChanikyaAccount } from "../../types";
import { AuthCard } from "../auth/AuthCard";

interface AuthModalProps {
  onSuccess: (account: ChanikyaAccount) => void;
  onClose: () => void;
}

export function AuthModal({ onSuccess, onClose }: AuthModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <AuthCard onSuccess={onSuccess} onClose={onClose} />
      </div>
    </div>
  );
}
