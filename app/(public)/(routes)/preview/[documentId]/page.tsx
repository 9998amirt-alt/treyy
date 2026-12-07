import type { Id } from "@/lib/db/types";

import PreviewView from "./preview-view";

interface PreviewPageProps {
  params: Promise<{
    documentId: Id<"documents">;
  }>;
}

/**
 * Server component: the route param is awaited here so the signed-out preview
 * page never suspends on a client-side `use(params)` remount (same pattern the
 * document page got on dev).
 */
const PreviewPage = async ({ params }: PreviewPageProps) => {
  const { documentId } = await params;

  return <PreviewView documentId={documentId} />;
};

export default PreviewPage;
