import { Button, Card, Form, Input, Modal, Space, Table, Tabs, Typography, message, DatePicker, Select } from "antd";
import type { TableColumnsType } from "antd";
import { ReloadOutlined, PlusOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, approveWorkflowTask, getErrorMessage, getMyWorkflowTasks, getWorkflowInstances, rejectWorkflowTask } from "../api";
import type { WorkflowInstance } from "../types";
import { useAuth } from "../user";

type MyTaskRow = { task: any; instance?: WorkflowInstance };

export function ApprovalsPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState<"todo" | "mine">("todo");
  const [loading, setLoading] = useState(false);
  const [todoRows, setTodoRows] = useState<MyTaskRow[]>([]);
  const [mineRows, setMineRows] = useState<WorkflowInstance[]>([]);

  const [decisionOpen, setDecisionOpen] = useState(false);
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [decisionAction, setDecisionAction] = useState<"approve" | "reject">("approve");
  const [decisionTaskId, setDecisionTaskId] = useState<string>("");
  const [form] = Form.useForm<{ comment?: string }>();

  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);
  const [leaveForm] = Form.useForm();

  async function refreshTodo() {
    setLoading(true);
    try {
      const res = await getMyWorkflowTasks({ status: "待办" });
      setTodoRows(res as MyTaskRow[]);
    } catch (e) {
      setTodoRows([]);
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  async function refreshMine() {
    setLoading(true);
    try {
      const all = await getWorkflowInstances();
      const mine = user?.id ? all.filter((i) => i.requesterEmployeeId === user.id) : [];
      setMineRows(mine);
    } catch (e) {
      setMineRows([]);
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  async function refresh() {
    if (tab === "todo") return refreshTodo();
    return refreshMine();
  }

  useEffect(() => {
    void refresh();
  }, [tab, user?.id]);

  function openDecision(action: "approve" | "reject", taskId: string) {
    setDecisionAction(action);
    setDecisionTaskId(taskId);
    form.resetFields();
    setDecisionOpen(true);
  }

  async function submitDecision() {
    const values = await form.validateFields();
    setDecisionSubmitting(true);
    try {
      if (decisionAction === "approve") await approveWorkflowTask(decisionTaskId, values);
      else await rejectWorkflowTask(decisionTaskId, values);
      message.success(decisionAction === "approve" ? "已通过" : "已驳回");
      setDecisionOpen(false);
      await refreshTodo();
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setDecisionSubmitting(false);
    }
  }

  async function submitLeave() {
    try {
      const values = await leaveForm.validateFields();
      setLeaveSubmitting(true);
      await api.post("/api/leave-requests", {
        type: values.type,
        startDate: values.dates[0].format("YYYY-MM-DD"),
        endDate: values.dates[1].format("YYYY-MM-DD"),
        reason: values.reason
      });
      message.success("请假申请已提交");
      setLeaveOpen(false);
      await refreshMine();
    } catch (e) {
      if (e instanceof Error || (typeof e === "object" && e !== null && "errorFields" in e)) {
        if ("errorFields" in (e as any)) return;
      }
      message.error(getErrorMessage(e));
    } finally {
      setLeaveSubmitting(false);
    }
  }

  const todoColumns: TableColumnsType<MyTaskRow> = useMemo(() => {
    return [
      { title: "标题", width: 360, render: (_: unknown, r) => r.instance?.title || "-" },
      { title: "业务类型", width: 140, render: (_: unknown, r) => r.instance?.businessType || "-" },
      { title: "当前环节", width: 220, render: (_: unknown, r) => r.task?.stepName || "-" },
      { title: "状态", width: 120, render: (_: unknown, r) => r.task?.status || "-" },
      {
        title: "操作",
        width: 280,
        fixed: "right",
        render: (_: unknown, r) => (
          <Space>
            <Button size="small" onClick={() => r.instance?.id && nav(`/approvals/${encodeURIComponent(r.instance.id)}`)}>
              查看路径
            </Button>
            <Button size="small" type="primary" onClick={() => openDecision("approve", String(r.task?.id || ""))}>
              通过
            </Button>
            <Button size="small" danger onClick={() => openDecision("reject", String(r.task?.id || ""))}>
              驳回
            </Button>
          </Space>
        )
      }
    ];
  }, [nav]);

  const mineColumns: TableColumnsType<WorkflowInstance> = useMemo(() => {
    return [
      { title: "标题", dataIndex: "title", width: 360 },
      { title: "业务类型", dataIndex: "businessType", width: 160 },
      { title: "状态", dataIndex: "status", width: 120 },
      { title: "发起时间", dataIndex: "createdAt", width: 180, render: (v: string) => v?.slice(0, 16).replace("T", " ") },
      {
        title: "操作",
        width: 120,
        fixed: "right",
        render: (_: unknown, r) => (
          <Button size="small" onClick={() => nav(`/approvals/${encodeURIComponent(r.id)}`)}>
            查看路径
          </Button>
        )
      }
    ];
  }, [nav]);

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          审批中心
        </Typography.Title>
        <Space>
          {user?.role !== "admin" && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => { leaveForm.resetFields(); setLeaveOpen(true); }}>
              发起请假
            </Button>
          )}
          <Button icon={<ReloadOutlined />} onClick={() => void refresh()} loading={loading}>
            刷新
          </Button>
        </Space>
      </Space>

      <Card style={{ marginTop: 12 }}>
        <Tabs
          activeKey={tab}
          onChange={(k) => setTab(k as any)}
          items={[
            {
              key: "todo",
              label: "我的待办",
              children: (
                <Table
                  rowKey={(r) => String(r.task?.id || "")}
                  loading={loading}
                  dataSource={todoRows}
                  pagination={{ pageSize: 20 }}
                  scroll={{ x: 1100 }}
                  columns={todoColumns}
                />
              )
            },
            {
              key: "mine",
              label: "我发起的",
              children: (
                <Table
                  rowKey="id"
                  loading={loading}
                  dataSource={mineRows}
                  pagination={{ pageSize: 20 }}
                  scroll={{ x: 1000 }}
                  columns={mineColumns}
                />
              )
            }
          ]}
        />
      </Card>

      <Modal
        title={decisionAction === "approve" ? "通过审批" : "驳回审批"}
        open={decisionOpen}
        onCancel={() => setDecisionOpen(false)}
        onOk={submitDecision}
        okText="确认"
        cancelText="取消"
        confirmLoading={decisionSubmitting}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="comment" label="意见/备注">
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="发起请假审批"
        open={leaveOpen}
        onCancel={() => setLeaveOpen(false)}
        onOk={submitLeave}
        okText="提交"
        cancelText="取消"
        confirmLoading={leaveSubmitting}
        destroyOnHidden
      >
        <Form form={leaveForm} layout="vertical">
          <Form.Item name="type" label="请假类型" rules={[{ required: true, message: '请选择请假类型' }]}>
            <Select options={[
              { label: '事假', value: '事假' },
              { label: '病假', value: '病假' },
              { label: '年假', value: '年假' },
              { label: '婚假', value: '婚假' },
              { label: '丧假', value: '丧假' },
            ]} />
          </Form.Item>
          <Form.Item name="dates" label="请假时间" rules={[{ required: true, message: '请选择请假时间' }]}>
            <DatePicker.RangePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="reason" label="请假事由" rules={[{ required: true, message: '请输入请假事由' }]}>
            <Input.TextArea rows={4} placeholder="请详细描述请假原因" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

