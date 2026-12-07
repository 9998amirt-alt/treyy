"use client";

import dynamic from "next/dynamic";

import { Cover } from "@/components/cover";
import { Toolbar } from "@/components/toolbar";
import { Document } from "@/lib/db/types";

interface PreviewViewProps {
  /** Already read and checked on the server: published, not archived. */
  document: Document;
}

const Editor = dynamic(() => import("@/components/editor"), { ssr: false });

/**
 * The reader's view of a published page. There is no query and no write path
 * in here: the page cannot be edited from this route, and nothing on it needs
 * the signed-in Supabase client.
 */
const PreviewView = ({ document }: PreviewViewProps) => {
  return (
    <div className="pb-40">
      <Cover preview url={document.coverImage ?? undefined} />
      <div className="mx-auto md:max-w-3xl lg:max-w-4xl">
        <Toolbar
          preview
          initialData={document}
          editorFont={document.editorFont ?? "default"}
        />
        <Editor
          editable={false}
          initialContent={document.content ?? undefined}
          editorFont={document.editorFont ?? "default"}
        />
      </div>
    </div>
  );
};
export default PreviewView;
