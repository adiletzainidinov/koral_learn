"use client";

import { useState, type FormEvent } from "react";
import { useAppStore, useFamilyById, useStudents } from "@/store/app-store";
import { useTranslation } from "@/shared/i18n/use-translation";
import { Modal } from "@/shared/ui/modal";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Select } from "@/shared/ui/select";
import { formatAmount } from "@/entities/support/model/helpers";
import {
  contractTotal,
  PLAN_LABELS,
  todayDate,
} from "@/entities/course-billing/model/helpers";
import type {
  CourseContract,
  CoursePaymentPlan,
} from "@/entities/course-billing/model/types";
import { fieldClass } from "./shared";

export function CourseContractModal({
  familyId,
  contract,
  onClose,
}: {
  familyId: string;
  contract?: CourseContract;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const family = useFamilyById(familyId);
  const students = useStudents();
  const payments = useAppStore((s) => s.coursePayments);
  const create = useAppStore((s) => s.createCourseContract);
  const update = useAppStore((s) => s.updateCourseContract);
  const hasPayments = payments.some(
    (p) => p.contractId === contract?.id && !p.voidedAt,
  );
  const [studentId, setStudentId] = useState(contract?.studentId ?? "");
  const [title, setTitle] = useState(contract?.title ?? "");
  const [startDate, setStartDate] = useState(
    contract?.startDate ?? todayDate(),
  );
  const [plan, setPlan] = useState<CoursePaymentPlan>(
    contract?.paymentPlan ?? "full",
  );
  const [price, setPrice] = useState(
    contract ? String(contract.periodPrice) : "",
  );
  const [note, setNote] = useState(contract?.note ?? "");
  const [error, setError] = useState("");
  const total =
    Number(price) > 0 && Number.isFinite(Number(price))
      ? contractTotal({ periodPrice: Number(price), paymentPlan: plan })
      : 0;

  function save(event: FormEvent) {
    event.preventDefault();
    const input = {
      familyId,
      studentId: studentId || undefined,
      title,
      startDate,
      paymentPlan: plan,
      periodPrice: Number(price),
      note: note.trim() || undefined,
    };
    try {
      if (contract) update(contract.id, input);
      else create(input);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить");
    }
  }
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={contract ? t("Условия курса") : t("Оформить курс")}
      description={family?.name}
      closeOnBackdrop={false}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("Отмена")}
          </Button>
          <Button type="submit" form="course-contract-form">
            {t("Сохранить условия")}
          </Button>
        </>
      }
    >
      <form id="course-contract-form" onSubmit={save} className="space-y-5">
        <p className="rounded-xl bg-emerald-50 p-3 text-sm leading-relaxed text-emerald-900">
          {t(
            "Один курс длится 9 месяцев. Цена фиксируется при оформлении; бронь и доплаты входят в эту стоимость.",
          )}
        </p>
        <Input
          className={fieldClass}
          label={t("Название курса")}
          placeholder={t("Курс на 9 месяцев")}
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Select
          className={fieldClass}
          label={t("За кого оформляется курс")}
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          disabled={hasPayments}
          options={[
            { value: "", label: t("Вся семья") },
            ...students
              .filter((s) => family?.studentIds.includes(s.id))
              .map((s) => ({ value: s.id, label: s.fullName })),
          ]}
        />
        <p className="text-sm text-slate-500">
          {t(
            "Можно оформить бронь на семью, даже если ученик ещё не добавлен.",
          )}
        </p>
        <Input
          className={fieldClass}
          type="date"
          label={t("Дата начала курса")}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          required
        />
        <Select
          className={fieldClass}
          label={t("Вариант оплаты")}
          value={plan}
          onChange={(e) => {
            setPlan(e.target.value as CoursePaymentPlan);
            if (!contract) setPrice("");
          }}
          options={Object.entries(PLAN_LABELS).map(([value, label]) => ({
            value,
            label: t(label),
          }))}
        />
        <Input
          className={fieldClass}
          type="number"
          min="0.01"
          max="100000000"
          step="0.01"
          inputMode="decimal"
          label={
            plan === "full"
              ? t("Цена за весь курс, сом")
              : plan === "quarterly"
                ? t("Цена за 3 месяца, сом")
                : t("Цена за 1 месяц, сом")
          }
          placeholder={
            plan === "full" ? "13 000–17 000" : t("Согласованная сумма")
          }
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
        />
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm text-emerald-800">{t("Итого за 9 месяцев")}</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950">
            {formatAmount(total)}
          </p>
          <p className="mt-1 text-sm text-emerald-800">
            {plan === "quarterly"
              ? t("3 платежа по согласованной цене")
              : plan === "monthly"
                ? t("9 платежей по согласованной цене")
                : t("Одна стоимость за полный курс")}
          </p>
        </div>
        {hasPayments && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            {t(
              "При изменении условий уже внесённые оплаты сохранятся, а график и остаток будут пересчитаны. Стоимость не может быть ниже оплаченной суммы.",
            )}
          </p>
        )}
        <label className="block text-sm font-medium text-slate-700">
          {t("Примечание к условиям")}
          <textarea
            className={`${fieldClass} mt-2`}
            rows={2}
            value={note}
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
