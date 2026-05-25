import { nanoid } from "nanoid";
import { getDb } from "../db.js";
import type { WorkflowInstance, WorkflowTask } from "../db.js";
import { sendTaskMessage } from "./messages.js";

function nowIso() {
  return new Date().toISOString();
}

async function onWorkflowFinished(params: { instanceId: string }) {
  const db = await getDb();
  await db.read();
  const instance = db.data!.workflowInstances.find((i) => i.id === params.instanceId);
  if (!instance) return;

  if (instance.definitionCode === "LICENSE_BORROW") {
    const borrow = db.data!.companyLicenseBorrows.find((b) => b.id === instance.businessId);
    if (!borrow) return;
    if (instance.status === "已通过") borrow.status = "已通过";
    else if (instance.status === "已驳回") borrow.status = "已驳回";
    borrow.updatedAt = nowIso();
    await db.write();
  } else if (instance.definitionCode === "LEAVE_APPROVAL") {
    const leave = db.data!.leaveRequests.find((l) => l.id === instance.businessId);
    if (!leave) return;
    if (instance.status === "已通过") leave.status = "已通过";
    else if (instance.status === "已驳回") leave.status = "已驳回";
    leave.updatedAt = nowIso();
    await db.write();
  }
}

function firstPendingTask(tasks: WorkflowTask[]) {
  return tasks
    .filter((t) => t.status === "待办")
    .sort((a, b) => a.stepIndex - b.stepIndex)[0];
}

export async function startWorkflow(params: {
  definitionCode: string;
  businessType: string;
  businessId: string;
  title: string;
  requesterEmployeeId?: string;
}) {
  const db = await getDb();
  await db.read();

  const def = db.data!.workflowDefinitions.find((d) => d.code === params.definitionCode);
  if (!def) throw new Error("审批流程定义不存在");

  const instanceId = nanoid();
  const createdAt = nowIso();
  const instance: WorkflowInstance = {
    id: instanceId,
    definitionCode: def.code,
    businessType: params.businessType,
    businessId: params.businessId,
    title: params.title,
    status: "进行中",
    requesterEmployeeId: params.requesterEmployeeId,
    createdAt,
    updatedAt: createdAt
  };

  const tasks: WorkflowTask[] = def.steps.map((s, idx) => {
    let assigneeEmployeeId = s.assigneeEmployeeId;
    if (!assigneeEmployeeId && s.departmentId) {
      const dept = db.data!.departments.find((d) => d.id === s.departmentId);
      assigneeEmployeeId = dept?.approverEmployeeId;
    }
    if (!assigneeEmployeeId && s.role) {
      const emps = db.data!.employees.filter((e) => e.role === s.role && e.rosterStatus === "在册");
      if (emps.length > 0) assigneeEmployeeId = emps[0].id;
    }

    return {
      id: nanoid(),
      instanceId,
      stepIndex: idx,
      stepName: s.name,
      departmentId: s.departmentId,
      assigneeEmployeeId,
      status: "待办",
      createdAt
    };
  });

  db.data!.workflowInstances.push(instance);
  db.data!.workflowTasks.push(...tasks);
  await db.write();

  const pending = firstPendingTask(tasks);
  if (pending?.assigneeEmployeeId) {
    await sendTaskMessage({
      recipientEmployeeId: pending.assigneeEmployeeId,
      title: `待办：${instance.title}`,
      content: `审批流已到达：${pending.stepName}`,
      relatedTaskId: pending.id
    });
  }

  return instance;
}

export async function getWorkflowTracking(instanceId: string) {
  const db = await getDb();
  await db.read();

  const instance = db.data!.workflowInstances.find((i) => i.id === instanceId);
  if (!instance) throw new Error("审批实例不存在");

  const tasks = db.data!.workflowTasks
    .filter((t) => t.instanceId === instanceId)
    .sort((a, b) => a.stepIndex - b.stepIndex);

  const currentTask = firstPendingTask(tasks);

  const deptMap = new Map(db.data!.departments.map((d) => [d.id, d]));
  const empMap = new Map(db.data!.employees.map((e) => [e.id, e]));

  return {
    instance,
    tasks: tasks.map((t) => ({
      ...t,
      departmentName: t.departmentId ? deptMap.get(t.departmentId)?.name : undefined,
      assigneeName: t.assigneeEmployeeId ? empMap.get(t.assigneeEmployeeId)?.name : undefined
    })),
    current: currentTask
      ? {
          taskId: currentTask.id,
          stepName: currentTask.stepName,
          departmentName: currentTask.departmentId
            ? deptMap.get(currentTask.departmentId)?.name
            : undefined,
          assigneeEmployeeId: currentTask.assigneeEmployeeId,
          assigneeName: currentTask.assigneeEmployeeId
            ? empMap.get(currentTask.assigneeEmployeeId)?.name
            : undefined
        }
      : null
  };
}

export async function decideTask(params: {
  taskId: string;
  action: "approve" | "reject";
  actorEmployeeId: string;
  comment?: string;
}) {
  const db = await getDb();
  await db.read();

  const task = db.data!.workflowTasks.find((t) => t.id === params.taskId);
  if (!task) throw new Error("审批任务不存在");
  if (task.status !== "待办") throw new Error("当前任务不是待办状态");
  if (task.assigneeEmployeeId && task.assigneeEmployeeId !== params.actorEmployeeId) {
    throw new Error("当前任务不在该人员名下");
  }

  const decidedAt = nowIso();
  task.actorEmployeeId = params.actorEmployeeId;
  task.comment = params.comment;
  task.decidedAt = decidedAt;
  task.status = params.action === "approve" ? "已通过" : "已驳回";

  const instance = db.data!.workflowInstances.find((i) => i.id === task.instanceId);
  if (!instance) throw new Error("审批实例不存在");
  instance.updatedAt = decidedAt;

  if (params.action === "reject") {
    instance.status = "已驳回";
    await db.write();
    await onWorkflowFinished({ instanceId: instance.id });
    return { instance, task };
  }

  const tasks = db.data!.workflowTasks
    .filter((t) => t.instanceId === task.instanceId)
    .sort((a, b) => a.stepIndex - b.stepIndex);

  const next = tasks.find((t) => t.status === "待办");
  if (!next) {
    instance.status = "已通过";
    await db.write();
    await onWorkflowFinished({ instanceId: instance.id });
    return { instance, task };
  }

  await db.write();

  if (next.assigneeEmployeeId) {
    await sendTaskMessage({
      recipientEmployeeId: next.assigneeEmployeeId,
      title: `待办：${instance.title}`,
      content: `审批流已到达：${next.stepName}`,
      relatedTaskId: next.id
    });
  }

  return { instance, task, nextTaskId: next.id };
}
