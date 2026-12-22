import { redirect } from "next/navigation";
import { contexteTransporteur } from "@/lib/pro";
import { FEATURES } from "@/lib/features";
import { abonnementBourse } from "@/lib/abonnement";
import { Presentation } from "../presentation";

export const metadata = { title: "Abonnement", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AppProAbonnement() {
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide" || !FEATURES.bourse) redirect("/app/pro");
  const abo = await abonnementBourse(ctx.user.id);
  return <Presentation actif={abo.actif} />;
}
