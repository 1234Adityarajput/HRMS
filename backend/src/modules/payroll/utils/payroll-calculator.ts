import Decimal from "decimal.js";
import type {
  PayrollCalculationMethod,
  SalaryCalculationType,
  SalaryComponentCategory,
  TaxRegime,
} from "@/generated/prisma/client";

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export function toDec(value: Decimal.Value | null | undefined): Decimal {
  if (value === null || value === undefined || value === "") {
    return new Decimal(0);
  }
  return new Decimal(value);
}

export function roundMoney(value: Decimal.Value, scale = 2): Decimal {
  return toDec(value).toDecimalPlaces(scale, Decimal.ROUND_HALF_UP);
}

export function moneyNumber(value: Decimal.Value): number {
  return roundMoney(value).toNumber();
}

export function moneyString(value: Decimal.Value): string {
  return roundMoney(value).toFixed(2);
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigitWords(n: number): string {
  if (n < 20) return ONES[n] ?? "";
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t] ?? ""}${o > 0 ? ` ${ONES[o]}` : ""}`.trim();
}

function threeDigitWords(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const parts: string[] = [];
  if (h > 0) parts.push(`${ONES[h]} Hundred`);
  if (rem > 0) parts.push(twoDigitWords(rem));
  return parts.join(" ");
}

/** Converts INR amount into Indian numbering words (Crore, Lakh, Thousand, Hundred). */
export function inrAmountInWords(amount: Decimal.Value): string {
  const dec = roundMoney(amount);
  if (dec.isZero()) return "Zero Rupees Only";
  const isNegative = dec.isNegative();
  const abs = dec.abs();
  const rupees = abs.floor().toNumber();
  const paise = abs.minus(rupees).mul(100).round().toNumber();

  const crore = Math.floor(rupees / 10_000_000);
  const lakh = Math.floor((rupees % 10_000_000) / 100_000);
  const thousand = Math.floor((rupees % 100_000) / 1_000);
  const hundredRem = rupees % 1_000;

  const chunks: string[] = [];
  if (crore > 0) chunks.push(`${twoDigitWords(crore)} Crore`);
  if (lakh > 0) chunks.push(`${twoDigitWords(lakh)} Lakh`);
  if (thousand > 0) chunks.push(`${twoDigitWords(thousand)} Thousand`);
  if (hundredRem > 0) chunks.push(threeDigitWords(hundredRem));

  const rupeeStr = chunks.length > 0 ? `${chunks.join(" ")} Rupees` : "Zero Rupees";
  const paiseStr = paise > 0 ? ` and ${twoDigitWords(paise)} Paise` : "";
  return `${isNegative ? "Minus " : ""}${rupeeStr}${paiseStr} Only`;
}

export interface StructureComponentInput {
  salaryComponentId: string;
  code: string;
  name: string;
  category: SalaryComponentCategory;
  calculationType: SalaryCalculationType;
  value: Decimal.Value;
  isTaxable: boolean;
  isStatutoryApplicable: boolean;
}

export interface ComputedComponentLine {
  salaryComponentId: string;
  code: string;
  name: string;
  category: SalaryComponentCategory;
  calculationType: SalaryCalculationType;
  configuredValue: number;
  monthlyAmount: number;
  isTaxable: boolean;
  isStatutoryApplicable: boolean;
}

export function computeSalaryStructureBreakdown(params: {
  annualCtc: Decimal.Value;
  components: StructureComponentInput[];
  overrides?: Record<string, number>;
}): {
  annualCtc: number;
  monthlyCtc: number;
  monthlyGross: number;
  monthlyBasic: number;
  monthlyHra: number;
  monthlyEmployerContrib: number;
  monthlyDeductionsEst: number;
  monthlyNetEst: number;
  lines: ComputedComponentLine[];
} {
  const targetAnnualCtc = roundMoney(params.annualCtc);
  const monthlyCtcTarget = roundMoney(targetAnnualCtc.div(12));

  const getValue = (c: StructureComponentInput) =>
    params.overrides && params.overrides[c.code] !== undefined
      ? toDec(params.overrides[c.code])
      : toDec(c.value);

  // Pass 1: Resolve fixed amounts and PERCENTAGE_OF_CTC components
  const amountByCode = new Map<string, Decimal>();

  for (const c of params.components) {
    const val = getValue(c);
    if (c.calculationType === "FIXED") {
      amountByCode.set(c.code, roundMoney(val));
    } else if (c.calculationType === "PERCENTAGE_OF_CTC") {
      amountByCode.set(c.code, roundMoney(monthlyCtcTarget.mul(val).div(100)));
    }
  }

  const monthlyBasic = amountByCode.get("BASIC") ?? new Decimal(0);

  // Pass 2: Resolve PERCENTAGE_OF_BASIC
  for (const c of params.components) {
    if (amountByCode.has(c.code)) continue;
    if (c.calculationType === "PERCENTAGE_OF_BASIC") {
      const val = getValue(c);
      amountByCode.set(c.code, roundMoney(monthlyBasic.mul(val).div(100)));
    }
  }

  // Pass 3: Resolve provisional gross for PERCENTAGE_OF_GROSS and SPECIAL_ALLOWANCE balancing
  let knownGross = new Decimal(0);
  let employerTotal = new Decimal(0);
  for (const c of params.components) {
    const amt = amountByCode.get(c.code);
    if (!amt) continue;
    if (c.category === "EARNING") knownGross = knownGross.plus(amt);
    else if (c.category === "EMPLOYER_CONTRIBUTION") {
      employerTotal = employerTotal.plus(amt);
    }
  }

  // Remaining CTC balance goes to SPECIAL / OTHER_ALLOWANCE if present with FIXED=0 and not overridden
  const specialComp = params.components.find(
    (c) =>
      (c.code === "SPECIAL_ALLOWANCE" || c.code === "SPECIAL") &&
      c.category === "EARNING" &&
      (amountByCode.get(c.code)?.isZero() ?? false) &&
      params.overrides?.[c.code] === undefined
  );

  for (const c of params.components) {
    if (amountByCode.has(c.code)) continue;
    if (c.calculationType === "PERCENTAGE_OF_GROSS") {
      const val = getValue(c);
      const grossBasis = monthlyCtcTarget.minus(employerTotal);
      amountByCode.set(c.code, roundMoney(grossBasis.mul(val).div(100)));
    } else {
      amountByCode.set(c.code, new Decimal(0));
    }
  }

  if (specialComp && targetAnnualCtc.gt(0)) {
    let allocatedTotal = new Decimal(0);
    for (const c of params.components) {
      if (c.code === specialComp.code) continue;
      if (c.category === "EARNING" || c.category === "EMPLOYER_CONTRIBUTION") {
        allocatedTotal = allocatedTotal.plus(amountByCode.get(c.code) ?? 0);
      }
    }
    const balancing = roundMoney(
      Decimal.max(0, monthlyCtcTarget.minus(allocatedTotal))
    );
    amountByCode.set(specialComp.code, balancing);
  }

  let monthlyGross = new Decimal(0);
  let monthlyEmployerContrib = new Decimal(0);
  let monthlyDeductionsEst = new Decimal(0);
  const lines: ComputedComponentLine[] = [];

  for (const c of params.components) {
    const amt = roundMoney(amountByCode.get(c.code) ?? 0);
    if (c.category === "EARNING") monthlyGross = monthlyGross.plus(amt);
    else if (c.category === "EMPLOYER_CONTRIBUTION") {
      monthlyEmployerContrib = monthlyEmployerContrib.plus(amt);
    } else if (c.category === "DEDUCTION") {
      monthlyDeductionsEst = monthlyDeductionsEst.plus(amt);
    }

    lines.push({
      salaryComponentId: c.salaryComponentId,
      code: c.code,
      name: c.name,
      category: c.category,
      calculationType: c.calculationType,
      configuredValue: moneyNumber(getValue(c)),
      monthlyAmount: moneyNumber(amt),
      isTaxable: c.isTaxable,
      isStatutoryApplicable: c.isStatutoryApplicable,
    });
  }

  const effectiveMonthlyCtc = targetAnnualCtc.gt(0)
    ? monthlyCtcTarget
    : roundMoney(monthlyGross.plus(monthlyEmployerContrib));
  const effectiveAnnualCtc = targetAnnualCtc.gt(0)
    ? targetAnnualCtc
    : roundMoney(effectiveMonthlyCtc.mul(12));
  const monthlyHra = amountByCode.get("HRA") ?? new Decimal(0);
  const monthlyNetEst = roundMoney(monthlyGross.minus(monthlyDeductionsEst));

  return {
    annualCtc: moneyNumber(effectiveAnnualCtc),
    monthlyCtc: moneyNumber(effectiveMonthlyCtc),
    monthlyGross: moneyNumber(monthlyGross),
    monthlyBasic: moneyNumber(monthlyBasic),
    monthlyHra: moneyNumber(monthlyHra),
    monthlyEmployerContrib: moneyNumber(monthlyEmployerContrib),
    monthlyDeductionsEst: moneyNumber(monthlyDeductionsEst),
    monthlyNetEst: moneyNumber(monthlyNetEst),
    lines,
  };
}

// =============================================================================
// CONFIGURABLE INDIAN STATUTORY RULES EVALUATOR (NO HARDCODED RATES)
// =============================================================================

export interface PfRulesConfig {
  employeeRatePercent: number;
  employerRatePercent: number;
  wageCeiling: number;
  enforceWageCeiling: boolean;
  applicableComponentCodes: string[];
}

export interface EsiRulesConfig {
  employeeRatePercent: number;
  employerRatePercent: number;
  maxGrossThreshold: number;
}

export interface PtSlabRule {
  minGross: number;
  maxGross: number | null;
  taxAmount: number;
}

export interface PtRulesConfig {
  slabs: PtSlabRule[];
}

export interface TdsSlabRule {
  upTo: number | null;
  ratePercent: number;
}

export interface TdsRulesConfig {
  standardDeduction: number;
  cessRatePercent: number;
  newRegimeSlabs: TdsSlabRule[];
  oldRegimeSlabs: TdsSlabRule[];
}

export interface StatutoryRuleBundle {
  pfConfig?: { id: string; version: number; rules: PfRulesConfig } | null;
  esiConfig?: { id: string; version: number; rules: EsiRulesConfig } | null;
  ptConfig?: { id: string; version: number; stateCode: string; rules: PtRulesConfig } | null;
  tdsConfig?: { id: string; version: number; financialYear: string; rules: TdsRulesConfig } | null;
}

export function calculateProgressiveTax(
  taxableAnnualIncome: Decimal,
  slabs: TdsSlabRule[],
  cessRatePercent: number
): Decimal {
  if (taxableAnnualIncome.lte(0) || slabs.length === 0) return new Decimal(0);

  const sorted = [...slabs].sort((a, b) => {
    if (a.upTo === null) return 1;
    if (b.upTo === null) return -1;
    return a.upTo - b.upTo;
  });

  let prevCap = new Decimal(0);
  let tax = new Decimal(0);

  for (const slab of sorted) {
    if (taxableAnnualIncome.lte(prevCap)) break;
    const cap = slab.upTo === null ? taxableAnnualIncome : toDec(slab.upTo);
    const sliceTop = Decimal.min(taxableAnnualIncome, cap);
    const slice = Decimal.max(0, sliceTop.minus(prevCap));
    if (slice.gt(0)) {
      tax = tax.plus(slice.mul(slab.ratePercent).div(100));
    }
    prevCap = cap;
  }

  if (cessRatePercent > 0) {
    tax = tax.plus(tax.mul(cessRatePercent).div(100));
  }

  return roundMoney(tax);
}

export interface MonthlyPayrollEmployeeInput {
  employeeId: string;
  employeeCode: string;
  calculationMethod: PayrollCalculationMethod;
  calendarDays: number;
  fixedPayableDays: number;
  standardWorkingDays: number;
  presentDays: number;
  absentDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  halfDays: number;
  weeklyOffDays: number;
  holidayDays: number;
  approvedOvertimeMinutes: number;
  overtimeMultiplier?: number;
  componentLines: ComputedComponentLine[];
  approvedBonuses: Array<{ title: string; amount: number }>;
  approvedIncentives: Array<{ title: string; amount: number }>;
  activeAdvanceRecovery: number;
  activeLoanRecovery: number;
  statutoryProfile: {
    pfApplicable: boolean;
    esiApplicable: boolean;
    ptApplicable: boolean;
    tdsApplicable: boolean;
    workState: string | null;
    taxRegime: TaxRegime;
    annualExemptions: number;
    hasBankDetails: boolean;
  };
  statutoryConfigs: StatutoryRuleBundle;
  remainingMonthsInFy: number;
}

export interface MonthlyPayrollCalculationResult {
  payableDays: number;
  baseDivisorDays: number;
  basicSalary: number;
  hraAmount: number;
  allowancesTotal: number;
  overtimeAmount: number;
  bonusTotal: number;
  totalEarnings: number;
  grossSalary: number;
  unpaidLeaveDeduction: number;
  pfEmployee: number;
  pfEmployer: number;
  esiEmployee: number;
  esiEmployer: number;
  professionalTax: number;
  tdsAmount: number;
  loanRecovery: number;
  advanceRecovery: number;
  otherDeductions: number;
  totalDeductions: number;
  employerContributions: number;
  netSalary: number;
  ctcMonthly: number;
  earnings: Array<{
    salaryComponentId?: string;
    componentCode: string;
    componentName: string;
    amount: number;
    isTaxable: boolean;
  }>;
  deductions: Array<{
    salaryComponentId?: string;
    componentCode: string;
    componentName: string;
    amount: number;
    isStatutory: boolean;
  }>;
  warnings: string[];
  errors: string[];
}

export function calculateEmployeeMonthlyPayroll(
  input: MonthlyPayrollEmployeeInput
): MonthlyPayrollCalculationResult {
  const warnings: string[] = [];
  const errors: string[] = [];

  if (input.componentLines.length === 0) {
    errors.push("Missing active salary structure or salary components.");
  }

  let baseDivisor = input.calendarDays;
  if (input.calculationMethod === "FIXED_PAYABLE_DAYS") {
    baseDivisor = input.fixedPayableDays > 0 ? input.fixedPayableDays : 30;
  } else if (input.calculationMethod === "WORKING_DAYS") {
    baseDivisor =
      input.standardWorkingDays > 0
        ? input.standardWorkingDays
        : input.calendarDays;
  }

  const lossOfPayDays = roundMoney(
    toDec(input.unpaidLeaveDays).plus(input.absentDays)
  );
  const payableDaysDec = Decimal.max(
    0,
    toDec(baseDivisor).minus(lossOfPayDays)
  );
  const payRatio =
    baseDivisor > 0 ? payableDaysDec.div(baseDivisor) : new Decimal(1);

  const earnings: MonthlyPayrollCalculationResult["earnings"] = [];
  const deductions: MonthlyPayrollCalculationResult["deductions"] = [];

  let scheduledBasic = new Decimal(0);
  let scheduledGross = new Decimal(0);
  let basicSalary = new Decimal(0);
  let hraAmount = new Decimal(0);
  let allowancesTotal = new Decimal(0);
  let configuredOtherDeductions = new Decimal(0);
  let configuredEmployerContrib = new Decimal(0);

  const earnedByCode = new Map<string, Decimal>();

  for (const line of input.componentLines) {
    const fullAmt = toDec(line.monthlyAmount);
    if (line.category === "EARNING") {
      scheduledGross = scheduledGross.plus(fullAmt);
      if (line.code === "BASIC") scheduledBasic = scheduledBasic.plus(fullAmt);

      const earnedAmt = roundMoney(fullAmt.mul(payRatio));
      earnedByCode.set(line.code, earnedAmt);

      if (line.code === "BASIC") basicSalary = basicSalary.plus(earnedAmt);
      else if (line.code === "HRA") hraAmount = hraAmount.plus(earnedAmt);
      else allowancesTotal = allowancesTotal.plus(earnedAmt);

      if (earnedAmt.gt(0)) {
        earnings.push({
          salaryComponentId: line.salaryComponentId,
          componentCode: line.code,
          componentName: line.name,
          amount: moneyNumber(earnedAmt),
          isTaxable: line.isTaxable,
        });
      }
    } else if (line.category === "DEDUCTION") {
      configuredOtherDeductions = configuredOtherDeductions.plus(fullAmt);
      if (fullAmt.gt(0)) {
        deductions.push({
          salaryComponentId: line.salaryComponentId,
          componentCode: line.code,
          componentName: line.name,
          amount: moneyNumber(fullAmt),
          isStatutory: false,
        });
      }
    } else if (line.category === "EMPLOYER_CONTRIBUTION") {
      configuredEmployerContrib = configuredEmployerContrib.plus(fullAmt);
    }
  }

  const proRatedEarnings = basicSalary.plus(hraAmount).plus(allowancesTotal);
  const unpaidLeaveDeduction = roundMoney(
    Decimal.max(0, scheduledGross.minus(proRatedEarnings))
  );

  // Overtime pay calculation from approved OT minutes
  let overtimeAmount = new Decimal(0);
  if (input.approvedOvertimeMinutes > 0 && scheduledBasic.gt(0)) {
    const hourlyRate = scheduledBasic.div(Decimal.max(1, baseDivisor)).div(8);
    const otHours = toDec(input.approvedOvertimeMinutes).div(60);
    const mult = toDec(input.overtimeMultiplier ?? 1.5);
    overtimeAmount = roundMoney(hourlyRate.mul(otHours).mul(mult));
    if (overtimeAmount.gt(0)) {
      earnings.push({
        componentCode: "OVERTIME",
        componentName: "Approved Overtime Earnings",
        amount: moneyNumber(overtimeAmount),
        isTaxable: true,
      });
    }
  }

  // Approved bonuses & incentives
  let bonusTotal = new Decimal(0);
  for (const b of input.approvedBonuses) {
    const amt = roundMoney(b.amount);
    if (amt.gt(0)) {
      bonusTotal = bonusTotal.plus(amt);
      earnings.push({
        componentCode: "BONUS",
        componentName: b.title,
        amount: moneyNumber(amt),
        isTaxable: true,
      });
    }
  }
  for (const inc of input.approvedIncentives) {
    const amt = roundMoney(inc.amount);
    if (amt.gt(0)) {
      bonusTotal = bonusTotal.plus(amt);
      earnings.push({
        componentCode: "INCENTIVE",
        componentName: inc.title,
        amount: moneyNumber(amt),
        isTaxable: true,
      });
    }
  }

  const grossSalary = roundMoney(
    proRatedEarnings.plus(overtimeAmount).plus(bonusTotal)
  );

  // Statutory Calculations purely from DB StatutoryConfiguration rules
  let pfEmployee = new Decimal(0);
  let pfEmployer = new Decimal(0);
  if (input.statutoryProfile.pfApplicable) {
    const pfCfg = input.statutoryConfigs.pfConfig;
    if (!pfCfg) {
      errors.push(
        "Missing active Provident Fund (PF) statutory configuration."
      );
    } else {
      let pfWageBasis = new Decimal(0);
      for (const code of pfCfg.rules.applicableComponentCodes) {
        pfWageBasis = pfWageBasis.plus(earnedByCode.get(code) ?? 0);
      }
      if (pfWageBasis.isZero()) pfWageBasis = basicSalary;
      const cappedWage =
        pfCfg.rules.enforceWageCeiling && pfCfg.rules.wageCeiling > 0
          ? Decimal.min(pfWageBasis, pfCfg.rules.wageCeiling)
          : pfWageBasis;

      pfEmployee = roundMoney(
        cappedWage.mul(pfCfg.rules.employeeRatePercent).div(100)
      );
      pfEmployer = roundMoney(
        cappedWage.mul(pfCfg.rules.employerRatePercent).div(100)
      );

      if (pfEmployee.gt(0)) {
        deductions.push({
          componentCode: "PF_EMP",
          componentName: "Provident Fund (Employee)",
          amount: moneyNumber(pfEmployee),
          isStatutory: true,
        });
      }
    }
  }

  let esiEmployee = new Decimal(0);
  let esiEmployer = new Decimal(0);
  if (input.statutoryProfile.esiApplicable) {
    const esiCfg = input.statutoryConfigs.esiConfig;
    if (!esiCfg) {
      warnings.push(
        "ESI applicability enabled for employee, but no active ESI statutory configuration exists."
      );
    } else if (grossSalary.lte(esiCfg.rules.maxGrossThreshold)) {
      esiEmployee = roundMoney(
        grossSalary.mul(esiCfg.rules.employeeRatePercent).div(100)
      );
      esiEmployer = roundMoney(
        grossSalary.mul(esiCfg.rules.employerRatePercent).div(100)
      );
      if (esiEmployee.gt(0)) {
        deductions.push({
          componentCode: "ESI_EMP",
          componentName: "ESI Contribution (Employee)",
          amount: moneyNumber(esiEmployee),
          isStatutory: true,
        });
      }
    }
  }

  let professionalTax = new Decimal(0);
  if (input.statutoryProfile.ptApplicable) {
    const ptCfg = input.statutoryConfigs.ptConfig;
    if (!ptCfg) {
      if (!input.statutoryProfile.workState) {
        warnings.push(
          "Employee work state not configured for state-wise Professional Tax."
        );
      } else {
        warnings.push(
          `No active Professional Tax configuration found for state "${input.statutoryProfile.workState}".`
        );
      }
    } else {
      const matchedSlab = ptCfg.rules.slabs.find(
        (s) =>
          grossSalary.gte(s.minGross) &&
          (s.maxGross === null || grossSalary.lte(s.maxGross))
      );
      if (matchedSlab && matchedSlab.taxAmount > 0) {
        professionalTax = roundMoney(matchedSlab.taxAmount);
        deductions.push({
          componentCode: "PROF_TAX",
          componentName: `Professional Tax (${ptCfg.stateCode})`,
          amount: moneyNumber(professionalTax),
          isStatutory: true,
        });
      }
    }
  }

  let tdsAmount = new Decimal(0);
  if (input.statutoryProfile.tdsApplicable) {
    const tdsCfg = input.statutoryConfigs.tdsConfig;
    if (!tdsCfg) {
      warnings.push(
        "TDS applicability enabled, but no active Financial Year TDS configuration exists."
      );
    } else {
      const projectedAnnualGross = grossSalary.mul(12);
      const stdDeduction = toDec(tdsCfg.rules.standardDeduction);
      const declaredExemptions =
        input.statutoryProfile.taxRegime === "OLD_REGIME"
          ? toDec(input.statutoryProfile.annualExemptions)
          : new Decimal(0);

      const taxableIncome = Decimal.max(
        0,
        projectedAnnualGross.minus(stdDeduction).minus(declaredExemptions)
      );
      const slabs =
        input.statutoryProfile.taxRegime === "OLD_REGIME"
          ? tdsCfg.rules.oldRegimeSlabs
          : tdsCfg.rules.newRegimeSlabs;
      const annualTax = calculateProgressiveTax(
        taxableIncome,
        slabs,
        tdsCfg.rules.cessRatePercent
      );
      tdsAmount = roundMoney(
        annualTax.div(Math.max(1, Math.min(12, input.remainingMonthsInFy)))
      );
      if (tdsAmount.gt(0)) {
        deductions.push({
          componentCode: "TDS",
          componentName: "Tax Deducted at Source (TDS)",
          amount: moneyNumber(tdsAmount),
          isStatutory: true,
        });
      }
    }
  }

  const loanRecovery = roundMoney(input.activeLoanRecovery);
  if (loanRecovery.gt(0)) {
    deductions.push({
      componentCode: "LOAN_EMI",
      componentName: "Employee Loan Recovery",
      amount: moneyNumber(loanRecovery),
      isStatutory: false,
    });
  }

  const advanceRecovery = roundMoney(input.activeAdvanceRecovery);
  if (advanceRecovery.gt(0)) {
    deductions.push({
      componentCode: "ADVANCE_REC",
      componentName: "Salary Advance Recovery",
      amount: moneyNumber(advanceRecovery),
      isStatutory: false,
    });
  }

  const totalDeductions = roundMoney(
    pfEmployee
      .plus(esiEmployee)
      .plus(professionalTax)
      .plus(tdsAmount)
      .plus(loanRecovery)
      .plus(advanceRecovery)
      .plus(configuredOtherDeductions)
  );

  const employerContributions = roundMoney(
    pfEmployer.plus(esiEmployer).plus(configuredEmployerContrib)
  );
  const netSalary = roundMoney(grossSalary.minus(totalDeductions));
  const ctcMonthly = roundMoney(grossSalary.plus(employerContributions));

  if (netSalary.lt(0)) {
    errors.push(
      `Net payable salary is negative (${moneyString(netSalary)}). Review deductions or loan/advance recovery.`
    );
  }
  if (!input.statutoryProfile.hasBankDetails) {
    warnings.push("Missing bank account details for bank transfer export.");
  }

  return {
    payableDays: moneyNumber(payableDaysDec),
    baseDivisorDays: baseDivisor,
    basicSalary: moneyNumber(basicSalary),
    hraAmount: moneyNumber(hraAmount),
    allowancesTotal: moneyNumber(allowancesTotal),
    overtimeAmount: moneyNumber(overtimeAmount),
    bonusTotal: moneyNumber(bonusTotal),
    totalEarnings: moneyNumber(grossSalary),
    grossSalary: moneyNumber(grossSalary),
    unpaidLeaveDeduction: moneyNumber(unpaidLeaveDeduction),
    pfEmployee: moneyNumber(pfEmployee),
    pfEmployer: moneyNumber(pfEmployer),
    esiEmployee: moneyNumber(esiEmployee),
    esiEmployer: moneyNumber(esiEmployer),
    professionalTax: moneyNumber(professionalTax),
    tdsAmount: moneyNumber(tdsAmount),
    loanRecovery: moneyNumber(loanRecovery),
    advanceRecovery: moneyNumber(advanceRecovery),
    otherDeductions: moneyNumber(configuredOtherDeductions),
    totalDeductions: moneyNumber(totalDeductions),
    employerContributions: moneyNumber(employerContributions),
    netSalary: moneyNumber(netSalary),
    ctcMonthly: moneyNumber(ctcMonthly),
    earnings,
    deductions,
    warnings,
    errors,
  };
}
