"use client";

import { useSyncExternalStore } from "react";
import { useTranslation } from "@/shared/i18n/use-translation";
import { formatLocalizedDate } from "@/shared/i18n/date-format";
import type { Locale } from "@/shared/i18n/locale-store";
import { cn } from "@/shared/lib/cn";
import { formatAmount } from "@/entities/support/model/helpers";
import {
  COURSE_STATUS_LABELS,
  getCourseAccount,
} from "@/entities/course-billing/model/helpers";
import type {
  CourseContract,
  CoursePayment,
  CourseAccount,
} from "@/entities/course-billing/model/types";

const subscribe = () => () => {};
export function useBillingHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
export function courseDate(date: string, locale: Locale) {
  return formatLocalizedDate(
    new Date(`${date}T12:00:00Z`),
    { day: "numeric", month: "short", year: "numeric" },
    locale,
  );
}
export function familyTotals(
  contracts: CourseContract[],
  payments: CoursePayment[],
) {
  const accounts = contracts.map((c) => getCourseAccount(c, payments));
  const sum = (key: "total" | "paid" | "remaining" | "dueNow") =>
    Math.round(accounts.reduce((n, a) => n + a[key], 0) * 100) / 100;
  return {
    total: sum("total"),
    paid: sum("paid"),
    remaining: sum("remaining"),
    dueNow: sum("dueNow"),
    reserved: accounts.filter((a) => a.status === "reserved").length,
    overdue: accounts.some((a) => a.overdue > 0),
  };
}
export function CourseBadge({ status }: { status: CourseAccount["status"] }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-3 py-1 text-sm font-medium",
        status === "paid"
          ? "bg-emerald-50 text-emerald-800"
          : status === "reserved"
            ? "bg-blue-50 text-blue-800"
            : "bg-amber-50 text-amber-800",
      )}
    >
      {t(COURSE_STATUS_LABELS[status])}
    </span>
  );
}
export function BillingNumbers({
  total,
  paid,
  remaining,
  dueNow,
}: {
  total: number;
  paid: number;
  remaining: number;
  dueNow?: number;
}) {
  const { t } = useTranslation();
  const items = [
    { label: t("Стоимость курса"), value: total },
    { label: t("Оплачено по курсу"), value: paid },
    { label: t("Осталось за курс"), value: remaining },
    ...(dueNow === undefined
      ? []
      : [{ label: t("К оплате сейчас"), value: dueNow }]),
  ];
  return (
    <dl
      className={cn(
        "grid gap-3",
        dueNow === undefined
          ? "grid-cols-1 min-[360px]:grid-cols-3"
          : "grid-cols-2 lg:grid-cols-4",
      )}
    >
      {items.map(({ label, value }, index) => (
        <div
          key={label}
          className={cn(
            "min-w-0 rounded-2xl border p-4",
            index === 1
              ? "border-emerald-100 bg-emerald-50/70"
              : "border-slate-200 bg-white",
          )}
        >
          <dt className="text-sm text-slate-500">{label}</dt>
          <dd
            className={cn(
              "mt-2 break-words text-lg font-bold tabular-nums",
              index === 1 ? "text-emerald-800" : "text-slate-900",
            )}
          >
            {formatAmount(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export const fieldClass =
  "min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500";
