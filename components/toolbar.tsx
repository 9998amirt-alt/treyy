"use client";

import { ComponentRef, useEffect, useRef, useState } from "react";

import { db } from "@/lib/db/client";
import { updateDocumentTitle } from "@/lib/db/browser-write";
import { notifyDbChange } from "@/lib/db/events";
import { Doc } from "@/lib/db/types";

import { useCoverImage } from "@/hooks/useCoverImage";

import { Button } from "./ui/button";
import TextareaAutosize from "react-textarea-autosize";
import { IconPicker } from "./icon-picker";
import { ImageIcon, Smile, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { EditorFont } from "@/hooks/useEditorFont";
import { fontFamilies } from "@/lib/editorFont";

interface ToolbarProps {
  initialData: Doc<"documents">;
  editorFont?: string;
  preview?: boolean;
}

export const Toolbar = ({ initialData, preview, editorFont }: ToolbarProps) => {
  const inputRef = useRef<ComponentRef<"textarea">>(null);

  const [isEditing, setIsEditing] = useState(false);
  // null means "show the stored title"; a string is the in-progress edit.
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? initialData.title;

  const update = db.documents.update;
  const removeIcon = db.documents.removeIcon;

  const coverImage = useCoverImage();

  const disableInput = () => {
    setIsEditing(false);
    if (!value.trim()) {
      setDraft(null);
    }
  };

  useEffect(() => {
    if (draft === null) return;

    const title = draft.trim() || "Untitled";
    if (title === initialData.title) return;

    const timer = setTimeout(() => {
      // Same reason as the navbar title: a server action fired from a timer
      // never reaches the server here, so the write goes through the browser
      // client and then tells the mounted queries to reload.
      updateDocumentTitle(initialData._id, title)
        .then(() => notifyDbChange())
        .catch((e) => console.error("Renaming the page failed:", e));
    }, 400);

    return () => clearTimeout(timer);
  }, [draft, initialData._id, initialData.title, update]);

  const onInput = (value: string) => {
    setDraft(value);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      setIsEditing(false);
      inputRef.current?.blur();
    }
  };

  const onIconSelect = (icon: string) => {
    update({
      id: initialData._id,
      icon,
    });
  };

  const onRemoveIcon = () => {
    removeIcon({
      id: initialData._id,
    });
  };

  return (
    <div className="group relative pl-12">
      {!!initialData.icon && !preview && (
        <div
          className={cn(
            "group/icon relative z-10 flex w-max items-center gap-x-2",
            !initialData.coverImage && "pt-6",
            initialData.coverImage && "-mt-8",
          )}
        >
          <IconPicker onChange={onIconSelect}>
            <p className="text-6xl transition hover:opacity-75">
              {initialData.icon}
            </p>
          </IconPicker>
          <Button
            onClick={onRemoveIcon}
            aria-label="Remove icon"
            className="text-muted-foreground dark:bg-dark dark:hover:bg-dark/80 rounded-full text-xs opacity-100 transition group-hover/icon:opacity-100 md:opacity-0"
            variant="outline"
            size="icon"
          >
            <X className="size-4" />
          </Button>
        </div>
      )}
      {!!initialData.icon && preview && (
        <p
          className={cn(
            "text-6xl",
            !initialData.coverImage && "pt-6",
            initialData.coverImage && "-mt-8",
          )}
        >
          {initialData.icon}
        </p>
      )}
      <div className="flex items-center gap-x-1 py-2 opacity-100 md:opacity-0 md:group-hover:opacity-100">
        {!initialData.icon && !preview && (
          <IconPicker asChild onChange={onIconSelect}>
            <Button
              className="text-muted-foreground text-xs"
              variant="outline"
              size="sm"
            >
              <Smile className="mr-2 size-4" />
              Add icon
            </Button>
          </IconPicker>
        )}
        {!initialData.coverImage && !preview && (
          <Button
            onClick={coverImage.onOpen}
            className="text-muted-foreground text-xs"
            variant="outline"
            size="sm"
          >
            <ImageIcon className="mr-2 size-4" />
            Add Cover
          </Button>
        )}
      </div>

      <TextareaAutosize
        ref={inputRef}
        placeholder="Untitled"
        spellCheck="false"
        onBlur={disableInput}
        onFocus={() => setIsEditing(true)}
        onKeyDown={onKeyDown}
        value={value}
        disabled={preview}
        onChange={(e) => onInput(e.target.value)}
        style={{ fontFamily: fontFamilies[editorFont as EditorFont] }}
        className={cn(
          "w-full resize-none bg-transparent font-bold wrap-break-word outline-hidden",
          "text-foreground placeholder:text-muted-foreground disabled:cursor-default dark:text-foreground",
          !isEditing && "cursor-pointer",
          initialData.smallText ? "text-4xl" : "text-5xl",
        )}
      />
    </div>
  );
};
