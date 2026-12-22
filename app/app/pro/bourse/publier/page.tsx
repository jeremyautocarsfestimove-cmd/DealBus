import { redirect } from "next/navigation";
import { contexteTransporteur } from "@/lib/pro";
import { FEATURES } from "@/lib/features";
import { abonnementBourse } from "@/lib/abonnement";
import { FormPublier } from "../actions";

export const metadata = { title: "Confier une mission", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AppProPublier() {
  const ctx = await contexteTransporteur();
  if (!ctx?.transporteur || ctx.transporteur.statut !== "valide" || !FEATURES.bourse) redirect("/app/pro");
  if (!(await abonnementBourse(ctx.user.id)).actif) redirect("/app/pro/bourse");
  return <FormPublier />;
}
