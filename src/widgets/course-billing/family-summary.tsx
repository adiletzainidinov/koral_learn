"use client";

import Link from "next/link";
import { useAppStore } from "@/store/app-store";
import { useTranslation } from "@/shared/i18n/use-translation";
import { BillingNumbers, familyTotals, useBillingHydrated } from "./shared";

export function FamilyCourseSummary({ familyId }: { familyId: string }) {
  const { t } = useTranslation();
  const hydrated = useBillingHydrated();
  const contracts = useAppStore((s) => s.courseContracts);
  const payments = useAppStore((s) => s.coursePayments);
  const familyContracts = contracts.filter((c) => c.familyId === familyId);
  if (!hydrated) return null;
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="font-semibold text-slate-900">{t("Курс на 9 месяцев")}</h3>
      {familyContracts.length ? (
        <BillingNumbers {...familyTotals(familyContracts, payments)} />
      ) : (
        <p className="text-sm text-slate-500">{t("Курс ещё не оформлен")}</p>
      )}
      <Link
        href={`/support/families/${familyId}`}
        className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white"
      >
        {t("Открыть учёт обучения")}
      </Link>
    </section>
  );
}
