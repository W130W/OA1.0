import { nanoid } from "nanoid";
import bcrypt from "bcryptjs";
import { getDb } from "./db.js";
import type { Department } from "./db.js";

function nowIso() {
  return new Date().toISOString();
}

export async function ensureSeedData() {
  const db = await getDb();
  await db.read();

  if (db.data!.departments.length > 0 || db.data!.employees.length > 0) {
    let changed = false;
    if (!(db.data! as { companyLicenseBorrows?: unknown }).companyLicenseBorrows) {
      (db.data! as { companyLicenseBorrows: unknown[] }).companyLicenseBorrows = [];
      changed = true;
    }
    for (const e of db.data!.employees) {
      if (!(e as { role?: unknown }).role) {
        (e as { role: string }).role = "employee";
        changed = true;
      }
      if (!(e as { passwordHash?: unknown }).passwordHash) {
        (e as { passwordHash: string }).passwordHash = bcrypt.hashSync("123456", 10);
        changed = true;
      }
    }
    if (changed) await db.write();
    return;
  }

  const createdAt = nowIso();

  const deptNames = ["综合部", "财务部", "领导", "市场部", "人事部"];
  const departments: Department[] = deptNames.map((name) => ({
    id: nanoid(),
    name,
    approverEmployeeId: undefined
  }));

  const admin = {
    id: nanoid(),
    empNo: "A0001",
    name: "管理员",
    role: "admin" as const,
    passwordHash: bcrypt.hashSync("123456", 10),
    rosterStatus: "在册" as const,
    postStatus: "在岗" as const,
    isRehire: false,
    idCard: "",
    gender: "未知" as const,
    ethnicity: "",
    maritalStatus: "",
    politicalStatus: "",
    mobile: "",
    joinDate: "",
    education: "",
    major: "",
    departmentId: departments[0]?.id,
    jobTitle: "系统管理员",
    position: "",
    createdAt,
    updatedAt: createdAt
  };

  for (const d of departments) d.approverEmployeeId = admin.id;

  db.data!.departments = departments;
  db.data!.employees = [admin];

  db.data!.workflowDefinitions = [
    {
      code: "BID_APPLICATION",
      name: "投标申请审批",
      steps: [
        { name: "市场部审批", departmentId: departments.find((d) => d.name === "市场部")?.id },
        { name: "财务部审批", departmentId: departments.find((d) => d.name === "财务部")?.id },
        { name: "领导审批", departmentId: departments.find((d) => d.name === "领导")?.id }
      ],
      createdAt
    },
    {
      code: "LICENSE_BORROW",
      name: "证照借出审批",
      steps: [
        { name: "综合部审批", departmentId: departments.find((d) => d.name === "综合部")?.id },
        { name: "领导审批", departmentId: departments.find((d) => d.name === "领导")?.id }
      ],
      createdAt
    },
    {
      code: "EXPENSE_REIMBURSE",
      name: "费用报销审批",
      steps: [
        { name: "综合部审批", departmentId: departments.find((d) => d.name === "综合部")?.id },
        { name: "财务部审批", departmentId: departments.find((d) => d.name === "财务部")?.id },
        { name: "领导审批", departmentId: departments.find((d) => d.name === "领导")?.id }
      ],
      createdAt
    }
  ];

  await db.write();
}
