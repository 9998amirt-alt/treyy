"use client";

import { useState } from "react";
import { useServerQuery } from "@/hooks/useServerQuery";
import { useParams, useRouter } from "next/navigation";
import { db } from "@/lib/db/client";
import { Doc, Id } from "@/lib/db/types";
import { Item } from "./Item";
import { DocumentList } from "./DocumentList";
import { FileIcon, Star } from "lucide-react";
import { toast } from "sonner";

interface FavoritesListProps {
  navDrawer?: boolean;
  /** Rows from the sidebar's single read; the list fetches only without it. */
  data?: Doc<"documents">[];
  isLoading?: boolean;
}

export const FavoritesList = ({
  navDrawer,
  data,
  isLoading,
}: FavoritesListProps) => {
  const params = useParams();
  const router = useRouter();
  const supplied = isLoading !== undefined;
  const { data: queried } = useServerQuery(
    () => db.documents.getFavorites(),
    [],
    !supplied,
  );
  const documents = supplied ? data : queried;
  const toggleFavorite = db.documents.toggleFavorite;
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const onToggleFavorite = (id: Id<"documents">) => {
    const promise = toggleFavorite({ id });
    toast.promise(promise, {
      loading: "Updating favorites...",
      success: "Favorites updated!",
      error: "Failed to update favorites.",
    });
  };

  const onExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (isLoading || documents === undefined) {
    return (
      <>
        <Item.Skeleton level={0} />
        <Item.Skeleton level={0} />
      </>
    );
  }

  if (documents.length === 0) return null;

  return (
    <div className="w-full">
      <p className="text-muted-foreground/60 flex items-center px-3 py-1 text-[13px] font-medium">
        <Star className="mr-1 size-3 shrink-0 fill-yellow-400 text-yellow-400" />
        Favorites
      </p>
      {documents.map((document) => (
        <div key={document._id}>
          <Item
            id={document._id}
            onClick={() => router.push(`/documents/${document._id}`)}
            label={document.title}
            icon={FileIcon}
            documentIcon={document.icon ?? undefined}
            active={params.documentId === document._id}
            level={0}
            expanded={expanded[document._id]}
            onExpand={() => onExpand(document._id)}
            isFavorite={document.isFavorite}
            onFavorite={() => onToggleFavorite(document._id)}
            showDragHandle={false}
            navDrawer={navDrawer}
            createdAt={document._creationTime}
            updatedAt={document.updatedAt}
          />
          {expanded[document._id] && (
            <DocumentList
              parentDocumentId={document._id}
              level={1}
              navDrawer={navDrawer}
            />
          )}
        </div>
      ))}
    </div>
  );
};
