"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db/client";
import { updateDocumentTitle } from "@/lib/db/browser-write";
import { notifyDbChange } from "@/lib/db/events";
import { Doc } from "@/lib/db/types";
import { ChangeEvent, useEffect, useRef, useState } from "react";

interface TitleProps {
  initialData: Doc<"documents">;
}

export const Title = ({ initialData }: TitleProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const update = db.documents.update;

  const [title, setTitle] = useState(initialData.title || "Untitled");
  const [isEditing, setIsEditing] = useState(false);

  const enableInput = () => {
    setTitle(initialData.title);
    setIsEditing(true);
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(0, inputRef.current.value.length);
    }, 0);
  };

  const disabledInput = () => {
    flush();
    setIsEditing(false);
  };

  // One write per pause, with the latest value: firing a server action on every
  // keystroke let an older response land last and overwrite the newer title.
  const pendingTitle = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const next = pendingTitle.current;
    pendingTitle.current = null;
    if (next === null) return;
    const title = next.trim() || "Untitled";
    if (title === initialData.title) return;
    updateDocumentTitle(initialData._id, title)
      .then(() => notifyDbChange())
      .catch((e) => console.error("Renaming the page failed:", e));
  };

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    setTitle(event.target.value);
    pendingTitle.current = event.target.value;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 500);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      disabledInput();
    }
  };

  return (
    <div className="flex min-w-0 items-center gap-x-1">
      {!!initialData.icon && <p>{initialData.icon}</p>}
      {isEditing ? (
        <Input
          ref={inputRef}
          onClick={enableInput}
          onBlur={disabledInput}
          onChange={onChange}
          onKeyDown={onKeyDown}
          value={title}
          className="h-7 px-2 focus-visible:ring-transparent lg:min-w-120"
        />
      ) : (
        <Button
          onClick={enableInput}
          title={initialData.title}
          variant="ghost"
          size="sm"
          className="h-auto max-w-[45vw] min-w-0 shrink overflow-hidden p-1 text-left font-normal md:max-w-[80vw]"
        >
          <span className="block min-w-0 truncate">{initialData?.title}</span>
        </Button>
      )}
    </div>
  );
};

Title.Skeleton = function TitleSkeleton() {
  return <Skeleton className="h-6 w-20 rounded-md" />;
};
