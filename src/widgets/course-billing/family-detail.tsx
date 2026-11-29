"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Pencil,
  Plus,
  Wallet,
} from "lucide-react";
import { useAppStore, useFamilyById, useStudents } from "@/store/app-store";
import { useTranslation } from "@/shared/i18n/use-translation";
import { Button } from "@/shared/ui/button";
import { Modal } from "@/shared/ui/modal";
import { cn } from "@/shared/lib/cn";
import {
  formatAmount,
  PAYMENT_METHOD_LABELS,
} from "@/entities/support/model/helpers";
import { getStudentGroupLabel } from "@/entities/student/model/groups";
import {
  getCourseAccount,
  contractEnd,
  PLAN_LABELS,
  PAYMENT_KIND_LABELS,
} from "@/entities/course-billing/model/helpers";
import type {
  CourseContract,
  CoursePayment,
} from "@/entities/course-billing/model/types";
import { ContactsTab, EditFamilyModal } from "@/widgets/family-detail";
import { CourseContractModal } from "./contract-modal";
import { CoursePaymentModal, type LegacyCredit } from "./payment-modal";
import {
  BillingNumbers,
  CourseBadge,
  courseDate,
  familyTotals,
  useBillingHydrated,
} from "./shared";

function ContractCard({
  contract,
  payments,
  onPay,
  onEdit,
}: {
  contract: CourseContract;
  payments: CoursePayment[];
  onPay: () => void;
  onEdit: () => void;
}) {
  const { t, locale } = useTranslation();
  const students = useStudents();
  const account = getCourseAccount(contract, payments);
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="break-words text-lg font-bold text-slate-900">
              {contract.title || t("Курс на 9 месяцев")}
            </h2>
            <CourseBadge status={account.status} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {contract.studentId
              ? (students.find((s) => s.id === contract.studentId)?.fullName ??
                t("Ученик"))
              : t("Вся семья")}
          </p>
        </div>
        <Button variant="ghost" onClick={onEdit}>
          <Pencil className="size-4" />
          {t("Условия курса")}
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <span className="rounded-lg bg-slate-100 px-3 py-2">
          {t(PLAN_LABELS[contract.paymentPlan])}
        </span>
        <span className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-slate-600">
          <CalendarDays className="size-4 shrink-0" />
          {courseDate(contract.startDate, locale)} —{" "}
          {courseDate(contractEnd(contract), locale)}
        </span>
      </div>
      <div className="mt-4">
        <BillingNumbers
          total={account.total}
          paid={account.paid}
          remaining={account.remaining}
        />
      </div>
      {account.reservationPaid > 0 && (
        <p className="mt-3 text-sm text-blue-800">
          {t("В том числе бронь")}:{" "}
          <strong>{formatAmount(account.reservationPaid)}</strong> ·{" "}
          {t("Уже входит в оплаченную сумму")}
        </p>
      )}
      {contract.note && (
        <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-600">
          {contract.note}
        </p>
      )}
      <details className="mt-4 rounded-xl border border-slate-200">
        <summary className="min-h-12 cursor-pointer p-3 text-sm font-semibold text-slate-700">
          {t("График оплаты")}
        </summary>
        <div className="divide-y divide-slate-100 px-3">
          {account.installments.map((period) => (
            <div
              key={period.number}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="text-sm font-medium text-slate-800">
                  {t("Платёж")} {period.number} / {account.installments.length}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {t("Срок")}: {courseDate(period.dueDate, locale)}
                </p>
                <p className="text-sm text-slate-500">
                  {courseDate(period.dueDate, locale)} —{" "}
                  {courseDate(period.endDate, locale)}
                </p>
              </div>
              <div className="text-sm">
                <p className="font-semibold text-slate-800">
                  {formatAmount(period.amount)}
                </p>
                <p
                  className={
                    period.remaining === 0
                      ? "text-emerald-700"
                      : "text-amber-800"
                  }
                >
                  {period.remaining === 0
                    ? t("Оплачено")
                    : `${t("Осталось")}: ${formatAmount(period.remaining)}`}
                </p>
              </div>
            </div>
          ))}
        </div>
      </details>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {t("К оплате сейчас")}:{" "}
          <strong className="text-slate-800">
            {formatAmount(account.dueNow)}
          </strong>
        </p>
        {account.remaining > 0 && (
          <Button onClick={onPay}>
            <Wallet className="size-4" />
            {account.paid > 0 ? t("Доплатить") : t("Внести оплату")}
          </Button>
        )}
      </div>
    </article>
  );
}

