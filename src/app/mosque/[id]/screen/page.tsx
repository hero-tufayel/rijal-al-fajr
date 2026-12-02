import { MosqueGateScreenClient } from "@/components/MosqueGateScreenClient";
import { STATIC_MOSQUE_IDS } from "@/lib/seedData";

export function generateStaticParams() {
  return STATIC_MOSQUE_IDS.map((id) => ({ id }));
}

export default async function MosqueGateScreenPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MosqueGateScreenClient mosqueId={id} />;
}
