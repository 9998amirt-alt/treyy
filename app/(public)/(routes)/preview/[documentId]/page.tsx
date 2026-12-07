import { notFound } from "next/navigation";

import { readPublicDocument } from "@/lib/db/reads";

import PreviewView from "./preview-view";

interface PreviewPageProps {
  params: Promise<{
    documentId: string;
  }>;
}

/**
 * A published page, rendered on the server.
 *
 * The read happens here, as an anonymous visitor, and only a published,
 * non-archived document is allowed through. Anything else calls `notFound()`,
 * so unpublishing, trashing or deleting a note makes its public URL answer
 * 404 on the very next request instead of serving a page that resolves to
 * "Not found" in the browser after a 200.
 *
 * `force-dynamic` keeps the HTML out of the build cache: this URL's content is
 * a live answer about the document's current state, not a snapshot.
 */
export const dynamic = "force-dynamic";

const PreviewPage = async ({ params }: PreviewPageProps) => {
  const { documentId } = await params;

  const document = await readPublicDocument(documentId);

  if (!document) notFound();

  return <PreviewView document={document} />;
};

export default PreviewPage;
