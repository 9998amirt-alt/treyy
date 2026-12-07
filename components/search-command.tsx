"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";

import { useIsClient } from "@/hooks/useIsClient";
import { useSearch } from "@/hooks/useSearch";

const SearchDialog = dynamic(() => import("@/components/search-dialog"), {
  ssr: false,
});

/**
 * Just the Ctrl+K hotkey. The palette (and its chunk) is loaded the first time
 * someone opens it.
 */
export const SearchCommand = () => {
  const isMounted = useIsClient();

  const toggle = useSearch((store) => store.toggle);
  const isOpen = useSearch((store) => store.isOpen);
  const onClose = useSearch((store) => store.onClose);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        toggle();
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [toggle]);

  if (!isMounted || !isOpen) {
    return null;
  }

  return <SearchDialog onClose={onClose} />;
};
