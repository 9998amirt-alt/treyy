import { db } from "@/lib/db/client";
import { useServerQuery } from "@/hooks/useServerQuery";

interface UseFocusModeOptions {
  enabled?: boolean;
}

export const useFocusMode = ({ enabled = true }: UseFocusModeOptions = {}) => {
  const { data: settings } = useServerQuery(
    () =>
      enabled ? db.userSettings.getUserSettings() : Promise.resolve(null),
    [enabled],
  );
  const updateSettings = db.userSettings.updateUserSettings;

  const focusMode = settings?.focusMode ?? false;

  const setFocusMode = (value: boolean) => {
    if (!enabled) return;
    updateSettings({ focusMode: value });
  };

  return { focusMode, setFocusMode };
};
