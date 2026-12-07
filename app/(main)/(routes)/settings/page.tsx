import type { Metadata } from "next";

import { SettingsPanel } from "@/components/settings-panel";

export const metadata: Metadata = {
  title: "Settings | Zotion",
};

/**
 * Settings as a real page, not only as the sidebar dialog. A reload, a
 * bookmark or a link someone shares now lands on something instead of a 404.
 * Same controls as the dialog: both render `SettingsPanel`.
 */
const SettingsPage = () => {
  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="text-2xl font-medium">My settings</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Appearance, editor font and focus mode.
      </p>
      <div className="mt-6">
        <SettingsPanel />
      </div>
    </div>
  );
};

export default SettingsPage;
