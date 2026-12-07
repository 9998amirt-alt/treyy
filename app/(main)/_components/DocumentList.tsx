"use client";

import { useState, useEffect } from "react";
import { useServerQuery } from "@/hooks/useServerQuery";
import { useParams, useRouter } from "next/navigation";

import {
  DndContext,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import {
  restrictToVerticalAxis,
  restrictToParentElement,
} from "@dnd-kit/modifiers";
import { CSS } from "@dnd-kit/utilities";

import { db } from "@/lib/db/client";
import { Doc, Id } from "@/lib/db/types";

import { Item } from "./Item";

import { FileIcon } from "lucide-react";
import { toast } from "sonner";

interface SortableItemProps {
  document: Doc<"documents">;
  level: number;
  onExpand: (id: string) => void;
  expanded: boolean;
  onRedirect: (id: string) => void;
  activeId?: string | string[];
  isFavorite?: boolean;
  onFavorite?: (id: Id<"documents">) => void;
  navDrawer?: boolean;
}
interface DocumentListProps {
  parentDocumentId?: Id<"documents">;
  level?: number;
  /** When the sidebar already holds these rows, render them as-is. */
  data?: Doc<"documents">[];
  /** True while the supplying sidebar is still loading. */
  isLoading?: boolean;
  navDrawer?: boolean;
}

const SortableItem = ({
  document,
  level,
  onExpand,
  expanded,
  onRedirect,
  activeId,
  onFavorite,
  navDrawer,
}: SortableItemProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: document._id });

  const style = {
    transform: CSS.Transform.toString(
      transform ? { ...transform, scaleY: 1, scaleX: 1 } : null,
    ),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 100 : undefined,
    cursor: isDragging ? "grabbing" : "pointer",
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <Item
        id={document._id}
        onClick={() => onRedirect(document._id)}
        label={document.title}
        icon={FileIcon}
        documentIcon={document.icon ?? undefined}
        active={activeId === document._id}
        level={level}
        onExpand={() => onExpand(document._id)}
        expanded={expanded}
        isFavorite={document.isFavorite}
        onFavorite={() => onFavorite?.(document._id)}
        navDrawer={navDrawer}
        createdAt={document._creationTime}
        updatedAt={document.updatedAt}
      />
      {expanded && (
        <DocumentList
          parentDocumentId={document._id}
          level={level + 1}
          navDrawer={navDrawer}
        />
      )}
    </div>
  );
};

export const DocumentList = ({
  parentDocumentId,
  level = 0,
  data,
  isLoading,
  navDrawer,
}: DocumentListProps) => {
  const params = useParams();
  const router = useRouter();

  const reorder = db.documents.reorder;
  const toggleFavorite = db.documents.toggleFavorite;

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  // Drag order only applies while the server list it was built from is the
  // same array; a refetch drops it and the stored order wins again.
  const [dragOrder, setDragOrder] = useState<{
    base: Doc<"documents">[] | undefined;
    list: Doc<"documents">[];
  } | null>(null);

  // The top-level list is handed down by the sidebar; nested lists fetch
  // their own level when a page is expanded.
  const supplied = isLoading !== undefined;
  const { data: queried } = useServerQuery(
    () => db.documents.getSidebar({ parentDocument: parentDocumentId ?? null }),
    [parentDocumentId],
    !supplied,
  );
  const documents = supplied ? data : queried;

  const orderedDocuments =
    dragOrder && dragOrder.base === documents
      ? dragOrder.list
      : (documents ?? []);

  const onExpand = (documentId: string) => {
    setExpanded((prevExpanded) => ({
      ...prevExpanded,
      [documentId]: !prevExpanded[documentId],
    }));
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    document.body.classList.remove("cursor-grabbing");

    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const oldIndex = orderedDocuments.findIndex((doc) => doc._id === active.id);
    const newIndex = orderedDocuments.findIndex((doc) => doc._id === over.id);

    if (oldIndex === -1 || newIndex === -1) return;

    setDragOrder({
      base: documents,
      list: arrayMove(orderedDocuments, oldIndex, newIndex),
    });
    reorder({
      id: active.id as Id<"documents">,
      parentDocument: parentDocumentId,
      newOrder: newIndex,
    });
  };

  const onToggleFavorite = (id: Id<"documents">) => {
    const promise = toggleFavorite({ id });
    toast.promise(promise, {
      loading: "Updating favorites...",
      success: "Favorites updated!",
      error: "Failed to update favorites.",
    });
  };

  const onRedirect = (documentId: string) => {
    router.push(`/documents/${documentId}`);
  };

  if (supplied ? isLoading : documents === undefined) {
    return (
      <>
        <Item.Skeleton level={level} />
        {level === 0 && (
          <>
            <Item.Skeleton level={level} />
            <Item.Skeleton level={level} />
          </>
        )}
      </>
    );
  }

  return (
    <div className="w-full">
      {orderedDocuments.length === 0 && level !== 0 && (
        <p
          style={{ paddingLeft: level ? `${level * 12 + 25}px` : undefined }}
          className="text-muted-foreground/80 py-1 text-sm font-medium"
        >
          No pages inside
        </p>
      )}

      <DndContext
        sensors={sensors}
        onDragStart={() => {
          setDragOrder({ base: documents, list: documents ?? [] });
          document.body.classList.add("cursor-grabbing");
        }}
        onDragEnd={handleDragEnd}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        collisionDetection={closestCorners}
      >
        <SortableContext
          items={orderedDocuments.map((doc) => doc._id)}
          strategy={verticalListSortingStrategy}
        >
          {orderedDocuments.map((document) => (
            <SortableItem
              key={document._id}
              document={document}
              level={level}
              onExpand={onExpand}
              expanded={expanded[document._id]}
              onRedirect={onRedirect}
              activeId={params.documentId}
              isFavorite={document.isFavorite}
              onFavorite={onToggleFavorite}
              navDrawer={navDrawer}
            />
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
};
