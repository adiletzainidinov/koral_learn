import type { PaymentMethod } from "@/entities/support/model/types";

export type CoursePaymentPlan = "full" | "quarterly" | "monthly";
export type CoursePaymentKind = "reservation" | "payment" | "legacy_credit";

/** The agreed price is a snapshot, independent of the old monthly lesson plans. */
export interface CourseContract {
  id: string;
  familyId: string;
  /** Omitted for an agreement covering the whole family, including a pre-enrolment reservation. */
  studentId?: string;
  title: string;
  startDate: string;
  durationMonths: 9;
  paymentPlan: CoursePaymentPlan;
  /** Price of one agreed period: the entire course, three months, or one month. */
  periodPrice: number;
  note?: string;
  createdAt: string;
  updatedAt?: string;
}
export type CourseContractInput = Omit<
  CourseContract,
  "id" | "createdAt" | "updatedAt" | "durationMonths"
>;

export interface CoursePayment {
  id: string;
  contractId: string;
  amount: number;
  kind: CoursePaymentKind;
  paidOn: string;
  method: PaymentMethod;
  payerName?: string;
  note?: string;
  /** Explicit credit of an old receipt; never an automatic migration or new cash receipt. */
  sourceLegacyId?: string;
  createdAt: string;
  updatedAt?: string;
  /** Cancellation preserves the original receipt and can be reversed. */
  voidedAt?: string;
}
export type CoursePaymentInput = Omit<
  CoursePayment,
  "id" | "createdAt" | "updatedAt" | "voidedAt"
>;

export interface CourseInstallment {
  number: number;
  dueDate: string;
  endDate: string;
  amount: number;
  paid: number;
  remaining: number;
}
export interface CourseAccount {
  total: number;
  paid: number;
  remaining: number;
  dueNow: number;
  overdue: number;
  reservationPaid: number;
  status: "unpaid" | "reserved" | "partial" | "paid";
  installments: CourseInstallment[];
  nextInstallment?: CourseInstallment;
}
