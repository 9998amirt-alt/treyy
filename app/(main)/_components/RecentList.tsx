import { db } from "@/lib/db/client";
import { Doc } from "@/lib/db/types";
import { useServerQuery } from "@/hooks/useServerQuery";
import { Item } from "./Item";
import { FileClock, FileIcon } from "lucide-react";
import { useParams, useRouter } from "next/navigation";

interface RecentListProps {
  navDrawer?: boolean;
  /** Rows from the sidebar's single read; the list fetches only without it. */
  data?: Doc<"documents">[];
  isLoading?: boolean;
}

export default function RecentList({
  navDrawer,
  data,
  isLoading,
}: RecentListProps) {
  const params = useParams();
  const router = useRouter();
  const supplied = isLoading !== undefined;
  const { data: queried } = useServerQuery(
    () => db.documents.getRecentlyOpened(),
    [],
    !supplied,
  );
  const documents = supplied ? data : queried;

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
    <div>
      <p className="text-muted-foreground/60 flex items-center px-3 py-1 text-[13px] font-medium">
        <FileClock className="mr-1 size-3 shrink-0" />
        Recently opened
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
            showDragHandle={false}
            navDrawer={navDrawer}
            createdAt={document._creationTime}
            updatedAt={document.updatedAt}
          />
        </div>
      ))}
    </div>
  );
}
