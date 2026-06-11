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
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // move focus into the modal on mount, restore it on unmount
  useEffect(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const first = contentRef.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? contentRef.current)?.focus();
    return () => previouslyFocused.current?.focus();
  }, []);

  // escape to close + trap tab focus inside the modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !contentRef.current) return;

      const focusable = Array.from(
        contentRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (
        e.shiftKey &&
        (active === first || !contentRef.current.contains(active))
      ) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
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
