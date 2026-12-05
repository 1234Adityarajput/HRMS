import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  calculateEmployeeMonthlyPayroll,
  calculateProgressiveTax,
  computeSalaryStructureBreakdown,
  inrAmountInWords,
  moneyNumber,
  moneyString,
  toDec,
  type StatutoryRuleBundle,
  type StructureComponentInput,
} from "@/modules/payroll/utils/payroll-calculator";

const STANDARD_COMPONENTS: StructureComponentInput[] = [
  {
    salaryComponentId: "00000000-0000-0000-0000-000000000001",
    code: "BASIC",
    name: "Basic Salary",
    category: "EARNING",
    calculationType: "PERCENTAGE_OF_CTC",
    value: 50,
    isTaxable: true,
    isStatutoryApplicable: true,
  },
  {
    salaryComponentId: "00000000-0000-0000-0000-000000000002",
    code: "HRA",
    name: "House Rent Allowance",
    category: "EARNING",
    calculationType: "PERCENTAGE_OF_BASIC",
    value: 40,
    isTaxable: true,
    isStatutoryApplicable: false,
  },
  {
    salaryComponentId: "00000000-0000-0000-0000-000000000003",
    code: "CONVEYANCE",
    name: "Conveyance Allowance",
    category: "EARNING",
    calculationType: "FIXED",
    value: 1600,
    isTaxable: true,
    isStatutoryApplicable: false,
  },
  {
    salaryComponentId: "00000000-0000-0000-0000-000000000004",
    code: "SPECIAL_ALLOWANCE",
    name: "Special Allowance",
    category: "EARNING",
    calculationType: "FIXED",
    value: 0,
    isTaxable: true,
    isStatutoryApplicable: false,
  },
  {
    salaryComponentId: "00000000-0000-0000-0000-000000000005",
    code: "PF_EMPLOYER",
    name: "Employer PF Contribution",
    category: "EMPLOYER_CONTRIBUTION",
    calculationType: "FIXED",
    value: 1800,
    isTaxable: false,
    isStatutoryApplicable: true,
  },
];

