import { z } from "zod";

const roleEnum = z.enum(["admin", "boss", "manager", "hr", "employee"]);

const employeeBaseSchema = z.object({
  empNo: z.string().min(1),
  name: z.string().min(1),
  rosterStatus: z.enum(["在册", "离职", "退休"]).default("在册"),
  postStatus: z.enum(["在岗", "待岗"]).nullable().default("在岗"),
  isRehire: z.boolean().default(false),
  idCard: z.string().optional(),
  gender: z.enum(["男", "女"]).optional(),
  ethnicity: z.string().optional(),
  maritalStatus: z.enum(["未婚", "已婚"]).optional(),
  politicalStatus: z.string().optional(),
  mobile: z.string().optional(),
  joinDate: z.string().optional(),
  education: z.string().optional(),
  major: z.string().optional(),
  departmentId: z.string().optional(),
  jobTitle: z.string().optional(),
  position: z.string().optional()
});

export const employeeSchema = employeeBaseSchema.extend({
  role: roleEnum.default("employee"),
  password: z.string().min(6).optional()
});

export const employeeUpdateSchema = employeeBaseSchema.partial().extend({
  role: roleEnum.optional(),
  password: z.string().min(6).optional()
});

export const employeeCertificateSchema = z.object({
  category: z.enum(["注册类", "岗位类", "职称类"]),
  type: z.string().min(1),
  number: z.string().optional(),
  issueDate: z.string().optional(),
  expireDate: z.string().optional(),
  remark: z.string().optional(),
  attachments: z.array(z.object({
    id: z.string(),
    name: z.string(),
    url: z.string(),
    size: z.number(),
    type: z.string(),
    uploadedAt: z.string()
  })).optional()
});

export const employeeChangeSchema = z.object({
  type: z.enum(["入职", "转正", "离职", "退休", "内部调动", "返聘"]),
  effectiveDate: z.string().min(1),
  detail: z.record(z.string(), z.unknown()).optional()
});

export const projectSchema = z.object({
  name: z.string().min(1),
  projectType: z.string().optional(),
  costWan: z.number().optional(),
  stage: z.string().optional(),
  trackingOrg: z.string().optional(),
  tracker: z.string().optional(),
  businessMode: z.string().optional(),
  ownerUnit: z.string().optional(),
  contractNo: z.string().optional(),
  year: z.number().int().optional(),
  quantity: z.number().int().optional(),
  constructionUnit: z.string().optional(),
  location: z.string().optional(),
  projectCategory: z
    .enum(["房屋建筑", "市政", "公路", "水利电力", "铁路", "城市轨道", "其他"])
    .optional(),
  buildingArea: z.number().optional(),
  structureForm: z.string().optional(),
  floors: z.number().int().optional(),
  engineeringCost: z.number().optional(),
  quality: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  projectManager: z.string().optional(),
  signDate: z.string().optional(),
  contractor: z.string().optional(),
  isFiled: z.boolean().optional(),
  hasBidNotice: z.boolean().optional(),
  borrowStatus: z.enum(["在档", "借出"]).optional(),
  currentBorrower: z.string().optional(),
  currentBorrowUnit: z.string().optional(),
  participantIds: z.array(z.string()).optional(),
  remark: z.string().optional()
});

export const projectUpdateSchema = projectSchema.partial();

export const companyLicenseSchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  number: z.string().optional(),
  issueOrg: z.string().optional(),
  issueDate: z.string().optional(),
  expireDate: z.string().optional(),
  remark: z.string().optional(),
  attachments: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        url: z.string(),
        size: z.number(),
        type: z.string(),
        uploadedAt: z.string()
      })
    )
    .optional()
});

export const bidSchema = z.object({
  projectId: z.string().optional(),
  requesterId: z.string().optional(),
  workflowInstanceId: z.string().optional(),
  name: z.string().min(1),
  data: z.record(z.string(), z.unknown()).default({})
});

export const workflowStartSchema = z.object({
  definitionCode: z.string().min(1),
  businessType: z.string().min(1),
  businessId: z.string().min(1),
  title: z.string().min(1),
  requesterEmployeeId: z.string().optional()
});

export const workflowDecisionSchema = z.object({
  actorEmployeeId: z.string().min(1).optional(),
  comment: z.string().optional()
});

export const announcementSchema = z.object({
  senderEmployeeId: z.string().optional(),
  title: z.string().min(1),
  content: z.string().min(1),
  target: z.discriminatedUnion("type", [
    z.object({ type: z.literal("all") }),
    z.object({ type: z.literal("departments"), departmentIds: z.array(z.string().min(1)).min(1) }),
    z.object({ type: z.literal("employees"), employeeIds: z.array(z.string().min(1)).min(1) })
  ])
});
