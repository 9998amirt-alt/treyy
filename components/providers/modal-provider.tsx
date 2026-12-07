"use client";

import dynamic from "next/dynamic";

import { useCoverImage } from "@/hooks/useCoverImage";
import { useIsClient } from "@/hooks/useIsClient";
import { useSettings } from "@/hooks/useSettingsModal";

// Both dialogs are mounted on demand, so their code (and the dropzone they
// pull in) is not part of any page's first load.
const SettingsModal = dynamic(
  () => import("@/components/modals/SettingsModal").then((m) => m.SettingsModal),
  { ssr: false },
);
const CoverImageModal = dynamic(
  () =>
    import("@/components/modals/CoverImageModal").then((m) => m.CoverImageModal),
  { ssr: false },
);

export const ModalProvider = () => {
  const isClient = useIsClient();
  const isSettingsOpen = useSettings((store) => store.isOpen);
  const isCoverOpen = useCoverImage((store) => store.isOpen);

  if (!isClient) {
    return null;
  }

  return (
    <>
      {isSettingsOpen && <SettingsModal />}
      {isCoverOpen && <CoverImageModal />}
    </>
  );
};