export function CourseFamilyDetail({ familyId }: { familyId: string }) {
  const { t, locale } = useTranslation();
  const hydrated = useBillingHydrated();
  const family = useFamilyById(familyId);
  const students = useStudents();
  const allContracts = useAppStore((s) => s.courseContracts);
  const allPayments = useAppStore((s) => s.coursePayments);
  const oldPayments = useAppStore((s) => s.supportPayments);
  const oldFamilyPayments = useAppStore((s) => s.familyPayments);
  const voidPayment = useAppStore((s) => s.voidCoursePayment);
  const restorePayment = useAppStore((s) => s.restoreCoursePayment);
  const archiveFamily = useAppStore((s) => s.archiveFamily);
  const restoreFamily = useAppStore((s) => s.restoreFamily);
  const [tab, setTab] = useState("course");
  const [contractForm, setContractForm] = useState<
    CourseContract | "new" | null
  >(null);
  const [paymentFor, setPaymentFor] = useState<string | "family" | null>(null);
  const [editPayment, setEditPayment] = useState<CoursePayment | null>(null);
  const [voiding, setVoiding] = useState<CoursePayment | null>(null);
  const [legacyCredit, setLegacyCredit] = useState<LegacyCredit | null>(null);
  const [editFamily, setEditFamily] = useState(false);
  const [archiveConfirm, setArchiveConfirm] = useState(false);
  const [error, setError] = useState("");

  if (!hydrated)
    return <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />;
  if (!family)
    return (
      <div className="space-y-4 py-12 text-center">
        <h1 className="text-xl font-bold">{t("Семья не найдена")}</h1>
        <Link href="/support" className="text-emerald-700">
          {t("Все семьи")}
        </Link>
      </div>
    );
  const contracts = allContracts.filter((c) => c.familyId === familyId);
  const ids = new Set(contracts.map((c) => c.id));
  const payments = allPayments
    .filter((p) => ids.has(p.contractId))
    .sort(
      (a, b) =>
        b.paidOn.localeCompare(a.paidOn) ||
        b.createdAt.localeCompare(a.createdAt),
    );
  const totals = familyTotals(contracts, payments);
  const familyStudents = students.filter((s) =>
    family.studentIds.includes(s.id),
  );
  const legacyRows = [
    ...oldPayments
      .filter((p) => p.familyId === familyId && p.amount > 0)
      .map((p) => ({
        id: `support:${p.id}`,
        receivedAmount: p.amount,
        amount:
          p.amount - (p.overpaymentType === "gift" ? p.overpaidAmount : 0),
        date: p.paidAt.slice(0, 10),
        method: p.method ?? ("cash" as const),
        note: p.note,
        month: p.month,
        virtual: p.kind === "advance_usage",
      })),
    ...oldFamilyPayments
      .filter((p) => p.familyId === familyId && p.paidAmount > 0)
      .map((p) => ({
        id: `family:${p.id}`,
        receivedAmount: p.paidAmount,
        amount: p.paidAmount,
        date: (p.paidAt || p.createdAt).slice(0, 10),
        method: p.paymentMethod ?? ("cash" as const),
        note: p.comment,
        month: p.month,
        virtual: false,
      })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const tabs = [
    { id: "course", label: t("Курс и график") },
    { id: "payments", label: t("Оплаты") },
    { id: "students", label: t("Ученики") },
    { id: "contacts", label: t("Контакты") },
    ...(legacyRows.length
      ? [{ id: "legacy", label: t("Прежние оплаты") }]
      : []),
  ];
  const startPayment = () =>
    contracts.length ? setPaymentFor("family") : setContractForm("new");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Link
            href="/support"
            aria-label={t("Все семьи")}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div className="min-w-0">
            <p className="text-sm text-slate-500">
              {t("Оплата обучения")} · {t("9 месяцев")}
            </p>
            <h1 className="mt-1 break-words text-2xl font-bold text-slate-900">
              {family.name}
            </h1>
            {family.isArchived && (
              <p className="mt-1 text-sm text-amber-800">
                {t("Семья в архиве")}
              </p>
            )}
          </div>
        </div>
        <Button
          disabled={contracts.length > 0 && totals.remaining === 0}
          onClick={startPayment}
        >
          <Wallet className="size-4" />
          {contracts.length
            ? totals.remaining === 0
              ? t("Курс оплачен")
              : t("Внести оплату")
            : t("Оформить курс")}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditFamily(true)}>
          {t("Редактировать семью")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            family.isArchived
              ? restoreFamily(familyId)
              : setArchiveConfirm(true)
          }
        >
          {family.isArchived ? t("Восстановить семью") : t("В архив")}
        </Button>
      </div>
      <BillingNumbers {...totals} />
      <p className="text-sm leading-relaxed text-slate-500">
        {t(
          "Остаток за курс включает будущие платежи. «К оплате сейчас» — только неоплаченные периоды, срок которых уже наступил.",
        )}
      </p>
      <div
        role="tablist"
        aria-label={t("Разделы семьи")}
        className="flex max-w-full flex-wrap gap-2"
      >
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            role="tab"
            id={`course-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="course-family-panel"
            onClick={() => setTab(id)}
            className={cn(
              "min-h-11 rounded-xl px-4 py-2 text-sm font-medium",
              tab === id
                ? "bg-emerald-700 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        id="course-family-panel"
        role="tabpanel"
        aria-labelledby={`course-tab-${tab}`}
        className="space-y-4"
      >
        {tab === "course" && (
          <>
            {contracts.map((c) => (
              <ContractCard
                key={c.id}
                contract={c}
                payments={payments}
                onPay={() => setPaymentFor(c.id)}
                onEdit={() => setContractForm(c)}
              />
            ))}
            {contracts.length === 0 && (
              <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/40 p-6 text-center">
                <BookOpen className="mx-auto size-8 text-emerald-700" />
                <h2 className="mt-3 text-lg font-bold">
                  {t("Курс ещё не оформлен")}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                  {t(
                    "Укажите дату начала, вариант оплаты и согласованную цену. После этого можно принять бронь или любую часть оплаты.",
                  )}
                </p>
              </div>
            )}
            <Button variant="outline" onClick={() => setContractForm("new")}>
              <Plus className="size-4" />
              {contracts.length ? t("Добавить курс") : t("Оформить курс")}
            </Button>
          </>
        )}
        {tab === "payments" && (
          <>
            {payments.length === 0 && (
              <p className="rounded-2xl bg-white p-6 text-slate-500">
                {t("Оплат по курсу пока нет")}
              </p>
            )}
            {payments.map((p) => (
              <article
                key={p.id}
                className={cn(
                  "rounded-2xl border bg-white p-4 sm:p-5",
                  p.voidedAt
                    ? "border-slate-200 opacity-70"
                    : "border-emerald-100",
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-bold tabular-nums">
                      {formatAmount(p.amount)}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {t(PAYMENT_KIND_LABELS[p.kind])} ·{" "}
                      {courseDate(p.paidOn, locale)}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {contracts.find((c) => c.id === p.contractId)?.title ||
                        t("Курс на 9 месяцев")}{" "}
                      · {t(PAYMENT_METHOD_LABELS[p.method])}
                    </p>
                    {p.payerName && (
                      <p className="mt-1 break-words text-sm text-slate-600">
                        {t("Кто оплатил")}: {p.payerName}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {p.voidedAt ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          try {
                            restorePayment(p.id);
                            setError("");
                          } catch (e) {
                            setError(
                              e instanceof Error
                                ? e.message
                                : "Не удалось сохранить",
                            );
                          }
                        }}
                      >
                        {t("Восстановить оплату")}
                      </Button>
                    ) : (
                      <>
                        {p.kind !== "legacy_credit" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditPayment(p)}
                          >
                            {t("Исправить")}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setVoiding(p)}
                        >
                          {t("Отменить оплату")}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                {p.voidedAt && (
                  <p className="mt-2 text-sm font-medium text-rose-700">
                    {t("Отменена · не учитывается в расчётах")}
                  </p>
                )}
                {p.note && (
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-600">
                    {p.note}
                  </p>
                )}
              </article>
            ))}
            <Button
              disabled={contracts.length > 0 && totals.remaining === 0}
              onClick={startPayment}
            >
              {t("Внести оплату")}
            </Button>
          </>
        )}
        {tab === "students" && (
          <>
            {familyStudents.length === 0 ? (
              <p className="rounded-2xl bg-white p-6 text-slate-500">
                {t("В этой семье пока нет учеников")}
              </p>
            ) : (
              familyStudents.map((s) => (
                <Link
                  key={s.id}
                  href={`/students/${s.id}`}
                  className="block rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-400"
                >
                  <p className="font-semibold text-slate-900">{s.fullName}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {t("Группа")} {getStudentGroupLabel(s.group)}
                  </p>
                </Link>
              ))
            )}
            <Link
              href="/students/new"
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium"
            >
              {t("Добавить ученика")}
            </Link>
          </>
        )}
        {tab === "contacts" && <ContactsTab familyId={familyId} />}
        {tab === "legacy" && (
          <>
            <p className="rounded-xl bg-blue-50 p-4 text-sm leading-relaxed text-blue-900">
              {t(
                "Прежние оплаты сохранены. Они попадут в расчёт курса только после явного зачёта. Применение аванса не является новым поступлением.",
              )}
            </p>
            {legacyRows.map((row) => {
              const credited = allPayments.some(
                (p) => p.sourceLegacyId === row.id && !p.voidedAt,
              );
              return (
                <article
                  key={row.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        {formatAmount(row.receivedAmount)}
                      </p>
                      {row.receivedAmount !== row.amount && (
                        <p className="text-sm text-slate-500">
                          {t("Доступно для зачёта")}: {formatAmount(row.amount)}
                        </p>
                      )}
                      <p className="mt-1 text-sm text-slate-500">
                        {courseDate(row.date, locale)} · {row.month} ·{" "}
                        {t(PAYMENT_METHOD_LABELS[row.method])}
                      </p>
                    </div>
                    {row.virtual ? (
                      <span className="text-sm text-slate-500">
                        {t("Применение аванса")}
                      </span>
                    ) : credited ? (
                      <span className="text-sm font-medium text-emerald-700">
                        {t("Зачтено в курс")}
                      </span>
                    ) : (
                      row.amount > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!contracts.length}
                          onClick={() =>
                            setLegacyCredit({
                              sourceLegacyId: row.id,
                              amount: row.amount,
                              paidOn: row.date,
                              method: row.method,
                              note: row.note,
                            })
                          }
                        >
                          {t("Зачесть в курс")}
                        </Button>
                      )
                    )}
                  </div>
                  {row.note && (
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">
                      {row.note}
                    </p>
                  )}
                </article>
              );
            })}
          </>
        )}
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800"
        >
          {t(error)}
        </p>
      )}
      {family.notes && (
        <p className="whitespace-pre-wrap break-words text-sm text-slate-500">
          {family.notes}
        </p>
      )}
      {contractForm && (
        <CourseContractModal
          familyId={familyId}
          contract={contractForm === "new" ? undefined : contractForm}
          onClose={() => setContractForm(null)}
        />
      )}
      {(paymentFor || editPayment || legacyCredit) && (
        <CoursePaymentModal
          familyId={familyId}
          initialContractId={
            paymentFor && paymentFor !== "family" ? paymentFor : undefined
          }
          receipt={editPayment ?? undefined}
          legacy={legacyCredit ?? undefined}
          onClose={() => {
            setPaymentFor(null);
            setEditPayment(null);
            setLegacyCredit(null);
          }}
        />
      )}
      {editFamily && (
        <EditFamilyModal
          familyId={familyId}
          onClose={() => setEditFamily(false)}
        />
      )}
      <Modal
        isOpen={!!voiding}
        onClose={() => setVoiding(null)}
        title={t("Отменить оплату?")}
        footer={
          <>
            <Button variant="outline" onClick={() => setVoiding(null)}>
              {t("Назад")}
            </Button>
            <Button
              onClick={() => {
                if (voiding) voidPayment(voiding.id);
                setVoiding(null);
              }}
            >
              {t("Подтвердить отмену")}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600">
          {t(
            "Оплата останется в истории, но перестанет уменьшать остаток. Её можно будет восстановить.",
          )}
        </p>
        {voiding && (
          <p className="mt-4 font-bold">{formatAmount(voiding.amount)}</p>
        )}
      </Modal>
      <Modal
        isOpen={archiveConfirm}
        onClose={() => setArchiveConfirm(false)}
        title={t("Архивировать семью?")}
        footer={
          <>
            <Button variant="outline" onClick={() => setArchiveConfirm(false)}>
              {t("Отмена")}
            </Button>
            <Button
              onClick={() => {
                archiveFamily(familyId);
                setArchiveConfirm(false);
              }}
            >
              {t("В архив")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {t("Курсы и оплаты сохранятся. Семью можно восстановить из архива.")}
        </p>
      </Modal>
    </div>
  );
}
