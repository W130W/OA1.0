import { Button, Card, Form, Input, InputNumber, Modal, Select, Space, Switch, Table, Typography, message } from "antd";
import type { TableColumnsType } from "antd";
import { EditOutlined, PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useState } from "react";
import { api, applyBid, createBid, getBids, getErrorMessage, getMyProjects, getProjects, updateBid } from "../api";
import type { Bid, BidProcessData, Employee, ProjectDetail } from "../types";
import { useAuth } from "../user";
import { useNavigate } from "react-router-dom";

type BidForm = {
  name: string;
  projectId: string;
  data: BidProcessData;
};

export function BidsManagementPage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";
  const nav = useNavigate();

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<Bid[]>([]);
  const [projects, setProjects] = useState<ProjectDetail[]>([]);

  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<Bid | null>(null);
  const [form] = Form.useForm<BidForm>();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const employeeMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);

  async function refresh() {
    setLoading(true);
    try {
      const list = await getBids();
      setRows(list);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const list = isManager ? ((await getMyProjects()) as unknown as ProjectDetail[]) : ((await getProjects()) as unknown as ProjectDetail[]);
        const filtered = isManager && user?.id ? list.filter((p) => p.projectManager === user.id) : list;
        setProjects(filtered);
      } catch {
        setProjects([]);
      }
    })();
  }, [isManager, user?.id]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get<Employee[]>("/api/employees");
        setEmployees(res.data);
      } catch {
        setEmployees([]);
      }
    })();
  }, []);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const projectOptions = useMemo(() => {
    return projects.map((p) => ({ value: p.id, label: p.name }));
  }, [projects]);

  function startCreate() {
    setEditing(null);
    form.resetFields();
    const firstProject = projects[0]?.id;
    form.setFieldsValue({
      projectId: firstProject || "",
      name: "",
      data: {}
    });
    setOpen(true);
  }

  function startEdit(r: Bid) {
    setEditing(r);
    form.setFieldsValue({
      name: r.name,
      projectId: r.projectId || "",
      data: r.data || {}
    });
    setOpen(true);
  }

  async function submit() {
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      const payload = { ...values, data: values.data || {} };
      if (editing) {
        await updateBid(editing.id, payload as any);
        message.success("已更新投标信息");
      } else {
        await createBid(payload as any);
        message.success("已新增投标信息");
      }
      setOpen(false);
      await refresh();
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  async function onApply(bidId: string) {
    try {
      await applyBid(bidId);
      message.success("已发起投标申请审批");
      await refresh();
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  }

  const columns: TableColumnsType<Bid> = useMemo(() => {
    return [
      { title: "投标名称", dataIndex: "name", width: 220 },
      {
        title: "所属项目",
        dataIndex: "projectId",
        width: 260,
        render: (v: string | undefined) => (v ? projectMap.get(v)?.name || v : "-")
      },
      {
        title: "报名缴费(万)",
        width: 120,
        render: (_: unknown, r) => (typeof r.data?.signupFeeAmountWan === "number" ? r.data.signupFeeAmountWan : "-")
      },
      {
        title: "经营缴费(万)",
        width: 120,
        render: (_: unknown, r) =>
          typeof r.data?.businessFeeAmountWan === "number" ? r.data.businessFeeAmountWan : "-"
      },
      {
        title: "入围申请",
        width: 120,
        render: (_: unknown, r) => (r.data?.shortlistedApplied ? "已申请" : "未申请")
      },
      {
        title: "注册/备案申请",
        width: 160,
        render: (_: unknown, r) => {
          if (!r.data?.registrationOrFilingApplied) return "未申请";
          return r.data.registrationOrFilingType ? `已申请(${r.data.registrationOrFilingType})` : "已申请";
        }
      },
      {
        title: "创建人",
        dataIndex: "requesterId",
        width: 160,
        render: (v: string | undefined) =>
          v ? (employeeMap.get(v) ? `${employeeMap.get(v)!.name}（${employeeMap.get(v)!.empNo}）` : v) : "-"
      },
      {
        title: "审批",
        width: 120,
        render: (_: unknown, r) => (r.workflowInstanceId ? "已发起" : "-")
      },
      {
        title: "操作",
        key: "action",
        width: 260,
        fixed: "right",
        render: (_: unknown, r) => (
          <Space>
            <Button size="small" icon={<EditOutlined />} onClick={() => startEdit(r)} disabled={!isManager}>
              编辑
            </Button>
            <Button
              size="small"
              disabled={!r.workflowInstanceId}
              onClick={() => r.workflowInstanceId && nav(`/approvals/${encodeURIComponent(r.workflowInstanceId)}`)}
            >
              查看审批
            </Button>
            <Button size="small" type="primary" disabled={!isManager || !!r.workflowInstanceId} onClick={() => void onApply(r.id)}>
              发起审批
            </Button>
          </Space>
        )
      }
    ];
  }, [employeeMap, isManager, nav, projectMap]);

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          投标管理
        </Typography.Title>
        <Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={startCreate} disabled={!isManager}>
            新增投标
          </Button>
          <Button icon={<ReloadOutlined />} onClick={() => void refresh()}>
            刷新
          </Button>
        </Space>
      </Space>

      <Card style={{ marginTop: 12 }}>
        <Table
          rowKey="id"
          loading={loading}
          dataSource={rows}
          pagination={{ pageSize: 20 }}
          scroll={{ x: 1400 }}
          columns={columns}
        />
      </Card>

      <Modal
        title={editing ? "编辑投标" : "新增投标"}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={920}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="name" label="投标名称" rules={[{ required: true }]} style={{ flex: 2 }}>
              <Input />
            </Form.Item>
            <Form.Item name="projectId" label="所属项目" rules={[{ required: true }]} style={{ flex: 2 }}>
              <Select showSearch optionFilterProp="label" options={projectOptions} />
            </Form.Item>
          </Space>

          <Card size="small" title="报名缴费" style={{ marginBottom: 12 }}>
            <Space style={{ width: "100%" }} size={16} align="start">
              <Form.Item name={["data", "signupFeePaid"]} label="是否已缴费" valuePropName="checked" style={{ flex: 1 }}>
                <Switch checkedChildren="已缴" unCheckedChildren="未缴" />
              </Form.Item>
              <Form.Item name={["data", "signupFeeAmountWan"]} label="金额(万)" style={{ flex: 1 }}>
                <InputNumber min={0} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name={["data", "signupFeeDate"]} label="日期" style={{ flex: 1 }}>
                <Input placeholder="YYYY-MM-DD" />
              </Form.Item>
            </Space>
          </Card>

          <Card size="small" title="经营缴费" style={{ marginBottom: 12 }}>
            <Space style={{ width: "100%" }} size={16} align="start">
              <Form.Item name={["data", "businessFeePaid"]} label="是否已缴费" valuePropName="checked" style={{ flex: 1 }}>
                <Switch checkedChildren="已缴" unCheckedChildren="未缴" />
              </Form.Item>
              <Form.Item name={["data", "businessFeeAmountWan"]} label="金额(万)" style={{ flex: 1 }}>
                <InputNumber min={0} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name={["data", "businessFeeDate"]} label="日期" style={{ flex: 1 }}>
                <Input placeholder="YYYY-MM-DD" />
              </Form.Item>
            </Space>
          </Card>

          <Card size="small" title="入围申请 / 入围企业信息" style={{ marginBottom: 12 }}>
            <Space style={{ width: "100%" }} size={16} align="start">
              <Form.Item name={["data", "shortlistedApplied"]} label="是否已申请" valuePropName="checked" style={{ flex: 1 }}>
                <Switch checkedChildren="已申请" unCheckedChildren="未申请" />
              </Form.Item>
              <Form.Item name={["data", "shortlistedAppliedAt"]} label="申请日期" style={{ flex: 1 }}>
                <Input placeholder="YYYY-MM-DD" />
              </Form.Item>
            </Space>
            <Form.Item name={["data", "shortlistedCompanyInfo"]} label="入围企业信息">
              <Input.TextArea rows={3} placeholder="可填写企业名称、资质、联系人等信息" />
            </Form.Item>
          </Card>

          <Card size="small" title="注册/备案申请">
            <Space style={{ width: "100%" }} size={16} align="start">
              <Form.Item
                name={["data", "registrationOrFilingApplied"]}
                label="是否已申请"
                valuePropName="checked"
                style={{ flex: 1 }}
              >
                <Switch checkedChildren="已申请" unCheckedChildren="未申请" />
              </Form.Item>
              <Form.Item name={["data", "registrationOrFilingType"]} label="类型" style={{ flex: 1 }}>
                <Select
                  allowClear
                  options={[
                    { value: "注册", label: "注册" },
                    { value: "备案", label: "备案" }
                  ]}
                />
              </Form.Item>
              <Form.Item name={["data", "registrationOrFilingAppliedAt"]} label="申请日期" style={{ flex: 1 }}>
                <Input placeholder="YYYY-MM-DD" />
              </Form.Item>
            </Space>
            <Form.Item name={["data", "remark"]} label="备注">
              <Input.TextArea rows={3} />
            </Form.Item>
          </Card>
        </Form>
      </Modal>
    </div>
  );
}
