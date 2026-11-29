import type {
  CourseAccount,
  CourseContract,
  CourseContractInput,
  CoursePayment,
  CoursePaymentPlan,
} from "./types";

export const PLAN_MONTHS: Record<CoursePaymentPlan, number> = {
  full: 9,
  quarterly: 3,
  monthly: 1,
};
export const PLAN_LABELS: Record<CoursePaymentPlan, string> = {
  full: "Сразу за 9 месяцев",
  quarterly: "Каждые 3 месяца",
  monthly: "Каждый месяц",
};
export const COURSE_STATUS_LABELS = {
  unpaid: "Не оплачено",
  reserved: "Бронь",
  partial: "Частично оплачено",
  paid: "Курс оплачен",
};
export const PAYMENT_KIND_LABELS = {
  reservation: "Бронь",
  payment: "Оплата / доплата",
  legacy_credit: "Зачёт прежней оплаты",
};

export function todayDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bishkek",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  if (year < 1900 || year > 2199) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
/** Integer tyiyn avoid accumulating floating-point rounding errors. */
export function toTyiyn(amount: number): number {
  return Math.round(amount * 100);
}
export function isMoney(amount: number): boolean {
  return (
    Number.isFinite(amount) &&
    amount > 0 &&
    amount <= 100_000_000 &&
    Math.abs(amount * 100 - toTyiyn(amount)) < 0.00001
  );
}
export function addMonths(date: string, count: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + count, 1, 12));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}
function previousDay(date: string): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}
export function contractTotal(
  contract: Pick<CourseContract, "periodPrice" | "paymentPlan">,
): number {
  return (
    (toTyiyn(contract.periodPrice) * (9 / PLAN_MONTHS[contract.paymentPlan])) /
    100
  );
}
export function contractEnd(
  contract: Pick<CourseContract, "startDate">,
): string {
  return previousDay(addMonths(contract.startDate, 9));
}

/** Reservations and top-ups cover the earliest outstanding period, without charging twice. */
export function getCourseAccount(
  contract: CourseContract,
  payments: CoursePayment[],
  asOf = todayDate(),
): CourseAccount {
  const receipts = payments.filter(
    (p) => p.contractId === contract.id && !p.voidedAt,
  );
  const paidTyiyn = receipts.reduce((sum, p) => sum + toTyiyn(p.amount), 0);
  const interval = PLAN_MONTHS[contract.paymentPlan];
  let available = paidTyiyn;
  const installments = Array.from({ length: 9 / interval }, (_, index) => {
    const amount = toTyiyn(contract.periodPrice);
    const applied = Math.min(amount, available);
    available -= applied;
    return {
      number: index + 1,
      dueDate: addMonths(contract.startDate, index * interval),
      endDate: previousDay(
        addMonths(contract.startDate, (index + 1) * interval),
      ),
      amount: amount / 100,
      paid: applied / 100,
      remaining: (amount - applied) / 100,
    };
  });
  const total = contractTotal(contract);
  const remaining = Math.max(0, toTyiyn(total) - paidTyiyn) / 100;
  const reservationPaid =
    receipts
      .filter((p) => p.kind === "reservation")
      .reduce((sum, p) => sum + toTyiyn(p.amount), 0) / 100;
  return {
    total,
    paid: paidTyiyn / 100,
    remaining,
    reservationPaid,
    dueNow:
      installments
        .filter((p) => p.dueDate <= asOf)
        .reduce((sum, p) => sum + toTyiyn(p.remaining), 0) / 100,
    overdue:
      installments
        .filter((p) => p.dueDate < asOf)
        .reduce((sum, p) => sum + toTyiyn(p.remaining), 0) / 100,
    status:
      remaining === 0
        ? "paid"
        : paidTyiyn === 0
          ? "unpaid"
          : reservationPaid > 0 && installments[0].remaining > 0
            ? "reserved"
            : "partial",
    installments,
    nextInstallment: installments.find((p) => p.remaining > 0),
  };
}

export function validateContract(
  input: CourseContractInput,
  contracts: CourseContract[],
  excludingId?: string,
): string | null {
  if (input.title.length > 200) return "Название курса слишком длинное";
  if (!isDate(input.startDate)) return "Укажите корректную дату начала";
  if (!Object.hasOwn(PLAN_MONTHS, input.paymentPlan))
    return "Выберите вариант оплаты";
  if (!isMoney(input.periodPrice))
    return "Укажите положительную цену с точностью до тыйынов";
  const end = contractEnd(input);
  if (
    contracts.some(
      (c) =>
        c.id !== excludingId &&
        c.familyId === input.familyId &&
        (!c.studentId || !input.studentId || c.studentId === input.studentId) &&
        c.startDate <= end &&
        contractEnd(c) >= input.startDate,
    )
  )
    return "На этот период курс уже оформлен. Откройте существующий курс.";
  return null;
}

export function validatePayment(
  amount: number,
  paidOn: string,
  remaining: number,
): string | null {
  if (!isMoney(amount))
    return "Введите положительную сумму с точностью до тыйынов";
  if (toTyiyn(amount) > toTyiyn(remaining))
    return "Сумма больше остатка по курсу";
  if (!isDate(paidOn) || paidOn > todayDate())
    return "Укажите дату поступившей оплаты, не позже сегодняшней";
  return null;
}
