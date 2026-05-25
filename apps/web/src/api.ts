import axios from "axios";
import { getAuthToken } from "./user";
import type {
  Bid,
  CompanyLicense,
  Department,
  Employee,
  EmployeeCertificate,
  Message,
  Project,
  ProjectAttachment,
  ProjectDetail,
  UploadedFile,
  WorkflowInstance,
  WorkflowTracking
} from "./types";

export const api = axios.create({
  baseURL: "/",
  timeout: 30000
});

api.interceptors.request.use(async (config) => {
  const token = await getAuthToken();
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

export type ApiError = { error: string };

export function getErrorMessage(err: unknown) {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as ApiError | undefined;
    if (data?.error) return data.error;
    return err.message || "请求失败";
  }
  if (err instanceof Error) return err.message;
  return "请求失败";
}

export async function getMyInfo() {
  const res = await api.get<{ user: Employee }>("/api/auth/me");
  return res.data.user;
}

export async function getMyCertificates() {
  const res = await api.get<EmployeeCertificate[]>("/api/my/certificates");
  return res.data;
}

export async function getMyProjects() {
  const res = await api.get<Project[]>("/api/my/projects");
  return res.data;
}

export async function getMyBids() {
  const res = await api.get<unknown[]>("/api/my/bids");
  return res.data;
}

export async function getBids(params?: { projectId?: string }) {
  const qs = new URLSearchParams();
  if (params?.projectId) qs.set("projectId", params.projectId);
  const res = await api.get<Bid[]>(`/api/bids?${qs.toString()}`);
  return res.data;
}

export async function createBid(data: Omit<Bid, "id" | "createdAt" | "updatedAt">) {
  const res = await api.post<Bid>("/api/bids", data);
  return res.data;
}

export async function updateBid(bidId: string, data: Partial<Bid>) {
  const res = await api.put<Bid>(`/api/bids/${encodeURIComponent(bidId)}`, data);
  return res.data;
}

export async function applyBid(bidId: string) {
  const res = await api.post<{ bidId: string; workflowInstanceId: string }>(`/api/bids/${encodeURIComponent(bidId)}/apply`);
  return res.data;
}

export async function uploadFile(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await api.post<UploadedFile>("/api/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return res.data;
}

export async function getCompanyLicenses() {
  const res = await api.get<CompanyLicense[]>("/api/licenses/company");
  return res.data;
}

export async function createCompanyLicense(data: Omit<CompanyLicense, "id" | "createdAt" | "updatedAt">) {
  const res = await api.post<CompanyLicense>("/api/licenses/company", data);
  return res.data;
}

export async function updateCompanyLicense(licenseId: string, data: Partial<CompanyLicense>) {
  const res = await api.put<CompanyLicense>(`/api/licenses/company/${encodeURIComponent(licenseId)}`, data);
  return res.data;
}

export async function submitMyCertificate(data: Omit<EmployeeCertificate, "id" | "employeeId" | "createdAt" | "updatedAt">) {
  const res = await api.post<EmployeeCertificate>("/api/my/certificates", data);
  return res.data;
}

export async function getProjects(params?: { q?: string }) {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  const res = await api.get<Project[]>(`/api/projects?${qs.toString()}`);
  return res.data;
}

export async function getProjectDetail(projectId: string) {
  const res = await api.get<ProjectDetail>(`/api/projects/${encodeURIComponent(projectId)}`);
  return res.data;
}

export async function createProject(data: Partial<ProjectDetail>) {
  const res = await api.post<ProjectDetail>("/api/projects", data);
  return res.data;
}

export async function updateProject(projectId: string, data: Partial<ProjectDetail>) {
  const res = await api.put<ProjectDetail>(`/api/projects/${encodeURIComponent(projectId)}`, data);
  return res.data;
}

export async function getProjectAttachments(projectId: string) {
  const res = await api.get<ProjectAttachment[]>(`/api/projects/${encodeURIComponent(projectId)}/attachments`);
  return res.data;
}

export async function uploadProjectAttachment(projectId: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await api.post<ProjectAttachment>(`/api/projects/${encodeURIComponent(projectId)}/attachments`, formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return res.data;
}

export async function getProjectAttachmentQr(projectId: string, baseUrl: string) {
  const qs = new URLSearchParams();
  if (baseUrl) qs.set("baseUrl", baseUrl);
  const res = await api.get<{ token: string; expiresAt: string; url: string; qrDataUrl: string }>(
    `/api/projects/${encodeURIComponent(projectId)}/attachments/qr?${qs.toString()}`
  );
  return res.data;
}

export async function uploadProjectAttachmentMobile(params: { projectId: string; token: string; file: File }) {
  const formData = new FormData();
  formData.append("file", params.file);
  const res = await api.post<ProjectAttachment>(
    `/api/projects/${encodeURIComponent(params.projectId)}/attachments/mobile?token=${encodeURIComponent(params.token)}`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return res.data;
}

export async function getDepartments() {
  const res = await api.get<Department[]>("/api/departments");
  return res.data;
}

export async function getWorkflowInstances(params?: { status?: string; businessType?: string }) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.businessType) qs.set("businessType", params.businessType);
  const res = await api.get<WorkflowInstance[]>(`/api/workflows/instances?${qs.toString()}`);
  return res.data;
}

export async function getMyWorkflowTasks(params?: { status?: string }) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  const res = await api.get<Array<{ task: any; instance: WorkflowInstance | undefined }>>(
    `/api/workflows/tasks/my?${qs.toString()}`
  );
  return res.data;
}

export async function getWorkflowTask(taskId: string) {
  const res = await api.get<{ task: any; instance: WorkflowInstance | undefined }>(
    `/api/workflows/tasks/${encodeURIComponent(taskId)}`
  );
  return res.data;
}

export async function getWorkflowTracking(instanceId: string) {
  const res = await api.get<WorkflowTracking>(`/api/workflows/instances/${encodeURIComponent(instanceId)}/tracking`);
  return res.data;
}

export async function approveWorkflowTask(taskId: string, params?: { comment?: string }) {
  const res = await api.post(`/api/workflows/tasks/${encodeURIComponent(taskId)}/approve`, params || {});
  return res.data;
}

export async function rejectWorkflowTask(taskId: string, params?: { comment?: string }) {
  const res = await api.post(`/api/workflows/tasks/${encodeURIComponent(taskId)}/reject`, params || {});
  return res.data;
}

export async function getMessages(params?: { type?: Message["type"]; isRead?: boolean }) {
  const qs = new URLSearchParams();
  if (params?.type) qs.set("type", params.type);
  if (typeof params?.isRead === "boolean") qs.set("isRead", String(params.isRead));
  const res = await api.get<Message[]>(`/api/messages?${qs.toString()}`);
  return res.data;
}

export async function markMessageRead(messageId: string) {
  const res = await api.post<Message>(`/api/messages/${encodeURIComponent(messageId)}/read`);
  return res.data;
}

export async function sendAnnouncement(data: {
  title: string;
  content: string;
  target:
    | { type: "all" }
    | { type: "departments"; departmentIds: string[] }
    | { type: "employees"; employeeIds: string[] };
}) {
  const res = await api.post<{ count: number }>("/api/messages/announcements", data);
  return res.data;
}
