import cors from "cors";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { nanoid } from "nanoid";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { z } from "zod";
import { getDb, storageDir } from "./db.js";
import {
  announcementSchema,
  bidSchema,
  companyLicenseSchema,
  employeeCertificateSchema,
  employeeChangeSchema,
  employeeSchema,
  employeeUpdateSchema,
  projectSchema,
  projectUpdateSchema,
  workflowDecisionSchema,
  workflowStartSchema
} from "./schemas.js";
import { ensureSeedData } from "./seed.js";
import { sendAnnouncement } from "./services/messages.js";
import { decideTask, getWorkflowTracking, startWorkflow } from "./services/workflow.js";

function nowIso() {
  return new Date().toISOString();
}

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function currentMonthKey() {
  return monthKey(new Date());
}

function parseBody<T>(schema: z.ZodSchema<T>, body: unknown): T {
  const res = schema.safeParse(body);
  if (!res.success) {
    const msg = res.error.issues.map((i) => i.message).join("; ");
    throw new Error(msg || "参数错误");
  }
  return res.data;
}

type AuthPayload = {
  employeeId: string;
  role: "admin" | "boss" | "manager" | "hr" | "employee";
};

function jwtSecret() {
  return process.env.OA_JWT_SECRET || "dev-secret-change-me";
}

function signToken(payload: AuthPayload) {
  return jwt.sign(payload, jwtSecret(), { expiresIn: "12h" });
}

function getAuth(req: express.Request): AuthPayload | null {
  const raw = req.headers.authorization || "";
  const m = raw.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  try {
    return jwt.verify(m[1], jwtSecret()) as AuthPayload;
  } catch {
    return null;
  }
}

function publicEmployee(e: { [k: string]: unknown }) {
  const { passwordHash: _passwordHash, ...rest } = e as { passwordHash?: unknown };
  return rest;
}

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

