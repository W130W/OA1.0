import { nanoid } from "nanoid";
import { getDb } from "../db.js";
import type { Message } from "../db.js";

function nowIso() {
  return new Date().toISOString();
}

export async function sendTaskMessage(params: {
  recipientEmployeeId: string;
  title: string;
  content: string;
  relatedTaskId?: string;
  senderEmployeeId?: string;
}) {
  const db = await getDb();
  await db.read();

  const message: Message = {
    id: nanoid(),
    type: "待办提醒",
    title: params.title,
    content: params.content,
    senderEmployeeId: params.senderEmployeeId,
    recipientEmployeeId: params.recipientEmployeeId,
    isRead: false,
    relatedTaskId: params.relatedTaskId,
    createdAt: nowIso()
  };

  db.data!.messages.push(message);
  await db.write();
  return message;
}

export async function sendAnnouncement(params: {
  senderEmployeeId?: string;
  title: string;
  content: string;
  target:
    | { type: "all" }
    | { type: "departments"; departmentIds: string[] }
    | { type: "employees"; employeeIds: string[] };
}) {
  const db = await getDb();
  await db.read();

  const createdAt = nowIso();
  const base: Omit<Message, "id" | "recipientEmployeeId" | "recipientDepartmentId"> = {
    type: "公告",
    title: params.title,
    content: params.content,
    senderEmployeeId: params.senderEmployeeId,
    isRead: false,
    createdAt
  };

  const messages: Message[] = [];

  if (params.target.type === "all") {
    for (const emp of db.data!.employees.filter((e) => e.rosterStatus === "在册")) {
      messages.push({
        ...base,
        id: nanoid(),
        recipientEmployeeId: emp.id
      });
    }
  } else if (params.target.type === "departments") {
    const deptSet = new Set(params.target.departmentIds);
    for (const emp of db.data!.employees.filter(
      (e) => e.rosterStatus === "在册" && e.departmentId && deptSet.has(e.departmentId)
    )) {
      messages.push({
        ...base,
        id: nanoid(),
        recipientEmployeeId: emp.id
      });
    }
  } else {
    const empSet = new Set(params.target.employeeIds);
    for (const emp of db.data!.employees.filter((e) => empSet.has(e.id))) {
      messages.push({
        ...base,
        id: nanoid(),
        recipientEmployeeId: emp.id
      });
    }
  }

  db.data!.messages.push(...messages);
  await db.write();

  return { count: messages.length };
}

export async function markMessageRead(messageId: string) {
  const db = await getDb();
  await db.read();

  const msg = db.data!.messages.find((m) => m.id === messageId);
  if (!msg) throw new Error("消息不存在");
  msg.isRead = true;
  await db.write();
  return msg;
}
