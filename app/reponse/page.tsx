import type { Metadata } from "next";
import Link from "next/link";
import { LogoCouleur } from "@/components/Logo";
import { createAdminClient } from "@/lib/supabase/admin";
import { aujourdhuiParis, estReponse, offresEnAttente, verifierReponse } from "@/lib/reponse-client";
import { Formulaire } from "./formulaire";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Où en êtes-vous ?", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ReponsePage({ searchParams }: { searchParams: Promise<{ d?: string; k?: string; r?: string; apercu?: string }> }) {
  const { d: id, k, r, apercu } = await searchParams;
  const valide = verifierReponse(id, k);
  const admin = valide ? createAdminClient() : null;
  const { data: demande } = admin
    ? await admin.from("demandes").select("id, numero, statut, depart_adresse, arrivee_adresse, date_aller").eq("id", id!).maybeSingle()
    : { data: null };
  const prix = admin && demande ? await offresEnAttente(admin, demande.id) : [];
  const ouverte = demande?.statut === "ouverte" && String(demande.date_aller) >= aujourdhuiParis();

  return (
    <main className="min-h-screen bg-[#F1F1F4] text-[#12151B]">
      <header className="bg-white px-5 py-4 border-b border-[#E7E8EE]">
        <div className="max-w-xl mx-auto"><Link href="/"><LogoCouleur className="h-7" /></Link></div>
      </header>
      <div className="max-w-xl mx-auto px-4 pt-7 pb-28">
        {demande && ouverte ? (
          <Formulaire
            demande={{ id: demande.id, numero: demande.numero, depart: demande.depart_adresse, arrivee: demande.arrivee_adresse, date: String(demande.date_aller) }}
            cle={k!} depart={estReponse(r) ? r : null} apercu={apercu === "1"} aujourdhui={aujourdhuiParis()}
            offres={{ n: prix.length, min: prix[0] ?? null, max: prix[prix.length - 1] ?? null }} />
        ) : (
          <div className="bg-white rounded-2xl p-6">
            <h1 className="text-2xl font-bold mb-3">{demande ? "Cette demande est close." : "Ce lien n'est plus valable."}</h1>
            <p className="text-[16px] leading-relaxed text-[#4A5060] mb-5">
              {demande ? "Vous n'avez rien à faire. Si vous préparez un autre trajet, vous pouvez faire une nouvelle demande." : "Retrouvez vos offres en vous connectant à votre compte."}
            </p>
            <Link href={demande ? "/demande" : "/mes-demandes"} className="block text-center rounded-xl bg-[#E8A63D] px-5 py-4 text-[16px] font-bold">
              {demande ? "Nouvelle demande" : "Voir mes demandes"}
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
