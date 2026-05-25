import fs from "node:fs";
import path from "node:path";
import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";

export type Department = {
  id: string;
  name: string;
  approverEmployeeId?: string;
};

export type Employee = {
  id: string;
  empNo: string;
  name: string;
  role: "admin" | "boss" | "manager" | "hr" | "employee";
  passwordHash: string;
  rosterStatus: "在册" | "离职" | "退休";
  postStatus: "在岗" | "待岗" | null;
  isRehire: boolean;
  idCard?: string;
  gender?: "男" | "女" | "未知";
  ethnicity?: string;
  maritalStatus?: string;
  politicalStatus?: string;
  mobile?: string;
  joinDate?: string;
  education?: string;
  major?: string;
  departmentId?: string;
  jobTitle?: string;
  position?: string;
  createdAt: string;
  updatedAt: string;
};

export type EmployeeCertificate = {
  id: string;
  employeeId: string;
  category: "注册类" | "岗位类" | "职称类";
  type: string;
  number?: string;
  issueDate?: string;
  expireDate?: string;
  remark?: string;
  createdAt: string;
};

export type EmployeeChange = {
  id: string;
  employeeId: string;
  type: "入职" | "转正" | "离职" | "退休" | "内部调动" | "返聘";
  effectiveDate: string;
  detail?: Record<string, unknown>;
  createdAt: string;
};

export type Project = {
  id: string;
  name: string;
  projectType?: string;
  costWan?: number;
  stage?: string;
  trackingOrg?: string;
  tracker?: string;
  businessMode?: string;
  ownerUnit?: string;
  contractNo?: string;
  year?: number;
  quantity?: number;
  constructionUnit?: string;
  location?: string;
  projectCategory?:
    | "房屋建筑"
    | "市政"
    | "公路"
    | "水利电力"
    | "铁路"
    | "城市轨道"
    | "其他";
  buildingArea?: number;
  structureForm?: string;
  floors?: number;
  engineeringCost?: number;
  quality?: string;
  startDate?: string;
  endDate?: string;
  projectManager?: string;
  signDate?: string;
  contractor?: string;
  isFiled?: boolean;
  hasBidNotice?: boolean;
  borrowStatus?: "在档" | "借出";
  currentBorrower?: string;
  currentBorrowUnit?: string;
  remark?: string;
  participantIds?: string[];
  createdAt: string;
  updatedAt: string;
};

export type ProjectAttachment = {
  id: string;
  projectId: string;
  originalName: string;
  filename: string;
  mime: string;
  size: number;
  path: string;
  source: "PC" | "手机";
  uploadedByEmployeeId?: string;
  uploadedAt: string;
};

export type CompanyLicense = {
  id: string;
  name: string;
  type: string;
  number?: string;
  issueOrg?: string;
  issueDate?: string;
  expireDate?: string;
  remark?: string;
  attachments?: Array<{
    id: string;
    name: string;
    url: string;
    size: number;
    type: string;
    uploadedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
};

export type CompanyLicenseBorrow = {
  id: string;
  licenseId: string;
  purpose: string;
  borrowerEmployeeId: string;
  borrowUnit?: string;
  expectedReturnDate?: string;
  status: "审批中" | "已通过" | "已驳回" | "已归还";
  returnedAt?: string;
  remark?: string;
  workflowInstanceId?: string;
  createdAt: string;
  updatedAt: string;
};

export type UploadToken = {
  token: string;
  projectId: string;
  expiresAt: string;
  createdAt: string;
};

export type WorkflowDefinition = {
  code: string;
  name: string;
  steps: Array<{
    name: string;
    departmentId?: string;
    assigneeEmployeeId?: string;
    role?: string;
  }>;
  createdAt: string;
};

export type WorkflowInstance = {
  id: string;
  definitionCode: string;
  businessType: string;
  businessId: string;
  title: string;
  status: "进行中" | "已通过" | "已驳回";
  requesterEmployeeId?: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkflowTask = {
  id: string;
  instanceId: string;
  stepIndex: number;
  stepName: string;
  departmentId?: string;
  assigneeEmployeeId?: string;
  status: "待办" | "已通过" | "已驳回";
  decidedAt?: string;
  actorEmployeeId?: string;
  comment?: string;
  createdAt: string;
};

export type Message = {
  id: string;
  type: "待办提醒" | "公告";
  title: string;
  content: string;
  senderEmployeeId?: string;
  recipientEmployeeId?: string;
  recipientDepartmentId?: string;
  isRead: boolean;
  relatedTaskId?: string;
  createdAt: string;
};

export type Bid = {
  id: string;
  projectId?: string;
  requesterId?: string;
  workflowInstanceId?: string;
  name: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type LeaveRequest = {
  id: string;
  requesterId: string;
  type: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "审批中" | "已通过" | "已驳回";
  workflowInstanceId?: string;
  createdAt: string;
  updatedAt: string;
};

export type DbData = {
  departments: Department[];
  employees: Employee[];
  employeeCertificates: EmployeeCertificate[];
  employeeChanges: EmployeeChange[];
  projects: Project[];
  projectAttachments: ProjectAttachment[];
  companyLicenses: CompanyLicense[];
  companyLicenseBorrows: CompanyLicenseBorrow[];
  uploadTokens: UploadToken[];
  workflowDefinitions: WorkflowDefinition[];
  workflowInstances: WorkflowInstance[];
  workflowTasks: WorkflowTask[];
  messages: Message[];
  bids: Bid[];
  leaveRequests: LeaveRequest[];
};

let db: Low<DbData> | null = null;

export const dataDir = path.resolve(process.cwd(), "data");
export const storageDir = path.resolve(process.cwd(), "storage");

export async function getDb() {
  if (db) return db;

  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(storageDir, { recursive: true });

  const file = path.join(dataDir, "db.json");
  const adapter = new JSONFile<DbData>(file);
  db = new Low<DbData>(adapter, {
    departments: [],
    employees: [],
    employeeCertificates: [],
    employeeChanges: [],
    projects: [],
    projectAttachments: [],
    companyLicenses: [],
    companyLicenseBorrows: [],
    uploadTokens: [],
    workflowDefinitions: [],
    workflowInstances: [],
    workflowTasks: [],
    messages: [],
    bids: [],
    leaveRequests: []
  });

  await db.read();
  db.data ||= {
    departments: [],
    employees: [],
    employeeCertificates: [],
    employeeChanges: [],
    projects: [],
    projectAttachments: [],
    companyLicenses: [],
    companyLicenseBorrows: [],
    uploadTokens: [],
    workflowDefinitions: [],
    workflowInstances: [],
    workflowTasks: [],
    messages: [],
    bids: [],
    leaveRequests: []
  };

  await db.write();
  return db;
}
