import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { loadSource } from "./load-test-source.mjs";

const {
  getCourseAccount,
  contractTotal,
  addMonths,
  validatePayment,
  validateContract,
  todayDate,
  isMoney,
} = loadSource(path.resolve("src/entities/course-billing/model/helpers.ts"));
const course = {
  id: "course1",
  familyId: "family1",
  title: "Курс",
  durationMonths: 9,
  paymentPlan: "full",
  periodPrice: 13000,
  startDate: "2026-12-01",
  createdAt: "2026-11-01",
};
const receipt = (id, amount, kind = "payment") => ({
  id,
  contractId: course.id,
  amount,
  kind,
  paidOn: "2026-11-20",
  method: "cash",
  createdAt: "2026-11-20",
});

test("reservation is part of the course, and successive top-ups do not charge it twice", () => {
  const payments = [
    receipt("book", 1000, "reservation"),
    receipt("topup", 5000),
  ];
  const account = getCourseAccount(course, payments, "2026-12-01");
  assert.equal(account.total, 13000);
  assert.equal(account.paid, 6000);
  assert.equal(account.remaining, 7000);
  assert.equal(account.reservationPaid, 1000);
  assert.equal(account.installments[0].paid, 6000);
  assert.equal(
    getCourseAccount(
      course,
      [...payments, receipt("final", 7000)],
      "2026-12-01",
    ).status,
    "paid",
  );
});
test("three-month plan uses its own price and allocates early money across three periods", () => {
  const contract = { ...course, paymentPlan: "quarterly", periodPrice: 5000 };
  const account = getCourseAccount(
    contract,
    [receipt("book", 1000, "reservation"), receipt("topup", 5000)],
    "2026-12-01",
  );
  assert.equal(contractTotal(contract), 15000);
  assert.deepEqual(
    account.installments.map((p) => p.dueDate),
    ["2026-12-01", "2027-03-01", "2027-06-01"],
  );
  assert.deepEqual(
    account.installments.map((p) => p.paid),
    [5000, 1000, 0],
  );
  assert.equal(account.dueNow, 0);
  assert.equal(account.remaining, 9000);
  assert.equal(account.nextInstallment.remaining, 4000);
  assert.equal(
    getCourseAccount(
      contract,
      [receipt("book", 1000, "reservation")],
      "2026-11-29",
    ).status,
    "reserved",
  );
});
test("monthly plan has exactly nine installments; future balance is distinct from due debt", () => {
  const contract = { ...course, paymentPlan: "monthly", periodPrice: 2000 };
  const account = getCourseAccount(
    contract,
    [receipt("one", 2000)],
    "2026-12-01",
  );
  assert.equal(account.total, 18000);
  assert.equal(account.installments.length, 9);
  assert.equal(account.remaining, 16000);
  assert.equal(account.dueNow, 0);
  assert.equal(
    getCourseAccount(contract, [receipt("one", 2000)], "2027-01-02").overdue,
    2000,
  );
});
test("calendar clamping, decimal amounts, cancellations, and input boundaries are deterministic", () => {
  assert.equal(addMonths("2028-01-31", 1), "2028-02-29");
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  const contract = { ...course, paymentPlan: "monthly", periodPrice: 0.3 };
  const account = getCourseAccount(
    contract,
    [
      receipt("a", 0.1),
      receipt("b", 0.2),
      { ...receipt("void", 0.3), voidedAt: "2026-11-21" },
    ],
    "2026-12-01",
  );
  assert.equal(account.total, 2.7);
  assert.equal(account.paid, 0.3);
  assert.equal(account.remaining, 2.4);
  assert.equal(account.installments[0].remaining, 0);
  for (const amount of [0, -1, NaN, Infinity, 1.001])
    assert.equal(isMoney(amount), false);
  assert.ok(validatePayment(13001, todayDate(), 13000));
  assert.ok(validatePayment(1, "2026-02-30", 13000));
  assert.ok(validatePayment(1, "2099-01-01", 13000));
  assert.equal(validatePayment(1000, "2026-11-01", 13000), null);
  assert.ok(validateContract(course, [course]));
  assert.equal(
    validateContract({ ...course, startDate: "2027-09-01" }, [course]),
    null,
  );
});

