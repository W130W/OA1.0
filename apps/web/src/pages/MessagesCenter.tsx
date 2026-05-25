import { Button, Card, Form, Input, Modal, Select, Space, Table, Tabs, Tag, Typography, message } from "antd";
import type { TableColumnsType } from "antd";
import { ReloadOutlined, SoundOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, getDepartments, getErrorMessage, getMessages, getWorkflowTask, markMessageRead, sendAnnouncement } from "../api";
import type { Department, Employee, Message } from "../types";
import { useAuth } from "../user";

type AnnouncementForm = {
  title: string;
  content: string;
  targetType: "all" | "departments" | "employees";
  departmentIds?: string[];
  employeeIds?: string[];
};

export function MessagesCenterPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const canSendAnnouncement = user?.role === "boss" || user?.role === "hr";

  const [tab, setTab] = useState<"all" | "todo" | "notice">("all");
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Message[]>([]);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailMsg, setDetailMsg] = useState<Message | null>(null);

  const [annOpen, setAnnOpen] = useState(false);
  const [annSubmitting, setAnnSubmitting] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [annForm] = Form.useForm<AnnouncementForm>();

  async function refresh() {
    setLoading(true);
    try {
      if (tab === "todo") setRows(await getMessages({ type: "待办提醒" }));
      else if (tab === "notice") setRows(await getMessages({ type: "公告" }));
      else setRows(await getMessages());
    } catch (e) {
      setRows([]);
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [tab]);

  useEffect(() => {
    if (!canSendAnnouncement) return;
    void (async () => {
      try {
        const depts = await getDepartments();
        setDepartments(depts);
      } catch {
        setDepartments([]);
      }
    })();
    void (async () => {
      try {
        const res = await api.get<Employee[]>("/api/employees?rosterStatus=在册");
        setEmployees(res.data);
      } catch {
        setEmployees([]);
      }
    })();
  }, [canSendAnnouncement]);

  async function openDetail(m: Message) {
    setDetailMsg(m);
    setDetailOpen(true);
    if (!m.isRead) {
      try {
        await markMessageRead(m.id);
        await refresh();
      } catch {
      }
    }
  }

  async function gotoApprovalByTask(taskId: string) {
    try {
      const res = await getWorkflowTask(taskId);
      const instanceId = res.instance?.id;
      if (!instanceId) return message.error("未找到审批实例");
      nav(`/approvals/${encodeURIComponent(instanceId)}`);
      setDetailOpen(false);
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  }

  function startAnnouncement() {
    annForm.resetFields();
    annForm.setFieldsValue({ targetType: "all", title: "", content: "" });
    setAnnOpen(true);
  }

  async function submitAnnouncement() {
    const values = await annForm.validateFields();
    setAnnSubmitting(true);
    try {
      const target =
        values.targetType === "all"
          ? ({ type: "all" } as const)
          : values.targetType === "departments"
            ? ({ type: "departments", departmentIds: values.departmentIds || [] } as const)
            : ({ type: "employees", employeeIds: values.employeeIds || [] } as const);
      await sendAnnouncement({ title: values.title, content: values.content, target });
      message.success("公告已发送");
      setAnnOpen(false);
      await refresh();
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setAnnSubmitting(false);
    }
  }

  const deptOptions = useMemo(() => departments.map((d) => ({ value: d.id, label: d.name })), [departments]);
  const employeeOptions = useMemo(
    () => employees.map((e) => ({ value: e.id, label: `${e.name}（${e.empNo}）` })),
    [employees]
  );

  const columns: TableColumnsType<Message> = useMemo(() => {
    return [
      {
        title: "状态",
        width: 90,
        render: (_: unknown, r) => (r.isRead ? <Tag color="default">已读</Tag> : <Tag color="red">未读</Tag>)
      },
      { title: "类型", dataIndex: "type", width: 120 },
      { title: "标题", dataIndex: "title", width: 420 },
      { title: "时间", dataIndex: "createdAt", width: 180, render: (v: string) => v?.slice(0, 16).replace("T", " ") },
      {
        title: "操作",
        width: 200,
        fixed: "right",
        render: (_: unknown, r) => (
          <Space>
            <Button size="small" onClick={() => void openDetail(r)}>
              查看
            </Button>
            {r.relatedTaskId ? (
              <Button size="small" type="primary" onClick={() => void gotoApprovalByTask(r.relatedTaskId!)}>
                打开审批
              </Button>
            ) : null}
          </Space>
        )
      }
    ];
  }, [nav, rows]);

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          消息中心
        </Typography.Title>
        <Space>
          {canSendAnnouncement ? (
            <Button icon={<SoundOutlined />} type="primary" onClick={startAnnouncement}>
              发布公告
            </Button>
          ) : null}
          <Button icon={<ReloadOutlined />} onClick={() => void refresh()}>
            刷新
          </Button>
        </Space>
      </Space>

      <Card style={{ marginTop: 12 }}>
        <Tabs
          activeKey={tab}
          onChange={(k) => setTab(k as any)}
          items={[
            { key: "all", label: "全部", children: null },
            { key: "todo", label: "待办提醒", children: null },
            { key: "notice", label: "公告", children: null }
          ]}
        />
        <Table
          rowKey="id"
          loading={loading}
          dataSource={rows}
          pagination={{ pageSize: 20 }}
          scroll={{ x: 1100 }}
          columns={columns}
        />
      </Card>

      <Modal
        title="消息详情"
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={null}
        destroyOnHidden
      >
        {detailMsg ? (
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>{detailMsg.title}</div>
            <div style={{ marginTop: 8, color: "#999" }}>{detailMsg.createdAt?.slice(0, 16).replace("T", " ")}</div>
            <div style={{ marginTop: 12, whiteSpace: "pre-wrap" }}>{detailMsg.content}</div>
            {detailMsg.relatedTaskId ? (
              <div style={{ marginTop: 16 }}>
                <Button type="primary" onClick={() => void gotoApprovalByTask(detailMsg.relatedTaskId!)}>
                  打开审批
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        title="发布公告"
        open={annOpen}
        onCancel={() => setAnnOpen(false)}
        onOk={submitAnnouncement}
        okText="发送"
        cancelText="取消"
        confirmLoading={annSubmitting}
        destroyOnHidden
      >
        <Form form={annForm} layout="vertical" preserve={false}>
          <Form.Item name="title" label="标题" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="content" label="内容" rules={[{ required: true }]}>
            <Input.TextArea rows={5} />
          </Form.Item>
          <Form.Item name="targetType" label="发送范围" rules={[{ required: true }]}>
            <Select
              options={[
                { value: "all", label: "全员" },
                { value: "departments", label: "指定部门" },
                { value: "employees", label: "指定人员" }
              ]}
            />
          </Form.Item>

          <Form.Item noStyle shouldUpdate>
            {() => {
              const t = annForm.getFieldValue("targetType");
              if (t === "departments") {
                return (
                  <Form.Item name="departmentIds" label="部门" rules={[{ required: true }]}>
                    <Select mode="multiple" options={deptOptions} showSearch optionFilterProp="label" />
                  </Form.Item>
                );
              }
              if (t === "employees") {
                return (
                  <Form.Item name="employeeIds" label="人员" rules={[{ required: true }]}>
                    <Select mode="multiple" options={employeeOptions} showSearch optionFilterProp="label" />
                  </Form.Item>
                );
              }
              return null;
            }}
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

