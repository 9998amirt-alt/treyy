"use client";

import dynamic from "next/dynamic";
import { useState, useEffect, useRef } from "react";
import { useTheme } from "next-themes";

import { Cover } from "@/components/cover";
import { Toolbar } from "@/components/toolbar";
import { Skeleton } from "@/components/ui/skeleton";

import { db } from "@/lib/db/client";
import { Document, Id } from "@/lib/db/types";
import { useDocument } from "@/hooks/useDocument";
import { BlockNoteEditor } from "@blocknote/core";
import { TableOfContents } from "@/components/table-of-contents";
import { useEditorFont } from "@/hooks/useEditorFont";

interface DocumentViewProps {
  documentId: Id<"documents">;
  /** Read on the server by the page, so the editor renders on first paint. */
  initialDocument: Document;
}

const Editor = dynamic(() => import("@/components/editor"), { ssr: false });

const DocumentView = ({ documentId, initialDocument }: DocumentViewProps) => {
  const [editor, setEditor] = useState<BlockNoteEditor | null>(null);
  const { resolvedTheme } = useTheme();
  const isMarked = useRef(false);

  const { data: doc } = useDocument(documentId, initialDocument);

  const { editorFont, isFontLoading } = useEditorFont({ enabled: true });

  const update = db.documents.update;
  const markOpened = db.documents.markOpened;

  useEffect(() => {
    if (!doc || isMarked.current) return;
    isMarked.current = true;
    markOpened({ id: documentId });
  }, [doc, documentId, markOpened]);

  useEffect(() => {
    if (!doc) return;

    const title = `${doc.title || "Untitled"} | Zotion`;
    window.document.title = title;

    // The layout's metadata title is applied again by the framework shortly
    // after hydration, which used to leave the tab reading "Zotion" on a
    // document page. Put the page title back whenever that happens.
    const titleElement = window.document.querySelector("head > title");
    const observer = titleElement
      ? new MutationObserver(() => {
          if (window.document.title !== title) window.document.title = title;
        })
      : null;
    if (observer && titleElement) {
      observer.observe(titleElement, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }

    return () => observer?.disconnect();
  }, [doc, documentId]);

  useEffect(() => {
    const defaultFavicon =
      resolvedTheme === "dark" ? "/logo-dark.svg" : "/logo.svg";

    const link = window.document.querySelector(
      "link[rel~='icon']",
    ) as HTMLLinkElement;
    if (link && doc) {
      link.href = doc.icon
        ? `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text x='50%' y='50%' dominant-baseline='central' text-anchor='middle' font-size='100'>${doc.icon}</text></svg>`
        : defaultFavicon;
    }
  }, [doc, resolvedTheme]);

  useEffect(() => {
    if (!doc) return;
    // A page with no saved font is already rendered with the default one, so
    // writing the default back changed nothing on screen. It did cost an
    // UPDATE plus the full refetch that every mutation triggers, on every
    // page open: 59 such UPDATEs in pg_stat_statements on 74 pages.
    if ((doc.editorFont ?? "default") === editorFont) return;

    update({
      id: documentId,
      editorFont,
    });
  }, [doc, editorFont, documentId, update]);

  const activeFont = doc?.editorFont ?? editorFont;
  const isFullWidth = doc?.fullWidth ?? true;
  const isSmallText = doc?.smallText ?? false;
  const showToc = doc?.showToc ?? true;

  const onChange = (content: string) => {
    update({
      id: documentId,
      content,
    });
  };

  if (doc === undefined || isFontLoading) {
    return (
      <div>
        <Cover.Skeleton />
        <div className="mx-auto mt-10 md:max-w-3xl lg:max-w-4xl">
          <div className="space-y-4 pt-4 pl-8">
            <Skeleton className="h-14 w-1/2" />
            <Skeleton className="size-4/5" />
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        </div>
      </div>
    );
  }

  if (doc === null) {
    return <div>Not found</div>;
  }

  return (
    <div className="pb-35">
      <Cover url={doc.coverImage ?? undefined} />
      <div
        className={`relative mx-auto md:w-[90%] ${
          !isFullWidth ? "max-w-200" : ""
        }`}
      >
        <Toolbar key={doc._id} initialData={doc} editorFont={activeFont} />
        <Editor
          onChange={onChange}
          initialContent={doc.content ?? undefined}
          smallText={isSmallText}
          onEditorReady={setEditor}
          editorFont={activeFont}
        />
        {showToc && <TableOfContents editor={editor} />}
      </div>
    </div>
  );
};
export default DocumentView;