test("v5 migration preserves old money; store validates course changes, credits, void and restore", async () => {
  const originalFamily = {
    id: "family1",
    name: "Настоящая семья",
    studentIds: [],
    contactIds: [],
    supportPlanType: "custom",
    createdAt: "2026-01-01",
  };
  const oldReceipt = {
    id: "old1",
    familyId: "family1",
    month: "2026-11",
    amount: 1500,
    appliedAmount: 1000,
    overpaidAmount: 500,
    overpaymentType: "gift",
    paidAt: "2026-11-01T00:00:00Z",
    createdAt: "2026-11-01T00:00:00Z",
  };
  const data = new Map([
    [
      "quranlearn-v2",
      JSON.stringify({
        version: 5,
        state: {
          families: [originalFamily],
          supportPayments: [oldReceipt],
          _seeded: true,
        },
      }),
    ],
  ]);
  global.window = {};
  global.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
  try {
    const { useAppStore: store } = loadSource(
      path.resolve("src/store/app-store.ts"),
    );
    await store.persist.rehydrate();
    assert.deepEqual(store.getState().families, [originalFamily]);
    assert.deepEqual(store.getState().supportPayments, [oldReceipt]);
    assert.deepEqual(store.getState().courseContracts, []);
    const input = {
      familyId: course.familyId,
      title: course.title,
      startDate: course.startDate,
      paymentPlan: course.paymentPlan,
      periodPrice: course.periodPrice,
    };
    const id = store.getState().createCourseContract(input);
    assert.throws(
      () => store.getState().createCourseContract(input),
      /уже оформлен/,
    );
    assert.throws(() =>
      store.getState().createCourseContract({ ...input, familyId: "missing" }),
    );
    const credit = {
      contractId: id,
      kind: "legacy_credit",
      sourceLegacyId: "support:old1",
      amount: 1000,
      paidOn: "2026-11-01",
      method: "cash",
    };
    assert.throws(
      () => store.getState().createCoursePayment({ ...credit, amount: 1500 }),
      /совпадать/,
    );
    const creditId = store.getState().createCoursePayment(credit);
    assert.throws(
      () => store.getState().createCoursePayment(credit),
      /уже зачтена/,
    );
    assert.throws(() =>
      store
        .getState()
        .createCoursePayment({ ...credit, sourceLegacyId: "support:missing" }),
    );
    const payId = store
      .getState()
      .createCoursePayment({ ...receipt("", 5000), contractId: id });
    const getAccount = () =>
      getCourseAccount(
        store.getState().courseContracts[0],
        store.getState().coursePayments,
      );
    assert.equal(getAccount().remaining, 7000);
    assert.throws(
      () =>
        store
          .getState()
          .createCoursePayment({ ...receipt("", 7001), contractId: id }),
      /больше остатка/,
    );
    assert.throws(
      () =>
        store
          .getState()
          .updateCourseContract(id, { ...input, periodPrice: 5999 }),
      /меньше уже оплаченной/,
    );
    store.getState().voidCoursePayment(payId);
    assert.equal(getAccount().paid, 1000);
    store.getState().restoreCoursePayment(payId);
    assert.equal(getAccount().paid, 6000);
    store.getState().updateCoursePayment(payId, {
      amount: 4000,
      paidOn: "2026-11-20",
      method: "cash",
    });
    assert.equal(getAccount().remaining, 8000);
    store.getState().voidCoursePayment(creditId);
    const secondCreditId = store.getState().createCoursePayment(credit);
    assert.throws(
      () => store.getState().restoreCoursePayment(creditId),
      /уже зачтена/,
    );
    assert.notEqual(secondCreditId, creditId);
    assert.deepEqual(store.getState().supportPayments, [oldReceipt]);
    const saved = JSON.parse(data.get("quranlearn-v2"));
    assert.equal(saved.version, 6);
    assert.equal(saved.state.courseContracts.length, 1);
    assert.equal(saved.state.coursePayments.length, 3);
    await store.persist.rehydrate();
    assert.equal(getAccount().paid, 5000);
    assert.deepEqual(store.getState().supportPayments, [oldReceipt]);
  } finally {
    delete global.localStorage;
    delete global.window;
  }
});
