"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SettingsPanel } from "@/components/settings-panel";
import { useSettings } from "@/hooks/useSettingsModal";

export const SettingsModal = () => {
  const settings = useSettings();

  return (
    <Dialog open={settings.isOpen} onOpenChange={settings.onClose}>
      <DialogTitle hidden>Settings</DialogTitle>
      <DialogContent className="dark:bg-dark">
        <DialogHeader className="border-b pb-2">
          <h2 className="text-lg font-medium">My settings</h2>
        </DialogHeader>
        <SettingsPanel enabled={settings.isOpen} />
      </DialogContent>
    </Dialog>
  );
};
