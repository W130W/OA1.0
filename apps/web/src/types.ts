export type Department = { id: string; name: string; approverEmployeeId?: string };

export type Employee = {
  id: string;
  empNo: string;
  name: string;
  role?: "admin" | "boss" | "manager" | "hr" | "employee";
  rosterStatus: "在册" | "离职" | "退休";
  postStatus: "在岗" | "待岗" | null;
  isRehire: boolean;
  idCard?: string;
  gender?: "男" | "女";
  ethnicity?: string;
  maritalStatus?: "未婚" | "已婚";
  politicalStatus?: string;
  mobile?: string;
  joinDate?: string;
  education?: string;
  major?: string;
  departmentId?: string;
  jobTitle?: string;
  position?: string;
};

export type HrOverview = {
  inRoster: number;
  onPost: number;
  waiting: number;
  rehire: number;
  thisMonthHire: number;
  thisMonthRegular: number;
  thisMonthLeave: number;
  thisMonthRetire: number;
  thisMonthTransfer: number;
};

export type UploadedFile = {
  id: string;
  name: string;
  url: string;
  size: number;
  type: string;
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
  attachments?: UploadedFile[];
  createdAt?: string;
  updatedAt?: string;
};

export type BidProcessData = {
  signupFeeAmountWan?: number;
  signupFeePaid?: boolean;
  signupFeeDate?: string;
  businessFeeAmountWan?: number;
  businessFeePaid?: boolean;
  businessFeeDate?: string;
  shortlistedApplied?: boolean;
  shortlistedAppliedAt?: string;
  shortlistedCompanyInfo?: string;
  registrationOrFilingApplied?: boolean;
  registrationOrFilingType?: "注册" | "备案";
  registrationOrFilingAppliedAt?: string;
  remark?: string;
};

export type Bid = {
  id: string;
  projectId?: string;
  requesterId?: string;
  workflowInstanceId?: string;
  name: string;
  data: BidProcessData;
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
  attachments?: UploadedFile[];
  createdAt?: string;
  updatedAt?: string;
  employeeName?: string;
  empNo?: string;
};

export type Project = {
  id: string;
  name: string;
  projectType?: string;
  projectCategory?: string;
  costWan?: number;
  stage?: string;
  trackingOrg?: string;
  tracker?: string;
  businessMode?: string;
  ownerUnit?: string;
  constructionUnit?: string;
};

export type ProjectDetail = Project & {
  contractNo?: string;
  year?: number;
  quantity?: number;
  location?: string;
  projectCategory?: string;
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
};

export type ProjectAttachment = {
  id: string;
  projectId: string;
  originalName: string;
  mime: string;
  size: number;
  path: string;
  source: "PC" | "手机";
  uploadedAt: string;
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

export type WorkflowTracking = {
  instance: WorkflowInstance;
  tasks: Array<{
    id: string;
    stepIndex: number;
    stepName: string;
    status: "待办" | "已通过" | "已驳回";
    departmentName?: string;
    assigneeEmployeeId?: string;
    assigneeName?: string;
    decidedAt?: string;
    comment?: string;
  }>;
  current: null | {
    taskId: string;
    stepName: string;
    departmentName?: string;
    assigneeEmployeeId?: string;
    assigneeName?: string;
  };
};

export type Message = {
  id: string;
  type: "待办提醒" | "公告";
  title: string;
  content: string;
  senderEmployeeId?: string;
  recipientEmployeeId?: string;
  isRead: boolean;
  relatedTaskId?: string;
  createdAt: string;
};
