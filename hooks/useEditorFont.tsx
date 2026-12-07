import { db } from "@/lib/db/client";
import { useServerQuery } from "@/hooks/useServerQuery";
import { useLocalStorage } from "usehooks-ts";

export type EditorFont = "default" | "Lora" | "JetBrains Mono";

interface UseEditorFontOptions {
  enabled?: boolean;
}

export const useEditorFont = ({ enabled = true }: UseEditorFontOptions) => {
  const [cachedFont, setCachedFont] = useLocalStorage<EditorFont>(
    "zotion-editor-font",
    "default",
  );

  const { data: settings } = useServerQuery(
    () =>
      enabled ? db.userSettings.getUserSettings() : Promise.resolve(null),
    [enabled],
  );
  const updateSettings = db.userSettings.updateUserSettings;
  const isFontLoading = enabled && settings === undefined;

  const editorFont: EditorFont =
    (settings?.editorFont as EditorFont) ?? cachedFont;

  const setEditorFont = (font: EditorFont) => {
    if (!enabled) return;
    setCachedFont(font);
    updateSettings({ editorFont: font }).catch(console.error);
  };

  return { editorFont, setEditorFont, isFontLoading };
};
