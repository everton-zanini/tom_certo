import { MetronomeFollower } from "@/components/metronome/MetronomeFollower";

export const metadata = { title: "Metrônomo · Tom Certo" };

export default async function MetronomoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MetronomeFollower id={id} />;
}
