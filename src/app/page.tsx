import { MANIFEST } from "@/components/data/manifestData";
import { DashboardClient } from "@/components/home/DashboardClient";

export default function HomePage() {
  return <DashboardClient manifest={MANIFEST} />;
}
