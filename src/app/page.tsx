import { Shelf } from "@/components/shelf";
import { listSubjects } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function Home() {
  return <main className="page"><Shelf subjects={listSubjects()} /></main>;
}
