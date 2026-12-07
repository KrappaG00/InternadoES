import { notFound } from "next/navigation";
import { TOPIC_IDS, TopicIdSchema } from "@/types/medical";
import { TheoryReader } from "@/components/theory/TheoryReader";

export const dynamicParams = false;

export function generateStaticParams() {
  return TOPIC_IDS.map((topicId) => ({ topicId }));
}

export default async function TheoryTopicPage({
  params,
}: {
  params: Promise<{ topicId: string }>;
}) {
  const { topicId } = await params;
  const parsed = TopicIdSchema.safeParse(topicId);
  if (!parsed.success) {
    notFound();
  }

  return <TheoryReader topicId={parsed.data} />;
}
