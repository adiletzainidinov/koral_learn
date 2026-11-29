"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, Plus, Search } from "lucide-react";
import { useAppStore, useFamilies, useStudents } from "@/store/app-store";
import { useTranslation } from "@/shared/i18n/use-translation";
import { Input } from "@/shared/ui/input";
import { Select } from "@/shared/ui/select";
import { CoursePaymentModal } from "./payment-modal";
import {
  BillingNumbers,
  CourseBadge,
  familyTotals,
  useBillingHydrated,
} from "./shared";
import { getCourseAccount } from "@/entities/course-billing/model/helpers";
import { formatAmount } from "@/entities/support/model/helpers";
import { Button } from "@/shared/ui/button";

export function CourseBillingDashboard() {
  const { t } = useTranslation();
  const hydrated = useBillingHydrated();
  const families = useFamilies();
  const students = useStudents();
  const contracts = useAppStore((s) => s.courseContracts);
  const payments = useAppStore((s) => s.coursePayments);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [archived, setArchived] = useState(false);
  const [paymentFamily, setPaymentFamily] = useState<string | null>(null);
  if (!hydrated)
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />;
  const activeFamilies = families.filter((f) => archived || !f.isArchived);
  const familyIds = new Set(activeFamilies.map((f) => f.id));
  const totals = familyTotals(
    contracts.filter((c) => familyIds.has(c.familyId)),
    payments,
  );
  const rows = activeFamilies
    .map((family) => {
      const courses = contracts.filter((c) => c.familyId === family.id);
      const account = familyTotals(courses, payments);
      const statuses = courses.map((c) => getCourseAccount(c, payments).status);
      const familyStudents = students.filter((s) =>
        family.studentIds.includes(s.id),
      );
      return { family, courses, account, statuses, familyStudents };
    })
    .filter(({ family, courses, account, statuses, familyStudents }) => {
      const query = search.trim().toLocaleLowerCase();
      if (
        query &&
        ![family.name, ...familyStudents.map((s) => s.fullName)].some((name) =>
          name.toLocaleLowerCase().includes(query),
        )
      )
        return false;
      if (filter === "no_course") return courses.length === 0;
      if (filter === "reserved") return statuses.includes("reserved");
      if (filter === "paid")
        return courses.length > 0 && account.remaining === 0;
      if (filter === "due") return account.dueNow > 0;
      return true;
    });
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t("Оплата обучения")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t("Курс на 9 месяцев · бронь, оплаты и остатки")}
          </p>
        </div>
        <Link
          href="/support/families/new"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <Plus className="size-4" />
          {t("Добавить семью")}
        </Link>
      </div>
      <div className="rounded-2xl bg-emerald-900 p-5 text-white sm:p-6">
        <div className="flex items-center gap-2 text-sm font-medium text-emerald-200">
          <BookOpen className="size-5" />
          {t("Единый учёт за весь курс")}
        </div>
        <p className="mt-2 text-lg font-semibold">
          {t("Сразу за 9 месяцев, каждые 3 месяца или помесячно")}
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-emerald-100">
          {t(
            "Цена задаётся при оформлении. Бронь засчитывается в стоимость, а каждую доплату видно в истории.",
          )}
        </p>
      </div>
      <BillingNumbers {...totals} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Input
            label={t("Поиск семьи или ученика")}
            placeholder={t("Имя семьи или ученика")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-60">
          <Select
            label={t("Статус оплаты")}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            options={[
              { value: "all", label: t("Все семьи") },
              { value: "reserved", label: t("С бронью") },
              { value: "due", label: t("Есть платёж к сроку") },
              { value: "paid", label: t("Курс оплачен") },
              { value: "no_course", label: t("Без оформленного курса") },
            ]}
          />
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm text-slate-600">
        <input
          className="size-4 accent-emerald-700"
          type="checkbox"
          checked={archived}
          onChange={(e) => setArchived(e.target.checked)}
        />
        {t("Показать архивные семьи")}
      </label>
      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map(({ family, courses, account, statuses, familyStudents }) => (
          <article
            key={family.id}
            className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <Link
                  href={`/support/families/${family.id}`}
                  className="break-words text-lg font-bold text-slate-900 hover:text-emerald-700"
                >
                  {family.name}
                </Link>
                <p className="mt-1 text-sm text-slate-500">
                  {t("Учеников")}: {familyStudents.length} · {t("Курсов")}:{" "}
                  {courses.length}
                  {family.isArchived ? ` · ${t("В архиве")}` : ""}
                </p>
              </div>
              {courses.length > 0 && (
                <CourseBadge
                  status={
                    account.remaining === 0
                      ? "paid"
                      : statuses.includes("reserved")
                        ? "reserved"
                        : account.paid > 0
                          ? "partial"
                          : "unpaid"
                  }
                />
              )}
            </div>
            {courses.length > 0 ? (
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-slate-500">{t("Оплачено по курсу")}</dt>
                  <dd className="mt-1 font-bold text-emerald-800">
                    {formatAmount(account.paid)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">{t("Осталось за курс")}</dt>
                  <dd className="mt-1 font-bold">
                    {formatAmount(account.remaining)}
                  </dd>
                </div>
                <div className="col-span-2 rounded-xl bg-slate-50 p-3">
                  <dt className="text-slate-500">{t("К оплате сейчас")}</dt>
                  <dd className="mt-1 font-semibold">
                    {formatAmount(account.dueNow)}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="my-5 text-sm text-slate-500">
                {t("Курс ещё не оформлен")}
              </p>
            )}
            <div className="mt-auto flex flex-wrap gap-2 pt-5">
              <Link
                href={`/support/families/${family.id}`}
                className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700"
              >
                {courses.length ? t("Курс и график") : t("Оформить курс")}
              </Link>
              {courses.length > 0 && account.remaining > 0 && (
                <Button size="sm" onClick={() => setPaymentFamily(family.id)}>
                  {t("Внести оплату")}
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
      {rows.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <Search className="mx-auto size-6 text-slate-400" />
          <p className="mt-3 text-sm text-slate-500">{t("Семьи не найдены")}</p>
        </div>
      )}
      {paymentFamily && (
        <CoursePaymentModal
          familyId={paymentFamily}
          onClose={() => setPaymentFamily(null)}
        />
      )}
    </div>
  );
}
