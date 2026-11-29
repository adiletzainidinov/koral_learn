"use client";

import { useState, type FormEvent } from "react";
import {
  useAppStore,
  useFamilyById,
  useFamilyContacts,
  useStudents,
} from "@/store/app-store";
import { useTranslation } from "@/shared/i18n/use-translation";
import { Modal } from "@/shared/ui/modal";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Select } from "@/shared/ui/select";
import {
  formatAmount,
  PAYMENT_METHOD_LABELS,
} from "@/entities/support/model/helpers";
import type { PaymentMethod } from "@/entities/support/model/types";
import {
  getCourseAccount,
  todayDate,
} from "@/entities/course-billing/model/helpers";
import type {
  CoursePayment,
  CoursePaymentKind,
} from "@/entities/course-billing/model/types";
import { fieldClass } from "./shared";

export interface LegacyCredit {
  sourceLegacyId: string;
  amount: number;
  paidOn: string;
  method: PaymentMethod;
  note?: string;
}
export function CoursePaymentModal({
  familyId,
  initialContractId,
  receipt,
  legacy,
  onClose,
}: {
  familyId: string;
  initialContractId?: string;
  receipt?: CoursePayment;
  legacy?: LegacyCredit;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const family = useFamilyById(familyId);
  const students = useStudents();
  const contacts = useFamilyContacts(familyId);
  const contracts = useAppStore((s) => s.courseContracts);
  const payments = useAppStore((s) => s.coursePayments);
  const create = useAppStore((s) => s.createCoursePayment);
  const update = useAppStore((s) => s.updateCoursePayment);
  const choices = contracts.filter((c) => c.familyId === familyId);
  const [contractId, setContractId] = useState(
    receipt?.contractId ??
      initialContractId ??
      choices.find((c) => getCourseAccount(c, payments).remaining > 0)?.id ??
      choices[0]?.id ??
      "",
  );
  const [kind, setKind] = useState<CoursePaymentKind>(
    legacy ? "legacy_credit" : (receipt?.kind ?? "payment"),
  );
  const [amount, setAmount] = useState(
    receipt ? String(receipt.amount) : legacy ? String(legacy.amount) : "",
  );
  const [paidOn, setPaidOn] = useState(
    receipt?.paidOn ?? legacy?.paidOn ?? todayDate(),
  );
  const [method, setMethod] = useState<PaymentMethod>(
    receipt?.method ?? legacy?.method ?? "cash",
  );
  const [payer, setPayer] = useState(receipt?.payerName ?? "");
  const [note, setNote] = useState(receipt?.note ?? legacy?.note ?? "");
  const [error, setError] = useState("");
  const contract = choices.find((c) => c.id === contractId);
  const account = contract
    ? getCourseAccount(
        contract,
        payments.filter((p) => p.id !== receipt?.id),
      )
    : undefined;

  function save(event: FormEvent) {
    event.preventDefault();
    try {
      const patch = {
        amount: Number(amount),
        paidOn,
        method,
        payerName: payer.trim() || undefined,
        note: note.trim() || undefined,
      };
      if (receipt) update(receipt.id, patch);
      else
        create({
          ...patch,
          contractId,
          kind,
          sourceLegacyId: legacy?.sourceLegacyId,
        });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить");
    }
  }
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={
        legacy
          ? t("Зачесть прежнюю оплату")
          : receipt
            ? t("Исправить оплату")
            : t("Внести оплату")
      }
      description={family?.name}
      closeOnBackdrop={false}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("Отмена")}
          </Button>
          <Button type="submit" form="course-payment-form" disabled={!contract}>
            {legacy ? t("Зачесть в курс") : t("Сохранить оплату")}
          </Button>
        </>
      }
    >
      <form id="course-payment-form" onSubmit={save} className="space-y-5">
        {choices.length === 0 ? (
          <p role="alert">{t("Сначала оформите курс")}</p>
        ) : (
          <Select
            className={fieldClass}
            label={t("Курс")}
            value={contractId}
            disabled={!!receipt}
            onChange={(e) => {
              setContractId(e.target.value);
              setError("");
            }}
            options={choices.map((c) => ({
              value: c.id,
              label: `${c.title || t("Курс на 9 месяцев")} · ${c.studentId ? (students.find((s) => s.id === c.studentId)?.fullName ?? t("Ученик")) : t("Вся семья")} · ${formatAmount(getCourseAccount(c, payments).remaining)}`,
            }))}
          />
        )}
        {!legacy && !receipt && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">
              {t("Назначение оплаты")}
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {(["payment", "reservation"] as const).map((value) => (
                <label
                  key={value}
                  className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm ${kind === value ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-slate-200"}`}
                >
                  <input
                    type="radio"
                    name="payment-kind"
                    value={value}
                    checked={kind === value}
                    onChange={() => setKind(value)}
                    className="accent-emerald-700"
                  />
                  {value === "reservation" ? t("Бронь") : t("Оплата / доплата")}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <p className="rounded-xl bg-blue-50 p-3 text-sm leading-relaxed text-blue-900">
          {legacy
            ? t(
                "Это зачёт уже полученных денег. Исходная запись сохранится, а повторный зачёт будет запрещён.",
              )
            : t(
                "Бронь входит в стоимость курса. Можно внести часть суммы и доплатить позже; оплата зачтётся в ближайший неоплаченный период.",
              )}
        </p>
        <Input
          className={fieldClass}
          label={t("Дата оплаты")}
          type="date"
          value={paidOn}
          max={todayDate()}
          required
          disabled={!!legacy}
          onChange={(e) => setPaidOn(e.target.value)}
        />
        <Input
          className={fieldClass}
          label={t("Сумма, сом")}
          type="number"
          inputMode="decimal"
          min="0.01"
          max={account?.remaining}
          step="0.01"
          value={amount}
          required
          disabled={!!legacy}
          onChange={(e) => setAmount(e.target.value)}
        />
        <div className="rounded-xl bg-slate-50 p-4 text-sm">
          <p className="flex flex-wrap justify-between gap-2">
            <span>{t("Остаток до оплаты")}</span>
            <strong>{formatAmount(account?.remaining ?? 0)}</strong>
          </p>
          <p className="mt-2 flex flex-wrap justify-between gap-2">
            <span>{t("После этой оплаты")}</span>
            <strong className="text-emerald-800">
              {formatAmount(
                Math.max(
                  0,
                  Math.round(
                    ((account?.remaining ?? 0) - (Number(amount) || 0)) * 100,
                  ) / 100,
                ),
              )}
            </strong>
          </p>
        </div>
        {!legacy && (
          <Select
            className={fieldClass}
            label={t("Способ оплаты")}
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            options={Object.entries(PAYMENT_METHOD_LABELS).map(
              ([value, label]) => ({ value, label: t(label) }),
            )}
          />
        )}
        <Input
          className={fieldClass}
          label={t("Кто оплатил")}
          value={payer}
          list="course-payers"
          placeholder={t("Имя плательщика, необязательно")}
          onChange={(e) => setPayer(e.target.value)}
        />
        <datalist id="course-payers">
          {contacts.map((c) => (
            <option key={c.id} value={c.fullName} />
          ))}
        </datalist>
        <label className="block text-sm font-medium text-slate-700">
          {t("Заметка")}
          <textarea
            className={`${fieldClass} mt-2`}
            value={note}
            rows={2}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
          >
            {t(error)}
          </p>
        )}
      </form>
    </Modal>
  );
}
