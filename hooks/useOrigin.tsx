"use client";

import { useIsClient } from "@/hooks/useIsClient";

export const useOrigin = () => {
  const isClient = useIsClient();

  if (!isClient) {
    return "";
  }

  return window.location.origin;
};
