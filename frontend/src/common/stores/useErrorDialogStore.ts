import { create } from "zustand";
import type { ReactNode } from "react";

export interface ErrorDialogSection {
  heading: string;
  details: string[];
  href?: string;
  linkLabel?: string;
}

export interface ErrorDialogOptions {
  title: string;
  message: string;
  sections?: ErrorDialogSection[];
  suggestions?: string[];
  children?: ReactNode;
}

interface ErrorDialogState {
  options: ErrorDialogOptions | null;
  open: (options: ErrorDialogOptions) => void;
  close: () => void;
}

export const useErrorDialogStore = create<ErrorDialogState>((set) => ({
  options: null,
  open: (options) => set({ options }),
  close: () => set({ options: null }),
}));

export const errorDialog = {
  open: (options: ErrorDialogOptions) => useErrorDialogStore.getState().open(options),
  close: () => useErrorDialogStore.getState().close(),
};
