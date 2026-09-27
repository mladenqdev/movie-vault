"use client";

import { useEffect, useRef, ReactNode } from "react";
import { createPortal } from "react-dom";

interface BaseModalProps {
  onClose: () => void;
  children: ReactNode;
  /** replaces the default backdrop background + padding ("bg-black/70 p-4") */
  backdropClassName?: string;
  ariaLabel?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

let openModals = 0;
let previousOverflow = "";

function visibleFocusable(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(element => !element.matches(":disabled") && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden");
}

/**
 * Shared modal shell: portal, backdrop click + Escape to close,
 * focus trap, focus restore and body scroll lock.
 * Children provide their own styled content box.
 */
export default function BaseModal({
  onClose,
  children,
  backdropClassName = "bg-black/70 p-4",
  ariaLabel,
}: BaseModalProps) {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  // lock body scroll while open
  useEffect(() => {
    if (openModals++ === 0) { previousOverflow = document.body.style.overflow; document.body.style.overflow = "hidden"; }
    return () => {
      if (--openModals === 0) document.body.style.overflow = previousOverflow;
    };
  }, []);

  // move focus into the modal on mount, restore it on unmount
  useEffect(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const first = contentRef.current ? visibleFocusable(contentRef.current)[0] : undefined;
    (first ?? contentRef.current)?.focus();
    return () => previouslyFocused.current?.focus();
  }, []);

  // escape to close + trap tab focus inside the modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (!contentRef.current || !dialogs[dialogs.length - 1]?.contains(contentRef.current)) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !contentRef.current) return;

      const focusable = visibleFocusable(contentRef.current);
      if (focusable.length === 0) { e.preventDefault(); contentRef.current.focus(); return; }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (
        e.shiftKey &&
        (active === first || !contentRef.current.contains(active))
      ) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !contentRef.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className={`fixed inset-0 z-[60] flex items-center justify-center ${backdropClassName}`}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={contentRef}
        tabIndex={-1}
        className="contents focus:outline-none"
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
