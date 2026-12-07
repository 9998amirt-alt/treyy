"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db/client";
import { Id } from "@/lib/db/types";
import { cn } from "@/lib/utils";
import { useParams, useRouter } from "next/navigation";
import { useServerQuery } from "@/hooks/useServerQuery";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  ChevronDown,
  ChevronRight,
  Files,
  GripVertical,
  LucideIcon,
  MoreHorizontal,
  Plus,
  Settings,
  Star,
  Trash,
} from "lucide-react";

import { ActionTooltip } from "@/components/action-tooltip";
import { useNavDrawer } from "@/hooks/useNavDrawer";

interface ItemProps {
  id?: Id<"documents">;
  documentIcon?: string;
  active?: boolean;
  expanded?: boolean;
  level?: number;
  onExpand?: () => void;
  label?: string;
  onClick?: () => void;
  icon: LucideIcon;
  isFavorite?: boolean;
  onFavorite?: () => void;
  shortcut?: string;
  showDragHandle?: boolean;
  navDrawer?: boolean;
}

export const Item = ({
  id,
  label,
  onClick,
  icon: Icon,
  active,
  documentIcon,
  level = 0,
  onExpand,
  expanded,
  isFavorite,
  onFavorite,
  shortcut,
  showDragHandle = true,
  navDrawer,
}: ItemProps) => {
  const router = useRouter();
  const params = useParams();

  const { setInnerPopoverOpen } = useNavDrawer();

  const create = db.documents.create;
  const duplicate = db.documents.duplicate;
  const archive = db.documents.archive;
  const restore = db.documents.restore;

  const { data: document } = useServerQuery(
    async () => (id ? db.documents.getById({ documentId: id }) : null),
    [id],
  );

  const onArchive = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    if (!id) return;

    if (params.documentId === id) {
      router.push("/documents");
    }

    const promise = archive({ id });

    toast.promise(promise, {
      loading: "Moving to trash...",
      error: "Failed to archive note.",
    });

    promise.then(() => {
      toast("Note moved to trash", {
        action: {
          label: "Undo",
          onClick: () => restore({ id }),
        },
      });
    });
  };

  const handleExpand = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    onExpand?.();
  };

  const onCreate = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    if (!id) return;

    const promise = create({ title: "Untitled", parentDocument: id }).then(
      (documentId) => {
        if (!expanded) {
          onExpand?.();
        }
        router.push(`/documents/${documentId}`);
      },
    );

    toast.promise(promise, {
      loading: "Creating new note",
      success: "New note created.",
      error: "Failed to create note.",
    });
  };

  const onDuplicate = (event: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    event.stopPropagation();
    if (!id) return;

    const promise = duplicate({ id }).then((documentId) => {
      router.push(`/documents/${documentId}`);
    });

    toast.promise(promise, {
      loading: "Duplicating note...",
      success: "Note duplicated.",
      error: "Failed to duplicate note.",
    });
  };

  const onOpenChange = (open: boolean) => {
    if (!navDrawer) return;
    setInnerPopoverOpen(open);
  };

  const ChevronIcon = expanded ? ChevronDown : ChevronRight;

  return (
    <div
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick?.();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={label}
      style={{ paddingLeft: level ? `${level * 12 + 12}px` : "12px" }}
      className={cn(
        "group text-muted-foreground hover:bg-primary/5 focus-visible:ring-ring/50 relative flex min-h-6.75 w-full items-center py-1 pr-3 text-sm font-medium outline-none focus-visible:ring-[3px]",
        active && "bg-primary/5 text-primary",
        navDrawer && !id ? "rounded-full" : "rounded-none",
      )}
    >
      <div className="group flex items-center justify-center truncate">
        {!!id && showDragHandle && (
          <GripVertical className="text-muted-foreground/50 absolute left-0.5 size-3 opacity-0 group-hover:opacity-100" />
        )}
        {!!id && (
          <button
            type="button"
            aria-label={expanded ? "Collapse page" : "Expand page"}
            aria-expanded={!!expanded}
            className="focus-visible:ring-ring/50 mr-1 flex h-full items-center rounded-sm outline-none hover:bg-accent focus-visible:ring-[3px]"
            onClick={handleExpand}
          >
            <ChevronIcon className="text-muted-foreground/50 size-4 shrink-0" />
          </button>
        )}
        {documentIcon ? (
          <div className="mr-1 shrink-0 text-lg leading-none">
            {documentIcon}
          </div>
        ) : (
          <Icon
            className={`text-muted-foreground size-4.5 shrink-0 ${navDrawer && Icon === Settings ? "mr-0" : "mr-2"}`}
          />
        )}
        {label && (
          <span className="truncate" title={label}>
            {label}
          </span>
        )}
      </div>
      {shortcut && (
        <kbd className="bg-muted text-muted-foreground pointer-events-none ml-auto hidden h-5 items-center gap-1 rounded border px-1.5 font-mono text-xs font-medium opacity-100 select-none md:inline-flex dark:bg-muted">
          {shortcut}
        </kbd>
      )}
      {!!id && (
        <div className="ml-auto flex items-center gap-x-2">
          <ActionTooltip label="Add sub-page">
            <button
              type="button"
              aria-label="Add sub-page"
              onClick={onCreate}
              className="focus-visible:ring-ring/50 ml-auto flex h-full items-center rounded-sm opacity-100 transition outline-none hover:bg-accent focus-visible:ring-[3px] md:opacity-0 md:group-hover:opacity-100"
            >
              <Plus className="text-muted-foreground size-4" />
            </button>
          </ActionTooltip>
          <DropdownMenu onOpenChange={navDrawer ? onOpenChange : undefined}>
            <ActionTooltip label="More actions">
              <DropdownMenuTrigger onClick={(e) => e.stopPropagation()} asChild>
                <button
                  type="button"
                  aria-label="More actions"
                  className="focus-visible:ring-ring/50 ml-auto flex h-full items-center rounded-sm opacity-100 transition outline-none hover:bg-accent focus-visible:ring-[3px] md:opacity-0 md:group-hover:opacity-100"
                >
                  <MoreHorizontal className="text-muted-foreground size-4" />
                </button>
              </DropdownMenuTrigger>
            </ActionTooltip>
            <DropdownMenuContent
              className="w-65"
              align="start"
              side="right"
              forceMount
            >
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onFavorite?.();
                }}
              >
                <Star
                  className={cn(
                    "mr-2 size-4",
                    isFavorite && "fill-favorite text-favorite",
                  )}
                />
                {isFavorite ? "Remove from favorites" : "Add to favorites"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDuplicate}>
                <Files className="mr-2 size-4" />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onArchive}>
                <Trash className="mr-2 size-4" />
                Delete
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <div className="space-y-0.5 p-2 text-xs">
                <p className="text-muted-foreground/70">
                  Last edited on{" "}
                  {document
                    ? new Date(
                        document.updatedAt ?? document._creationTime,
                      ).toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })
                    : "..."}
                </p>
                <p className="text-muted-foreground/70">
                  Created on{" "}
                  {document
                    ? new Date(document._creationTime).toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "..."}
                </p>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
};

Item.Skeleton = function ItemSkeleton({ level }: { level?: number }) {
  return (
    <div
      style={{ paddingLeft: level ? `${level * 12 + 12}px` : "12px" }}
      className="flex min-h-6.75 w-full items-center gap-x-2 py-1 pr-3"
    >
      <Skeleton className="size-4.5 rounded-sm" />
      <Skeleton className="h-4 w-[30%] rounded-sm" />
    </div>
  );
};
