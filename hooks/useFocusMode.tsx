import { db } from "@/lib/db/client";
import { useUserSettings } from "@/hooks/useUserSettings";

interface UseFocusModeOptions {
  enabled?: boolean;
}

export const useFocusMode = ({ enabled = true }: UseFocusModeOptions = {}) => {
  const { data: settings } = useUserSettings(enabled);
  const updateSettings = db.userSettings.updateUserSettings;

  const focusMode = settings?.focusMode ?? false;

  const setFocusMode = (value: boolean) => {
    if (!enabled) return;
    updateSettings({ focusMode: value });
  };

  return { focusMode, setFocusMode };
};