async function main() {
  await ensureSeedData();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "10mb" }));

  app.get("/api/health", (_, res) => res.json({ ok: true }));

  app.use("/storage", express.static(storageDir));

  app.post("/api/auth/login", async (req, res) => {
    const schema = z.object({
      empNo: z.string().optional(),
      mobile: z.string().optional(),
      password: z.string().min(1)
    });
    const body = parseBody(schema, req.body);
    const db = await getDb();
    await db.read();

    const emp = db.data!.employees.find((e) => {
      if (body.empNo) return e.empNo === body.empNo;
      if (body.mobile) return e.mobile === body.mobile;
      return false;
    });

    if (!emp) throw new Error("账号或密码错误");
    if (!bcrypt.compareSync(body.password, emp.passwordHash)) throw new Error("账号或密码错误");
    const token = signToken({ employeeId: emp.id, role: emp.role });
    res.json({ token, user: publicEmployee(emp) });
  });

  app.post("/api/auth/register", async (req, res) => {
    const schema = z.object({
      name: z.string().min(1),
      mobile: z.string().min(11),
      idCard: z.string().min(15),
      password: z.string().min(6)
    });
    const body = parseBody(schema, req.body);
    const db = await getDb();
    await db.read();

    if (db.data!.employees.some((e) => e.mobile === body.mobile)) {
      throw new Error("该手机号已注册");
    }

    if (db.data!.employees.some((e) => e.idCard === body.idCard)) {
      throw new Error("该身份证号已注册");
    }

    // 为新注册用户生成一个临时的工号，或者使用手机号作为工号
    const empNo = `U${body.mobile.slice(-6)}${nanoid(2).toUpperCase()}`;
    const t = nowIso();

    const employee = {
      id: nanoid(),
      empNo,
      name: body.name,
      mobile: body.mobile,
      idCard: body.idCard,
      role: "employee" as const,
      rosterStatus: "在册" as const,
      postStatus: "在岗" as const,
      isRehire: false,
      passwordHash: bcrypt.hashSync(body.password, 10),
      createdAt: t,
      updatedAt: t
    };

    db.data!.employees.push(employee);
    db.data!.employeeChanges.push({
      id: nanoid(),
      employeeId: employee.id,
      type: "入职",
      effectiveDate: t.slice(0, 10),
      detail: { remark: "用户自助注册" },
      createdAt: t
    });

    await db.write();
    const token = signToken({ employeeId: employee.id, role: employee.role });
    res.json({ token, user: publicEmployee(employee) });
  });

  app.use((req, res, next) => {
    if (!req.path.startsWith("/api/")) return next();
    if (req.path === "/api/health") return next();
    if (req.path === "/api/auth/login") return next();
    if (req.path === "/api/auth/register") return next();
    if (req.path.match(/^\/api\/projects\/[^/]+\/attachments\/mobile$/)) return next();

    const auth = getAuth(req);
    if (!auth) return res.status(401).json({ error: "未登录" });
    res.locals.auth = auth;

    if (auth.role === "admin") {
      const p = req.path;
      const allow =
        req.method === "OPTIONS" ||
        (req.method === "GET" &&
          (p === "/api/auth/me" ||
            p === "/api/employees" ||
            p === "/api/certificates/employees" ||
            p === "/api/licenses/company")) ||
        (req.method === "PUT" && /^\/api\/employees\/[^/]+$/.test(p));
      if (!allow) return res.status(403).json({ error: "管理员端仅保留账号管理功能" });
    }
    return next();
  });

  app.get("/api/auth/me", async (_req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const emp = db.data!.employees.find((e) => e.id === auth.employeeId);
    if (!emp) throw new Error("人员不存在");
    res.json({ user: publicEmployee(emp) });
  });

  app.get("/api/my/certificates", async (_req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const items = db.data!.employeeCertificates.filter((c) => c.employeeId === auth.employeeId);
    res.json(items);
  });

  app.get("/api/my/projects", async (_req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const items = db.data!.projects.filter((p) => 
      p.participantIds?.includes(auth.employeeId) || p.projectManager === auth.employeeId
    );
    res.json(items);
  });

  app.get("/api/my/bids", async (_req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const items = db.data!.bids.filter((b) => b.requesterId === auth.employeeId);
    res.json(items);
  });

  app.post("/api/my/certificates", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const body = parseBody(employeeCertificateSchema, req.body);
    const db = await getDb();
    await db.read();
    
    const t = nowIso();
    const item = {
      ...body,
      id: nanoid(),
      employeeId: auth.employeeId,
      createdAt: t,
      updatedAt: t
    };
    
    db.data!.employeeCertificates.push(item as any);
    await db.write();
    res.json(item);
  });

  app.post("/api/upload", upload.single("file"), async (req, res) => {
    if (!req.file) throw new Error("未上传文件");
    
    const ext = path.extname(req.file.originalname).toLowerCase();
    const allowed = [".jpg", ".jpeg", ".png", ".pdf"];
    if (!allowed.includes(ext)) {
      throw new Error("仅支持 JPG, PNG, PDF 格式");
    }

    if (req.file.size > 2 * 1024 * 1024) {
      throw new Error("文件大小不能超过 2MB");
    }

    const filename = `${nanoid()}${ext}`;
    const filePath = path.join(storageDir, filename);
    fs.writeFileSync(filePath, req.file.buffer);

    res.json({
      id: nanoid(),
      name: req.file.originalname,
      url: `/storage/${filename}`,
      size: req.file.size,
      type: req.file.mimetype,
      uploadedAt: nowIso()
    });
  });

  app.use((req, res, next) => {
    if (!req.path.startsWith("/api/")) return next();
    const banned = [
      /^\/api\/alerts(\/|$)/,
      /^\/api\/mobile-upload(\/|$)/
    ];
    if (banned.some((r) => r.test(req.path))) {
      return res.status(404).json({ error: "功能已移除" });
    }
    return next();
  });

  app.get("/api/departments", async (_, res) => {
    const db = await getDb();
    await db.read();
    res.json(db.data!.departments);
  });

  app.post("/api/departments", async (req, res) => {
    const schema = z.object({ name: z.string().min(1), approverEmployeeId: z.string().optional() });
    const body = parseBody(schema, req.body);

    const db = await getDb();
    await db.read();
    const dept = { id: nanoid(), name: body.name, approverEmployeeId: body.approverEmployeeId };
    db.data!.departments.push(dept);
    await db.write();
    res.json(dept);
  });

  app.get("/api/employees", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const { rosterStatus, postStatus, isRehire, departmentId, q } = req.query;

    let items = [...db.data!.employees];
    if (auth.role !== "admin") items = items.filter((e) => e.role !== "admin");
    if (typeof rosterStatus === "string") items = items.filter((e) => e.rosterStatus === rosterStatus);
    if (typeof postStatus === "string") items = items.filter((e) => e.postStatus === postStatus);
    if (typeof isRehire === "string") items = items.filter((e) => String(e.isRehire) === isRehire);
    if (typeof departmentId === "string") items = items.filter((e) => e.departmentId === departmentId);
    if (typeof q === "string" && q.trim()) {
      const kw = q.trim();
      const deptMap = new Map(db.data!.departments.map((d) => [d.id, d.name]));
      items = items.filter((e) => {
        const deptName = e.departmentId ? deptMap.get(e.departmentId) || "" : "";
        return e.empNo.includes(kw) || e.name.includes(kw) || (e.mobile || "").includes(kw) || deptName.includes(kw);
      });
    }

    res.json(items.sort((a, b) => a.empNo.localeCompare(b.empNo)).map(publicEmployee));
  });

  app.post("/api/employees", async (req, res) => {
    const body = parseBody(employeeSchema, req.body);
    const db = await getDb();
    await db.read();
    if (db.data!.employees.some((e) => e.empNo === body.empNo)) throw new Error("工号已存在");
    const t = nowIso();
    const { password, ...rest } = body;
    const employee = {
      id: nanoid(),
      ...rest,
      passwordHash: bcrypt.hashSync(password || "123456", 10),
      createdAt: t,
      updatedAt: t
    };
    db.data!.employees.push(employee);
    db.data!.employeeChanges.push({
      id: nanoid(),
      employeeId: employee.id,
      type: "入职",
      effectiveDate: body.joinDate || t.slice(0, 10),
      detail: {},
      createdAt: t
    });
    await db.write();
    res.json(publicEmployee(employee));
  });

  app.put("/api/employees/:id", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "admin" && auth.role !== "boss" && auth.role !== "hr" && auth.employeeId !== req.params.id) {
      return res.status(403).json({ error: "无权限修改其他人的信息" });
    }

    const body = parseBody(employeeUpdateSchema, req.body);
    const db = await getDb();
    await db.read();
    const emp = db.data!.employees.find((e) => e.id === req.params.id);
    if (!emp) throw new Error("人员不存在");

    // 普通员工（非人事、老板、管理员）只能修改部分个人扩展信息
    if (auth.role !== "admin" && auth.role !== "boss" && auth.role !== "hr") {
      const allowedFields = ["gender", "ethnicity", "maritalStatus", "politicalStatus", "education", "major", "mobile", "password"];
      for (const key of Object.keys(body)) {
        if (!allowedFields.includes(key)) {
          delete (body as Record<string, unknown>)[key];
        }
      }
    }

    const next: Record<string, unknown> = { ...body };
    if (typeof next.password === "string" && next.password) {
      emp.passwordHash = bcrypt.hashSync(next.password, 10);
    }
    delete next.password;
    Object.assign(emp, next, { updatedAt: nowIso() });
    await db.write();
    res.json(publicEmployee(emp));
  });

  app.delete("/api/employees/:id", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "hr" && auth.role !== "boss") return res.status(403).json({ error: "无权限" });
    if (auth.employeeId === req.params.id) throw new Error("不能删除当前登录账号");

    const db = await getDb();
    await db.read();

    const emp = db.data!.employees.find((e) => e.id === req.params.id);
    if (!emp) throw new Error("人员不存在");
    if (emp.role === "admin") throw new Error("不能删除管理员账号");

    db.data!.employees = db.data!.employees.filter((e) => e.id !== req.params.id);
    db.data!.employeeCertificates = db.data!.employeeCertificates.filter((c) => c.employeeId !== req.params.id);
    db.data!.employeeChanges = db.data!.employeeChanges.filter((c) => c.employeeId !== req.params.id);

    for (const d of db.data!.departments) {
      if (d.approverEmployeeId === req.params.id) d.approverEmployeeId = undefined;
    }

    await db.write();
    res.json({ ok: true });
  });

  app.get("/api/employees/:id/certificates", async (req, res) => {
    const db = await getDb();
    await db.read();
    const items = db.data!.employeeCertificates.filter((c) => c.employeeId === req.params.id);
    res.json(items);
  });

  app.post("/api/employees/:id/certificates", async (req, res) => {
    const body = parseBody(employeeCertificateSchema, req.body);
    const db = await getDb();
    await db.read();
    const emp = db.data!.employees.find((e) => e.id === req.params.id);
    if (!emp) throw new Error("人员不存在");
    const cert = { id: nanoid(), employeeId: emp.id, ...body, createdAt: nowIso() };
    db.data!.employeeCertificates.push(cert);
    await db.write();
    res.json(cert);
  });

  app.get("/api/certificates/employees", async (req, res) => {
    const db = await getDb();
    await db.read();
    const { category, type } = req.query;
    let items = [...db.data!.employeeCertificates];
    if (typeof category === "string") items = items.filter((c) => c.category === category);
    if (typeof type === "string") items = items.filter((c) => c.type === type);
    const empMap = new Map(db.data!.employees.map((e) => [e.id, e]));
    res.json(
      items.map((c) => ({
        ...c,
        employeeName: empMap.get(c.employeeId)?.name,
        empNo: empMap.get(c.employeeId)?.empNo,
        departmentId: empMap.get(c.employeeId)?.departmentId
      }))
    );
  });

  app.post("/api/employees/:id/changes", async (req, res) => {
    const body = parseBody(employeeChangeSchema, req.body);
    const db = await getDb();
    await db.read();
    const emp = db.data!.employees.find((e) => e.id === req.params.id);
    if (!emp) throw new Error("人员不存在");
    const t = nowIso();

    db.data!.employeeChanges.push({
      id: nanoid(),
      employeeId: emp.id,
      type: body.type,
      effectiveDate: body.effectiveDate,
      detail: body.detail,
      createdAt: t
    });

    if (body.type === "离职") {
      emp.rosterStatus = "离职";
      emp.postStatus = null;
    } else if (body.type === "退休") {
      emp.rosterStatus = "退休";
      emp.postStatus = null;
    } else if (body.type === "返聘") {
      emp.rosterStatus = "在册";
      emp.postStatus = emp.postStatus || "在岗";
      emp.isRehire = true;
    } else if (body.type === "入职") {
      emp.rosterStatus = "在册";
      emp.postStatus = emp.postStatus || "在岗";
      emp.isRehire = false;
      emp.joinDate = body.effectiveDate;
    }

    emp.updatedAt = t;
    await db.write();
    res.json({ ok: true });
  });

  app.get("/api/employee-changes", async (req, res) => {
    const db = await getDb();
    await db.read();
    const { employeeId, type } = req.query;
    let items = [...db.data!.employeeChanges];
    if (typeof employeeId === "string") items = items.filter((c) => c.employeeId === employeeId);
    if (typeof type === "string") items = items.filter((c) => c.type === type);
    res.json(items.sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate)));
  });

  app.get("/api/hr/overview", async (_, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "hr" && auth.role !== "boss") return res.status(403).json({ error: "无权限" });
    const db = await getDb();
    await db.read();
    const month = currentMonthKey();

    const employees = db.data!.employees.filter((e) => e.role !== "admin");
    const inRoster = employees.filter((e) => e.rosterStatus === "在册");
    const onPost = inRoster.filter((e) => e.postStatus === "在岗");
    const waiting = inRoster.filter((e) => e.postStatus === "待岗");
    const rehire = inRoster.filter((e) => e.isRehire);

    const monthChanges = db.data!.employeeChanges.filter((c) => {
      const dt = new Date(c.effectiveDate);
      if (Number.isNaN(dt.getTime())) return false;
      return monthKey(dt) === month;
    });

    const countOf = (type: string) => monthChanges.filter((c) => c.type === type).length;

    res.json({
      inRoster: inRoster.length,
      onPost: onPost.length,
      waiting: waiting.length,
      rehire: rehire.length,
      thisMonthHire: countOf("入职"),
      thisMonthRegular: countOf("转正"),
      thisMonthLeave: countOf("离职"),
      thisMonthRetire: countOf("退休"),
      thisMonthTransfer: countOf("内部调动")
    });
  });

  app.get("/api/hr/overview/charts", async (_, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "hr" && auth.role !== "boss") return res.status(403).json({ error: "无权限" });
    const db = await getDb();
    await db.read();

    const inRoster = db.data!.employees.filter((e) => e.role !== "admin" && e.rosterStatus === "在册");
    const postStatusCounts = [
      { name: "在岗", count: inRoster.filter((e) => e.postStatus === "在岗").length },
      { name: "待岗", count: inRoster.filter((e) => e.postStatus === "待岗").length },
      { name: "未设置", count: inRoster.filter((e) => !e.postStatus).length }
    ];

    const deptMap = new Map(db.data!.departments.map((d) => [d.id, d.name]));
    const deptCountMap = new Map<string, number>();
    for (const e of inRoster) {
      const name = e.departmentId ? deptMap.get(e.departmentId) || "未分配部门" : "未分配部门";
      deptCountMap.set(name, (deptCountMap.get(name) || 0) + 1);
    }
    const departmentCounts = Array.from(deptCountMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const types = ["入职", "离职", "转正", "内部调动"] as const;
    const months: string[] = [];
    const d = new Date();
    d.setDate(1);
    for (let i = 5; i >= 0; i -= 1) {
      const x = new Date(d);
      x.setMonth(d.getMonth() - i);
      months.push(monthKey(x));
    }

    const monthChangeMap = new Map<string, Record<string, number>>();
    for (const m of months) monthChangeMap.set(m, Object.fromEntries(types.map((t) => [t, 0])));
    for (const c of db.data!.employeeChanges) {
      const dt = new Date(c.effectiveDate);
      if (Number.isNaN(dt.getTime())) continue;
      const mk = monthKey(dt);
      const rec = monthChangeMap.get(mk);
      if (!rec) continue;
      if (types.includes(c.type as (typeof types)[number])) rec[c.type] = (rec[c.type] || 0) + 1;
    }

    const monthlyTrend = months.map((m) => ({ month: m, ...monthChangeMap.get(m) }));

    res.json({ postStatusCounts, departmentCounts, monthlyTrend });
  });

  app.get("/api/hr/overview/drill", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "hr" && auth.role !== "boss") return res.status(403).json({ error: "无权限" });

    const db = await getDb();
    await db.read();

    const month = typeof req.query.month === "string" && req.query.month ? req.query.month : currentMonthKey();
    const changeType = typeof req.query.changeType === "string" && req.query.changeType ? req.query.changeType : "";
    const rosterStatus = typeof req.query.rosterStatus === "string" && req.query.rosterStatus ? req.query.rosterStatus : "";
    const postStatus = typeof req.query.postStatus === "string" && req.query.postStatus ? req.query.postStatus : "";
    const isRehire = typeof req.query.isRehire === "string" && req.query.isRehire ? req.query.isRehire : "";

    let items = db.data!.employees.filter((e) => e.role !== "admin");
    if (rosterStatus) items = items.filter((e) => e.rosterStatus === rosterStatus);
    if (postStatus) items = items.filter((e) => e.postStatus === postStatus);
    if (isRehire) items = items.filter((e) => String(e.isRehire) === isRehire);

    if (changeType) {
      const ids = new Set(
        db.data!.employeeChanges
          .filter((c) => c.type === changeType)
          .filter((c) => {
            const dt = new Date(c.effectiveDate);
            if (Number.isNaN(dt.getTime())) return false;
            return monthKey(dt) === month;
          })
          .map((c) => c.employeeId)
      );
      items = items.filter((e) => ids.has(e.id));
    }

    res.json(items.sort((a, b) => a.empNo.localeCompare(b.empNo)).map(publicEmployee));
  });

  app.get("/api/alerts/summary", async (_req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();

    const unreadMessages = db.data!.messages.filter((m) => m.recipientEmployeeId === auth.employeeId && !m.isRead)
      .length;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const soon = new Date(today);
    soon.setDate(soon.getDate() + 30);

    const parseDate = (s?: string) => {
      if (!s) return null;
      const dt = new Date(s);
      if (Number.isNaN(dt.getTime())) return null;
      dt.setHours(0, 0, 0, 0);
      return dt;
    };

    const expiringCompanyLicenses = db.data!.companyLicenses.filter((l) => {
      const dt = parseDate(l.expireDate);
      if (!dt) return false;
      return dt.getTime() >= today.getTime() && dt.getTime() <= soon.getTime();
    }).length;

    const expiringEmployeeCertificates = db.data!.employeeCertificates.filter((c) => {
      const dt = parseDate(c.expireDate);
      if (!dt) return false;
      return dt.getTime() >= today.getTime() && dt.getTime() <= soon.getTime();
    }).length;

    res.json({ unreadMessages, expiringCompanyLicenses, expiringEmployeeCertificates });
  });

  app.get("/api/projects", async (req, res) => {
    const db = await getDb();
    await db.read();
    const { q } = req.query;
    let items = [...db.data!.projects];
    if (typeof q === "string" && q.trim()) {
      const kw = q.trim();
      items = items.filter((p) => p.name.includes(kw) || (p.ownerUnit || "").includes(kw));
    }
    res.json(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  });

  app.post("/api/projects", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "hr" && auth.role !== "boss") return res.status(403).json({ error: "无权限" });
    const body = parseBody(projectSchema, req.body);
    const db = await getDb();
    await db.read();
    const t = nowIso();

    if (typeof body.projectManager === "string" && body.projectManager) {
      const emp = db.data!.employees.find((e) => e.id === body.projectManager);
      if (!emp) throw new Error("项目经理不存在");
      if (emp.role === "admin" || emp.role === "boss" || emp.role === "hr") throw new Error("不能任命该人员为项目经理");
      if (emp.role !== "manager") {
        emp.role = "manager";
        emp.updatedAt = t;
      }

      const participants = Array.isArray(body.participantIds) ? body.participantIds : [];
      body.participantIds = Array.from(new Set([...participants, body.projectManager]));
    }

    const project = {
      id: nanoid(),
      ...body,
      createdAt: t,
      updatedAt: t
    };
    db.data!.projects.push(project);
    await db.write();
    res.json(project);
  });

  app.get("/api/projects/:id", async (req, res) => {
    const db = await getDb();
    await db.read();
    const project = db.data!.projects.find((p) => p.id === req.params.id);
    if (!project) throw new Error("项目不存在");
    res.json(project);
  });

  app.put("/api/projects/:id", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const body = parseBody(projectUpdateSchema, req.body);
    const db = await getDb();
    await db.read();
    const project = db.data!.projects.find((p) => p.id === req.params.id);
    if (!project) throw new Error("项目不存在");
    if (auth.role !== "hr" && auth.role !== "boss") {
      const allow = auth.role === "manager" && project.projectManager === auth.employeeId;
      if (!allow) return res.status(403).json({ error: "无权限" });
    }

    if (typeof body.projectManager === "string" && body.projectManager) {
      const emp = db.data!.employees.find((e) => e.id === body.projectManager);
      if (!emp) throw new Error("项目经理不存在");
      if (emp.role === "admin" || emp.role === "boss" || emp.role === "hr") throw new Error("不能任命该人员为项目经理");
      if (emp.role !== "manager") {
        emp.role = "manager";
        emp.updatedAt = nowIso();
      }

      const existingParticipants = Array.isArray(project.participantIds) ? project.participantIds : [];
      const nextParticipants = Array.isArray(body.participantIds) ? body.participantIds : existingParticipants;
      body.participantIds = Array.from(new Set([...nextParticipants, body.projectManager]));
    }

    Object.assign(project, body, { updatedAt: nowIso() });
    await db.write();
    res.json(project);
  });

  app.get("/api/projects/:id/attachments", async (req, res) => {
    const db = await getDb();
    await db.read();
    const items = db.data!.projectAttachments.filter((a) => a.projectId === req.params.id);
    res.json(items.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)));
  });

  async function saveProjectAttachment(params: {
    projectId: string;
    file: Express.Multer.File;
    source: "PC" | "手机";
    uploadedByEmployeeId?: string;
  }) {
    const db = await getDb();
    await db.read();

    const project = db.data!.projects.find((p) => p.id === params.projectId);
    if (!project) throw new Error("项目不存在");

    const ext = path.extname(params.file.originalname) || "";
    const filename = `${nanoid()}${ext}`;
    const projectDir = path.join(storageDir, "attachments", "projects", params.projectId);
    fs.mkdirSync(projectDir, { recursive: true });
    const absPath = path.join(projectDir, filename);
    fs.writeFileSync(absPath, params.file.buffer);

    const relPath = path.relative(storageDir, absPath).replaceAll("\\", "/");
    const uploadedAt = nowIso();
    const attachment = {
      id: nanoid(),
      projectId: params.projectId,
      originalName: params.file.originalname,
      filename,
      mime: params.file.mimetype,
      size: params.file.size,
      path: relPath,
      source: params.source,
      uploadedByEmployeeId: params.uploadedByEmployeeId,
      uploadedAt
    };
    db.data!.projectAttachments.push(attachment);
    await db.write();
    return attachment;
  }

  app.post("/api/projects/:id/attachments", upload.single("file"), async (req, res) => {
    if (!req.file) throw new Error("请上传附件");
    const auth = res.locals.auth as AuthPayload;
    const uploadedByEmployeeId =
      typeof req.body.uploadedByEmployeeId === "string" ? req.body.uploadedByEmployeeId : auth.employeeId;
    const attachment = await saveProjectAttachment({
      projectId: String(req.params.id),
      file: req.file,
      source: "PC",
      uploadedByEmployeeId
    });
    res.json(attachment);
  });

  app.get("/api/projects/:id/attachments/qr", async (req, res) => {
    const db = await getDb();
    await db.read();
    const project = db.data!.projects.find((p) => p.id === req.params.id);
    if (!project) throw new Error("项目不存在");

    const token = nanoid(32);
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    db.data!.uploadTokens.push({ token, projectId: project.id, expiresAt, createdAt: nowIso() });
    await db.write();

    const baseUrl = typeof req.query.baseUrl === "string" ? req.query.baseUrl : "";
    const url = baseUrl
      ? `${baseUrl.replace(/\/$/, "")}/mobile-upload?projectId=${project.id}&token=${token}`
      : `mobile-upload?projectId=${project.id}&token=${token}`;

    const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 280 });
    res.json({ token, expiresAt, url, qrDataUrl: dataUrl });
  });

  app.post("/api/projects/:id/attachments/mobile", upload.single("file"), async (req, res) => {
    const token = typeof req.query.token === "string" ? req.query.token : "";
    if (!token) throw new Error("缺少token");
    if (!req.file) throw new Error("请上传附件");

    const db = await getDb();
    await db.read();
    const rec = db.data!.uploadTokens.find((t) => t.token === token);
    if (!rec) throw new Error("token无效");
    if (rec.projectId !== req.params.id) throw new Error("token与项目不匹配");
    if (new Date(rec.expiresAt).getTime() < Date.now()) throw new Error("token已过期");

    const uploadedByEmployeeId = typeof req.body.uploadedByEmployeeId === "string" ? req.body.uploadedByEmployeeId : undefined;
    const attachment = await saveProjectAttachment({
      projectId: String(req.params.id),
      file: req.file,
      source: "手机",
      uploadedByEmployeeId
    });

    res.json(attachment);
  });

  app.get("/api/licenses/company", async (_, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "boss" && auth.role !== "manager") return res.status(403).json({ error: "无权限" });
    const db = await getDb();
    await db.read();
    res.json(db.data!.companyLicenses.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  });

  app.post("/api/licenses/company", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "boss") return res.status(403).json({ error: "无权限" });
    const body = parseBody(companyLicenseSchema, req.body);
    const db = await getDb();
    await db.read();
    const t = nowIso();
    const lic = { id: nanoid(), ...body, createdAt: t, updatedAt: t };
    db.data!.companyLicenses.push(lic);
    await db.write();
    res.json(lic);
  });

  app.put("/api/licenses/company/:id", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "boss") return res.status(403).json({ error: "无权限" });
    const body = parseBody(companyLicenseSchema.partial(), req.body);
    const db = await getDb();
    await db.read();
    const lic = db.data!.companyLicenses.find((l) => l.id === req.params.id);
    if (!lic) throw new Error("证照不存在");
    Object.assign(lic, body, { updatedAt: nowIso() });
    await db.write();
    res.json(lic);
  });

  app.get("/api/licenses/company/borrows", async (req, res) => {
    const db = await getDb();
    await db.read();
    const { licenseId, status } = req.query;
    let items = [...db.data!.companyLicenseBorrows];
    if (typeof licenseId === "string") items = items.filter((b) => b.licenseId === licenseId);
    if (typeof status === "string") items = items.filter((b) => b.status === status);
    const licMap = new Map(db.data!.companyLicenses.map((l) => [l.id, l]));
    const empMap = new Map(db.data!.employees.map((e) => [e.id, e]));
    res.json(
      items
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((b) => ({
          ...b,
          licenseName: licMap.get(b.licenseId)?.name,
          licenseType: licMap.get(b.licenseId)?.type,
          borrowerName: empMap.get(b.borrowerEmployeeId)?.name,
          borrowerEmpNo: empMap.get(b.borrowerEmployeeId)?.empNo
        }))
    );
  });

  app.post("/api/licenses/company/:id/borrow", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const schema = z.object({
      purpose: z.string().min(1),
      borrowUnit: z.string().optional(),
      expectedReturnDate: z.string().optional(),
      remark: z.string().optional()
    });
    const body = parseBody(schema, req.body);

    const db = await getDb();
    await db.read();
    const lic = db.data!.companyLicenses.find((l) => l.id === req.params.id);
    if (!lic) throw new Error("证照不存在");

    const t = nowIso();
    const borrow = {
      id: nanoid(),
      licenseId: lic.id,
      purpose: body.purpose,
      borrowerEmployeeId: auth.employeeId,
      borrowUnit: body.borrowUnit,
      expectedReturnDate: body.expectedReturnDate,
      status: "审批中" as const,
      remark: body.remark,
      workflowInstanceId: undefined as string | undefined,
      createdAt: t,
      updatedAt: t
    };
    db.data!.companyLicenseBorrows.push(borrow);
    await db.write();

    const instance = await startWorkflow({
      definitionCode: "LICENSE_BORROW",
      businessType: "证照借出",
      businessId: borrow.id,
      title: `证照借出申请：${lic.name}`,
      requesterEmployeeId: auth.employeeId
    });

    await db.read();
    const rec = db.data!.companyLicenseBorrows.find((b) => b.id === borrow.id);
    if (rec) {
      rec.workflowInstanceId = instance.id;
      rec.updatedAt = nowIso();
      await db.write();
    }

    res.json({ ...borrow, workflowInstanceId: instance.id });
  });

  app.post("/api/licenses/company/borrows/:id/return", async (req, res) => {
    const schema = z.object({ remark: z.string().optional() });
    const body = parseBody(schema, req.body);
    const db = await getDb();
    await db.read();
    const borrow = db.data!.companyLicenseBorrows.find((b) => b.id === req.params.id);
    if (!borrow) throw new Error("借用记录不存在");
    if (borrow.status !== "已通过") throw new Error("当前记录不可归还");
    borrow.status = "已归还";
    borrow.remark = body.remark || borrow.remark;
    borrow.returnedAt = nowIso();
    borrow.updatedAt = borrow.returnedAt;
    await db.write();
    res.json(borrow);
  });

  app.get("/api/bids", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "boss" && auth.role !== "hr" && auth.role !== "manager") {
      return res.status(403).json({ error: "无权限" });
    }
    const db = await getDb();
    await db.read();

    const { projectId } = req.query;
    const allowedProjectIds =
      auth.role === "manager"
        ? new Set(db.data!.projects.filter((p) => p.projectManager === auth.employeeId).map((p) => p.id))
        : null;

    let items = [...db.data!.bids];
    if (typeof projectId === "string" && projectId) items = items.filter((b) => b.projectId === projectId);
    if (allowedProjectIds) items = items.filter((b) => (b.projectId ? allowedProjectIds.has(b.projectId) : false));

    res.json(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  });

  app.post("/api/bids", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "boss" && auth.role !== "hr" && auth.role !== "manager") {
      return res.status(403).json({ error: "无权限" });
    }
    const body = parseBody(bidSchema, req.body);
    if (typeof body.workflowInstanceId === "string") delete (body as Record<string, unknown>).workflowInstanceId;
    const db = await getDb();
    await db.read();
    if (auth.role === "manager") {
      if (!body.projectId) throw new Error("请选择项目");
      const project = db.data!.projects.find((p) => p.id === body.projectId);
      if (!project) throw new Error("项目不存在");
      if (project.projectManager !== auth.employeeId) return res.status(403).json({ error: "无权限" });
    }
    const t = nowIso();
    const bid = { id: nanoid(), ...body, requesterId: body.requesterId || auth.employeeId, createdAt: t, updatedAt: t };
    db.data!.bids.push(bid);
    await db.write();
    res.json(bid);
  });

  app.put("/api/bids/:id", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "boss" && auth.role !== "hr" && auth.role !== "manager") {
      return res.status(403).json({ error: "无权限" });
    }
    const schema = bidSchema.partial();
    const body = parseBody(schema, req.body);
    if (typeof body.workflowInstanceId === "string") delete (body as Record<string, unknown>).workflowInstanceId;
    const db = await getDb();
    await db.read();
    const bid = db.data!.bids.find((b) => b.id === req.params.id);
    if (!bid) throw new Error("投标记录不存在");
    if (auth.role === "manager") {
      if (!bid.projectId) return res.status(403).json({ error: "无权限" });
      const project = db.data!.projects.find((p) => p.id === bid.projectId);
      if (!project) return res.status(403).json({ error: "无权限" });
      if (project.projectManager !== auth.employeeId) return res.status(403).json({ error: "无权限" });
      if (typeof body.requesterId === "string") delete (body as Record<string, unknown>).requesterId;
    }
    Object.assign(bid, body, { updatedAt: nowIso() });
    await db.write();
    res.json(bid);
  });

  app.post("/api/bids/:id/apply", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "boss" && auth.role !== "hr" && auth.role !== "manager") {
      return res.status(403).json({ error: "无权限" });
    }
    const db = await getDb();
    await db.read();
    const bid = db.data!.bids.find((b) => b.id === req.params.id);
    if (!bid) throw new Error("投标记录不存在");
    if (bid.workflowInstanceId) throw new Error("该投标已发起审批");
    if (!bid.projectId) throw new Error("投标未关联项目");

    if (auth.role === "manager") {
      const project = db.data!.projects.find((p) => p.id === bid.projectId);
      if (!project) throw new Error("项目不存在");
      if (project.projectManager !== auth.employeeId) return res.status(403).json({ error: "无权限" });
    }

    const instance = await startWorkflow({
      definitionCode: "BID_APPLICATION",
      businessType: "投标申请",
      businessId: bid.id,
      title: `投标申请：${bid.name}`,
      requesterEmployeeId: auth.employeeId
    });

    await db.read();
    const rec = db.data!.bids.find((b) => b.id === bid.id);
    if (rec) {
      rec.workflowInstanceId = instance.id;
      rec.updatedAt = nowIso();
      await db.write();
    }

    res.json({ bidId: bid.id, workflowInstanceId: instance.id });
  });

  app.get("/api/workflows/definitions", async (_, res) => {
    const db = await getDb();
    await db.read();
    res.json(db.data!.workflowDefinitions);
  });

  app.get("/api/workflows/instances", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const { status, businessType } = req.query;
    let items = [...db.data!.workflowInstances];

    if (auth.role !== "boss" && auth.role !== "hr") {
      const myId = auth.employeeId;
      const relatedInstanceIds = new Set(
        db.data!.workflowTasks
          .filter((t) => t.assigneeEmployeeId === myId || t.actorEmployeeId === myId)
          .map((t) => t.instanceId)
      );
      items = items.filter((i) => i.requesterEmployeeId === myId || relatedInstanceIds.has(i.id));
    }

    if (typeof status === "string") items = items.filter((i) => i.status === status);
    if (typeof businessType === "string") items = items.filter((i) => i.businessType === businessType);
    res.json(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  });

  app.get("/api/workflows/tasks/my", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const { status } = req.query;
    let tasks = db.data!.workflowTasks.filter((t) => t.assigneeEmployeeId === auth.employeeId);
    if (typeof status === "string" && status) tasks = tasks.filter((t) => t.status === status);

    const instanceMap = new Map(db.data!.workflowInstances.map((i) => [i.id, i]));
    res.json(
      tasks
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((t) => {
          const inst = instanceMap.get(t.instanceId);
          return {
            task: t,
            instance: inst
          };
        })
    );
  });

  app.get("/api/workflows/tasks/:id", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const task = db.data!.workflowTasks.find((t) => t.id === req.params.id);
    if (!task) throw new Error("审批任务不存在");
    if (auth.role !== "boss" && auth.role !== "hr") {
      const allow =
        task.assigneeEmployeeId === auth.employeeId ||
        task.actorEmployeeId === auth.employeeId ||
        db.data!.workflowInstances.find((i) => i.id === task.instanceId)?.requesterEmployeeId === auth.employeeId;
      if (!allow) return res.status(403).json({ error: "无权限" });
    }
    const instance = db.data!.workflowInstances.find((i) => i.id === task.instanceId);
    res.json({ task, instance });
  });

  app.post("/api/workflows/instances", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const body = parseBody(workflowStartSchema, req.body);
    const instance = await startWorkflow({ ...body, requesterEmployeeId: auth.employeeId });
    res.json(instance);
  });

  app.get("/api/workflows/instances/:id/tracking", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const instance = db.data!.workflowInstances.find((i) => i.id === req.params.id);
    if (!instance) throw new Error("审批实例不存在");
    if (auth.role !== "boss" && auth.role !== "hr") {
      const myId = auth.employeeId;
      const allow =
        instance.requesterEmployeeId === myId ||
        db.data!.workflowTasks.some(
          (t) => t.instanceId === instance.id && (t.assigneeEmployeeId === myId || t.actorEmployeeId === myId)
        );
      if (!allow) return res.status(403).json({ error: "无权限" });
    }
    const tracking = await getWorkflowTracking(req.params.id);
    res.json(tracking);
  });

  app.post("/api/workflows/tasks/:id/approve", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const body = parseBody(workflowDecisionSchema, req.body);
    if (body.actorEmployeeId && body.actorEmployeeId !== auth.employeeId) throw new Error("无权限");
    const result = await decideTask({
      taskId: req.params.id,
      action: "approve",
      actorEmployeeId: auth.employeeId,
      comment: body.comment
    });
    res.json(result);
  });

  app.post("/api/workflows/tasks/:id/reject", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const body = parseBody(workflowDecisionSchema, req.body);
    if (body.actorEmployeeId && body.actorEmployeeId !== auth.employeeId) throw new Error("无权限");
    const result = await decideTask({
      taskId: req.params.id,
      action: "reject",
      actorEmployeeId: auth.employeeId,
      comment: body.comment
    });
    res.json(result);
  });

  app.get("/api/messages", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const { recipientEmployeeId, type, isRead } = req.query;
    const requestedRid = typeof recipientEmployeeId === "string" && recipientEmployeeId ? recipientEmployeeId : auth.employeeId;
    const rid =
      requestedRid !== auth.employeeId && auth.role !== "boss" && auth.role !== "hr" ? auth.employeeId : requestedRid;
    let items = [...db.data!.messages];
    items = items.filter((m) => m.recipientEmployeeId === rid);
    if (typeof type === "string") items = items.filter((m) => m.type === type);
    if (typeof isRead === "string" && (isRead === "true" || isRead === "false")) {
      items = items.filter((m) => m.isRead === (isRead === "true"));
    }
    res.json(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  });

  app.post("/api/messages/:id/read", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    const msg = db.data!.messages.find((m) => m.id === req.params.id);
    if (!msg) throw new Error("消息不存在");
    if (msg.recipientEmployeeId !== auth.employeeId) return res.status(403).json({ error: "无权限" });
    msg.isRead = true;
    await db.write();
    res.json(msg);
  });

  app.post("/api/messages/announcements", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    if (auth.role !== "boss" && auth.role !== "hr") return res.status(403).json({ error: "无权限" });
    const body = parseBody(announcementSchema, req.body);
    const result = await sendAnnouncement({ ...body, senderEmployeeId: auth.employeeId });
    res.json(result);
  });

  app.get("/api/leave-requests", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    let items = db.data!.leaveRequests;
    if (auth.role === "employee" || auth.role === "manager") {
      items = items.filter(l => l.requesterId === auth.employeeId);
    }
    res.json(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  });

  app.post("/api/leave-requests", async (req, res) => {
    const auth = res.locals.auth as AuthPayload;
    const db = await getDb();
    await db.read();
    
    const { type, startDate, endDate, reason } = req.body;
    const id = nanoid();
    const now = new Date().toISOString();
    
    const leave: any = {
      id,
      requesterId: auth.employeeId,
      type,
      startDate,
      endDate,
      reason,
      status: "审批中",
      createdAt: now,
      updatedAt: now
    };
    
    db.data!.leaveRequests.push(leave);
    await db.write();

    try {
      const emp = db.data!.employees.find(e => e.id === auth.employeeId);
      const empName = emp ? emp.name : "未知人员";
      const instance = await startWorkflow({
        definitionCode: "LEAVE_APPROVAL",
        businessType: "请假",
        businessId: id,
        title: `${empName}的请假申请`,
        requesterEmployeeId: auth.employeeId
      });
      leave.workflowInstanceId = instance.id;
      await db.write();
      res.json(leave);
    } catch (e: any) {
      // rollback
      db.data!.leaveRequests = db.data!.leaveRequests.filter(l => l.id !== id);
      await db.write();
      throw e;
    }
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : "服务错误";
    res.status(400).json({ error: message });
  });

  const port = Number(process.env.PORT || 3001);
  app.listen(port, () => {
    process.stdout.write(`API listening on http://localhost:${port}\n`);
  });
}

void main();