const TEST_STATUTORY_CONFIGS: StatutoryRuleBundle = {
  pfConfig: {
    id: "pf-1",
    version: 1,
    rules: {
      employeeRatePercent: 12,
      employerRatePercent: 12,
      wageCeiling: 15000,
      enforceWageCeiling: true,
      applicableComponentCodes: ["BASIC"],
    },
  },
  esiConfig: {
    id: "esi-1",
    version: 1,
    rules: {
      employeeRatePercent: 0.75,
      employerRatePercent: 3.25,
      maxGrossThreshold: 21000,
    },
  },
  ptConfig: {
    id: "pt-ka-1",
    version: 1,
    stateCode: "KA",
    rules: {
      slabs: [
        { minGross: 0, maxGross: 14999.99, taxAmount: 0 },
        { minGross: 15000, maxGross: 24999.99, taxAmount: 150 },
        { minGross: 25000, maxGross: null, taxAmount: 200 },
      ],
    },
  },
  tdsConfig: {
    id: "tds-25-26",
    version: 1,
    financialYear: "2025-2026",
    rules: {
      standardDeduction: 75000,
      cessRatePercent: 4,
      newRegimeSlabs: [
        { upTo: 400000, ratePercent: 0 },
        { upTo: 800000, ratePercent: 5 },
        { upTo: 1200000, ratePercent: 10 },
        { upTo: null, ratePercent: 15 },
      ],
      oldRegimeSlabs: [
        { upTo: 250000, ratePercent: 0 },
        { upTo: 500000, ratePercent: 5 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
    },
  },
};

describe("Phase 5 Payroll Decimal Engine & Statutory Rules", () => {
  it("avoids floating point drift and formats INR words accurately", () => {
    expect(moneyNumber(toDec("0.1").plus("0.2"))).toBe(0.3);
    expect(moneyString("123456.789")).toBe("123456.79");
    expect(inrAmountInWords(0)).toBe("Zero Rupees Only");
    expect(inrAmountInWords(125432.5)).toBe(
      "One Lakh Twenty Five Thousand Four Hundred Thirty Two Rupees and Fifty Paise Only"
    );
    expect(inrAmountInWords(10500000)).toBe(
      "One Crore Five Lakh Rupees Only"
    );
  });

  it("computes CTC, Gross, Basic, HRA, and Special balancing allowance", () => {
    const breakdown = computeSalaryStructureBreakdown({
      annualCtc: 1200000,
      components: STANDARD_COMPONENTS,
    });

    // Monthly CTC = 1,00,000; Basic = 50,000; HRA = 40% of 50,000 = 20,000
    // Conveyance = 1,600; Employer PF = 1,800 -> Balancing Special = 1,00,000 - 73,400 = 26,600
    expect(breakdown.monthlyCtc).toBe(100000);
    expect(breakdown.monthlyBasic).toBe(50000);
    expect(breakdown.monthlyHra).toBe(20000);
    expect(breakdown.monthlyEmployerContrib).toBe(1800);
    expect(breakdown.monthlyGross).toBe(98200);
    const special = breakdown.lines.find((l) => l.code === "SPECIAL_ALLOWANCE");
    expect(special?.monthlyAmount).toBe(26600);
  });

  it("applies progressive tax slabs with cess deterministically", () => {
    // 10,00,000 taxable in new regime:
    // 0-4L: 0; 4L-8L (4L * 5%): 20,000; 8L-10L (2L * 10%): 20,000 => 40,000 + 4% cess = 41,600
    const tax = calculateProgressiveTax(
      toDec(1000000),
      TEST_STATUTORY_CONFIGS.tdsConfig!.rules.newRegimeSlabs,
      4
    );
    expect(moneyNumber(tax)).toBe(41600);
  });

  it("calculates full monthly payroll with attendance LOP, overtime, bonuses, statutory rules, and recoveries", () => {
    const breakdown = computeSalaryStructureBreakdown({
      annualCtc: 1200000,
      components: STANDARD_COMPONENTS,
    });

    const result = calculateEmployeeMonthlyPayroll({
      employeeId: "emp-1",
      employeeCode: "EMP001",
      calculationMethod: "FIXED_PAYABLE_DAYS",
      calendarDays: 31,
      fixedPayableDays: 30,
      standardWorkingDays: 22,
      presentDays: 20,
      absentDays: 0,
      paidLeaveDays: 2,
      unpaidLeaveDays: 3,
      halfDays: 0,
      weeklyOffDays: 4,
      holidayDays: 1,
      approvedOvertimeMinutes: 120, // 2 hours
      overtimeMultiplier: 2,
      componentLines: breakdown.lines,
      approvedBonuses: [{ title: "Performance Q3", amount: 5000 }],
      approvedIncentives: [{ title: "Referral Incentive", amount: 2500 }],
      activeAdvanceRecovery: 4000,
      activeLoanRecovery: 2000,
      statutoryProfile: {
        pfApplicable: true,
        esiApplicable: true,
        ptApplicable: true,
        tdsApplicable: true,
        workState: "KA",
        taxRegime: "NEW_REGIME",
        annualExemptions: 0,
        hasBankDetails: true,
      },
      statutoryConfigs: TEST_STATUTORY_CONFIGS,
      remainingMonthsInFy: 12,
    });

    expect(result.errors).toHaveLength(0);
    // Payable = 30 - 3 = 27 days (ratio = 0.9)
    expect(result.payableDays).toBe(27);
    expect(result.basicSalary).toBe(45000);
    expect(result.hraAmount).toBe(18000);
    expect(result.unpaidLeaveDeduction).toBe(9820); // 10% of 98,200 scheduled gross

    // Overtime hourly = 50000 / 30 / 8 = 208.3333... * 2 hrs * 2 = 833.33
    expect(result.overtimeAmount).toBe(833.33);
    expect(result.bonusTotal).toBe(7500);
    // PF wage capped at 15,000 => 12% = 1,800
    expect(result.pfEmployee).toBe(1800);
    expect(result.pfEmployer).toBe(1800);
    // Gross (~96,713.33) exceeds ESI threshold (21,000) => ESI = 0
    expect(result.esiEmployee).toBe(0);
    // PT for KA > 25,000 => 200
    expect(result.professionalTax).toBe(200);
    expect(result.tdsAmount).toBeGreaterThan(0);
    expect(result.advanceRecovery).toBe(4000);
    expect(result.loanRecovery).toBe(2000);
    expect(result.netSalary).toBeCloseTo(
      result.grossSalary - result.totalDeductions,
      2
    );
  });

  it("applies ESI when gross is within threshold and switches to WORKING_DAYS properly", () => {
    const lowCtcComponents: StructureComponentInput[] = [
      {
        salaryComponentId: "1",
        code: "BASIC",
        name: "Basic",
        category: "EARNING",
        calculationType: "FIXED",
        value: 15000,
        isTaxable: true,
        isStatutoryApplicable: true,
      },
      {
        salaryComponentId: "2",
        code: "HRA",
        name: "HRA",
        category: "EARNING",
        calculationType: "FIXED",
        value: 5000,
        isTaxable: true,
        isStatutoryApplicable: false,
      },
    ];
    const breakdown = computeSalaryStructureBreakdown({
      annualCtc: 0,
      components: lowCtcComponents,
    });

    const result = calculateEmployeeMonthlyPayroll({
      employeeId: "emp-low",
      employeeCode: "EMP002",
      calculationMethod: "WORKING_DAYS",
      calendarDays: 30,
      fixedPayableDays: 30,
      standardWorkingDays: 20,
      presentDays: 19,
      absentDays: 1,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      halfDays: 0,
      weeklyOffDays: 8,
      holidayDays: 2,
      approvedOvertimeMinutes: 0,
      componentLines: breakdown.lines,
      approvedBonuses: [],
      approvedIncentives: [],
      activeAdvanceRecovery: 0,
      activeLoanRecovery: 0,
      statutoryProfile: {
        pfApplicable: true,
        esiApplicable: true,
        ptApplicable: true,
        tdsApplicable: false,
        workState: "KA",
        taxRegime: "NEW_REGIME",
        annualExemptions: 0,
        hasBankDetails: false,
      },
      statutoryConfigs: TEST_STATUTORY_CONFIGS,
      remainingMonthsInFy: 12,
    });

    // Gross = 20,000 * (19/20) = 19,000 <= 21,000 -> ESI applies
    expect(result.grossSalary).toBe(19000);
    expect(result.esiEmployee).toBe(142.5); // 0.75% of 19,000
    expect(result.esiEmployer).toBe(617.5); // 3.25% of 19,000
    expect(result.professionalTax).toBe(150); // 15,000..24,999.99 slab
    expect(result.warnings).toContain(
      "Missing bank account details for bank transfer export."
    );
  });

  it("blocks payroll finalization when PF config is missing or net salary goes negative", () => {
    const breakdown = computeSalaryStructureBreakdown({
      annualCtc: 600000,
      components: STANDARD_COMPONENTS,
    });

    const result = calculateEmployeeMonthlyPayroll({
      employeeId: "emp-err",
      employeeCode: "EMP003",
      calculationMethod: "CALENDAR_DAYS",
      calendarDays: 30,
      fixedPayableDays: 30,
      standardWorkingDays: 22,
      presentDays: 2,
      absentDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 28,
      halfDays: 0,
      weeklyOffDays: 0,
      holidayDays: 0,
      approvedOvertimeMinutes: 0,
      componentLines: breakdown.lines,
      approvedBonuses: [],
      approvedIncentives: [],
      activeAdvanceRecovery: 50000,
      activeLoanRecovery: 0,
      statutoryProfile: {
        pfApplicable: true,
        esiApplicable: false,
        ptApplicable: false,
        tdsApplicable: false,
        workState: null,
        taxRegime: "NEW_REGIME",
        annualExemptions: 0,
        hasBankDetails: true,
      },
      statutoryConfigs: {},
      remainingMonthsInFy: 6,
    });

    expect(result.errors).toContain(
      "Missing active Provident Fund (PF) statutory configuration."
    );
    expect(result.errors.some((e) => e.includes("Net payable salary is negative"))).toBe(
      true
    );
  });

  it("enforces strict salary and payroll RBAC isolation across ADMIN, MANAGER, EMPLOYEE", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.PAYROLL_SALARY_MANAGE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.PAYROLL_FINALIZE)).toBe(true);
    expect(hasPermission("ADMIN", PERMISSIONS.PAYROLL_STATUTORY_MANAGE)).toBe(true);

    // Managers cannot inspect company salary structures, process payroll, or read other salaries
    expect(hasPermission("MANAGER", PERMISSIONS.PAYROLL_SELF)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.PAYROLL_INCENTIVE_APPROVE)).toBe(
      true
    );
    expect(hasPermission("MANAGER", PERMISSIONS.PAYROLL_SALARY_READ)).toBe(false);
    expect(hasPermission("MANAGER", PERMISSIONS.PAYROLL_PROCESS)).toBe(false);
    expect(hasPermission("MANAGER", PERMISSIONS.PAYROLL_FINALIZE)).toBe(false);

    // Employees only access their own payroll resources
    expect(hasPermission("EMPLOYEE", PERMISSIONS.PAYROLL_SELF)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.PAYROLL_SALARY_READ)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.PAYROLL_INCENTIVE_APPROVE)).toBe(
      false
    );
    expect(hasPermission("EMPLOYEE", PERMISSIONS.PAYROLL_PROCESS)).toBe(false);
  });
});
