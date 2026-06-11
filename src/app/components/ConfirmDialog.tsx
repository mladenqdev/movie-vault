"use client";

import BaseModal from "./BaseModal";
import Loader from "./icons/Loader";

interface ConfirmDialogProps {
  title?: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmDialog = ({
  title = "Are you sure?",
  message,
  confirmLabel = "Delete",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => {
  return (
    <BaseModal onClose={onCancel} ariaLabel={title}>
      <div
        style={{ background: "linear-gradient(20deg, #333, #333 70%, #eee)" }}
        className="relative w-full max-w-sm text-white rounded-lg border border-gray-500 p-6"
      >
        <h2 className="text-lg font-bold mb-2">{title}</h2>
        <p className="text-sm text-gray-300 mb-6">{message}</p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="text-gray-300 hover:underline px-2"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="
              bg-red-600
              text-white
              rounded-full
              px-4
              py-1.5
              hover:bg-red-700
              transition-colors
              duration-300
              ease-in-out
              disabled:opacity-50
              disabled:cursor-not-allowed
              min-w-[80px]
              flex
              justify-center
            "
          >
            {loading ? <Loader /> : confirmLabel}
          </button>
        </div>
      </div>
    </BaseModal>
  );
};

export default ConfirmDialog;
