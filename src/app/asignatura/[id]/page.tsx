import { notFound } from "next/navigation";
import { SubjectWorkspace } from "@/components/portal/SubjectWorkspace";
import { MED8ES_SUBJECTS } from "@/data/med8es-pensum";

export const dynamicParams = false;

export function generateStaticParams() {
  return MED8ES_SUBJECTS.map((subject) => ({
    id: String(subject.correlative),
  }));
}

export default async function SubjectWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);
  const exists =
    Number.isInteger(numericId) &&
    MED8ES_SUBJECTS.some((s) => s.correlative === numericId);

  if (!exists) {
    notFound();
  }

  return <SubjectWorkspace subjectId={numericId} />;
}
