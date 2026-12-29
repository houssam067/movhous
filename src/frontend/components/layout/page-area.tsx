"use client";

import { createContext, useContext } from "react";

const InPage = createContext(false);

/** Marks what is the page itself, as opposed to the details window that opens over it. */
export function PageArea({ children }: { children: React.ReactNode }) {
  return <InPage value={true}>{children}</InPage>;
}
export const useInPage = () => useContext(InPage);
