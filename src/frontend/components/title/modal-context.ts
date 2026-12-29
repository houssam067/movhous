"use client";

import { createContext, useContext } from "react";

/** True inside the details window, where links replace the window's title instead of stacking a new one. */
export const ModalContext = createContext(false);
export const useInModal = () => useContext(ModalContext);
