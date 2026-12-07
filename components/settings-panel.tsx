"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { ModeToggle } from "./mode-toggle";
import { EditorFont, useEditorFont } from "@/hooks/useEditorFont";
import { useFocusMode } from "@/hooks/useFocusMode";
import { fontFamilies } from "@/lib/editorFont";

const FONTS: { label: string; value: EditorFont }[] = [
  { label: "Default", value: "default" },
  { label: "Sans", value: "Lora" },
  { label: "Mono", value: "JetBrains Mono" },
];

interface SettingsPanelProps {
  /** False while the dialog is closed, so nothing is read or written. */
  enabled?: boolean;
}

/**
 * The settings controls themselves, shared by the sidebar dialog and the
 * /settings page so the two can never drift apart.
 */
export const SettingsPanel = ({ enabled = true }: SettingsPanelProps) => {
  const { editorFont, setEditorFont } = useEditorFont({ enabled });
  const { focusMode, setFocusMode } = useFocusMode({ enabled });

  return (
    <div className="divide-primary/10 divide-y">
      <div className="flex items-center justify-between py-2">
        <div className="flex flex-col gap-y-1">
          <Label>Appearance</Label>
          <span className="text-muted-foreground text-xs">
            Customize how Zotion looks on your device.
          </span>
        </div>
        <ModeToggle />
      </div>
      <div className="flex flex-col gap-y-3 py-2">
        <div className="flex flex-col gap-y-1">
          <Label>Editor font</Label>
          <span className="text-muted-foreground text-xs">
            Choose the font used in the editor.
          </span>
        </div>
        <div className="flex gap-2">
          {FONTS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setEditorFont(option.value)}
              aria-pressed={editorFont === option.value}
              className={cn(
                "hover:bg-primary/5 focus-visible:ring-primary flex min-h-11 flex-1 flex-col items-center gap-1 rounded-md border px-3 py-2 text-sm transition focus-visible:ring-2 focus-visible:outline-none",
                editorFont === option.value && "ring-primary ring",
              )}
            >
              <span
                className="text-xl font-medium"
                style={{
                  fontFamily: fontFamilies[option.value],
                }}
              >
                Ag
              </span>
              <span className="text-muted-foreground text-xs">
                {option.label}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 py-2">
        <div className="flex flex-col gap-y-1">
          <Label>Focus mode</Label>
          <span className="text-muted-foreground text-xs">
            Collapse the sidebar and topbar to minimize distractions and focus
            on your content.
          </span>
          <span className="text-muted-foreground text-xs">
            Shortcut:
            <kbd className="bg-muted text-muted-foreground pointer-events-none ml-2 hidden h-5 items-center gap-1 rounded border px-1.5 font-mono text-xs font-medium opacity-100 select-none md:inline-flex dark:bg-muted">
              Ctrl + Shift + F
            </kbd>
          </span>
        </div>
        <Switch checked={focusMode} onCheckedChange={setFocusMode} />
      </div>
    </div>
  );
};
