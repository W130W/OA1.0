import { Button, Card, Form, Input, InputNumber, Modal, Select, Space, Switch, Table, Typography, message } from "antd";
import type { TableColumnsType } from "antd";
import { PlusOutlined, ReloadOutlined, SearchOutlined, EditOutlined, EyeOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useState } from "react";
import { api, createProject, getErrorMessage, getProjects, updateProject } from "../api";
import type { Employee, ProjectDetail } from "../types";
import { useAuth } from "../user";
import { useNavigate } from "react-router-dom";

type ProjectForm = Partial<ProjectDetail>;

const projectCategoryOptions = ["房屋建筑", "市政", "公路", "水利电力", "铁路", "城市轨道", "其他"].map((v) => ({
  value: v,
  label: v
}));

export function ProjectsPage() {
  const { user } = useAuth();
  const isHr = user?.role === "hr";
  const isBoss = user?.role === "boss";
  const isManager = user?.role === "manager";
  const nav = useNavigate();

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<ProjectDetail[]>([]);
  const [keyword, setKeyword] = useState("");
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<ProjectDetail | null>(null);
  const [form] = Form.useForm<ProjectForm>();

  async function refresh(q?: string) {
    setLoading(true);
    try {
      const list = await getProjects({ q: q ?? keyword.trim() });
      setRows(list as ProjectDetail[]);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh("");
  }, []);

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

  const employeeOptions = useMemo(() => {
    return employees
      .filter((e) => e.role === "employee" || e.role === "manager")
      .map((e) => ({
        value: e.id,
        label: `${e.name}（${e.empNo}）`
      }));
  }, [employees]);

  const columns: TableColumnsType<ProjectDetail> = useMemo(() => {
    const base: TableColumnsType<ProjectDetail> = [
      { title: "工程名称", dataIndex: "name", width: 220 },
      { title: "项目类别", dataIndex: "projectCategory", width: 140, render: (v: unknown, r) => (v as string) || r.projectType || "-" },
      { title: "工程造价（万）", dataIndex: "costWan", width: 130, render: (v: unknown) => (typeof v === "number" ? v : "-") },
      { title: "当前阶段", dataIndex: "stage", width: 120, render: (v: unknown) => (v as string) || "-" },
      { title: "跟踪单位", dataIndex: "trackingOrg", width: 160, render: (v: unknown) => (v as string) || "-" },
      { title: "跟踪人", dataIndex: "tracker", width: 120, render: (v: unknown) => (v as string) || "-" },
      { title: "经营模式", dataIndex: "businessMode", width: 140, render: (v: unknown) => (v as string) || "-" },
      { title: "建设单位", dataIndex: "ownerUnit", width: 220, render: (v: unknown) => (v as string) || "-" }
    ];

    const actions = {
      title: "操作",
      key: "action",
      width: 160,
      fixed: "right" as const,
      render: (_: unknown, r: ProjectDetail) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => nav(`/projects/${r.id}`)}>
            详情
          </Button>
          {isHr ||
          isBoss ||
          (isManager && r.projectManager && user?.id && r.projectManager === user.id) ? (
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => {
                setEditing(r);
                form.setFieldsValue({ ...r });
                setOpen(true);
              }}
            >
              编辑
            </Button>
          ) : null}
        </Space>
      )
    };

    return [...base, actions];
  }, [form, isBoss, isHr, isManager, nav, user]);

  function startCreate() {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ borrowStatus: "在档" });
    setOpen(true);
  }

  async function submit() {
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      if (editing) {
        const payload = { ...values };
        if (!isHr && !isBoss) delete (payload as Partial<ProjectDetail>).projectManager;
        await updateProject(editing.id, payload);
        message.success("已更新项目");
      } else {
        await createProject(values);
        message.success("已新增项目");
      }
      setOpen(false);
      await refresh();
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          市场信息 - 项目管理
        </Typography.Title>
        <Space>
          {isHr || isBoss ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={startCreate}>
              新增项目
            </Button>
          ) : null}
          <Button icon={<ReloadOutlined />} onClick={() => void refresh()}>
            刷新
          </Button>
        </Space>
      </Space>

      <Card style={{ marginBottom: 12 }}>
        <Space wrap>
          <Input
            style={{ width: 320 }}
            allowClear
            prefix={<SearchOutlined />}
            placeholder="搜索：工程名称/建设单位"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onPressEnter={() => void refresh()}
          />
          <Button type="primary" onClick={() => void refresh()}>
            查询
          </Button>
        </Space>
      </Card>

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="id"
          loading={loading}
          dataSource={rows}
          pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (total) => `共 ${total} 条项目` }}
          scroll={{ x: 1400 }}
          columns={columns}
          size="middle"
          sticky
        />
      </Card>

      <Modal
        title={editing ? "编辑项目" : "新增项目"}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={860}
        destroyOnHidden
        centered
        maskClosable={false}
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="name" label="工程名称" rules={[{ required: true }]} style={{ flex: 2 }}>
              <Input />
            </Form.Item>
            <Form.Item name="contractNo" label="合同编号" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="projectCategory" label="项目类别" style={{ flex: 1 }}>
              <Select allowClear options={projectCategoryOptions} />
            </Form.Item>
            <Form.Item name="costWan" label="工程造价（万）" style={{ flex: 1 }}>
              <InputNumber style={{ width: "100%" }} min={0} />
            </Form.Item>
            <Form.Item name="stage" label="当前阶段" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="trackingOrg" label="跟踪单位" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
            <Form.Item name="tracker" label="跟踪人" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
            <Form.Item name="businessMode" label="经营模式" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="ownerUnit" label="建设单位" style={{ flex: 2 }}>
              <Input />
            </Form.Item>
            <Form.Item name="location" label="工程地点" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="year" label="年度" style={{ flex: 1 }}>
              <InputNumber style={{ width: "100%" }} min={1900} max={3000} />
            </Form.Item>
            <Form.Item name="quantity" label="数量" style={{ flex: 1 }}>
              <InputNumber style={{ width: "100%" }} min={0} />
            </Form.Item>
            <Form.Item name="buildingArea" label="建筑面积" style={{ flex: 1 }}>
              <InputNumber style={{ width: "100%" }} min={0} />
            </Form.Item>
            <Form.Item name="floors" label="层数" style={{ flex: 1 }}>
              <InputNumber style={{ width: "100%" }} min={0} />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="structureForm" label="结构形式" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
            <Form.Item name="quality" label="质量" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
            <Form.Item name="projectManager" label="项目经理" style={{ flex: 1 }}>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                options={employeeOptions}
                disabled={!isHr && !isBoss}
                placeholder={isHr || isBoss ? "选择项目经理" : "仅人事/董事长可调整"}
              />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="startDate" label="开工日期" style={{ flex: 1 }}>
              <Input placeholder="YYYY-MM-DD" />
            </Form.Item>
            <Form.Item name="endDate" label="竣工日期" style={{ flex: 1 }}>
              <Input placeholder="YYYY-MM-DD" />
            </Form.Item>
            <Form.Item name="signDate" label="签订日期" style={{ flex: 1 }}>
              <Input placeholder="YYYY-MM-DD" />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="contractor" label="施工单位" style={{ flex: 2 }}>
              <Input />
            </Form.Item>
            <Form.Item name="constructionUnit" label="施工单位（备用字段）" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="isFiled" label="是否备案" valuePropName="checked" style={{ flex: 1 }}>
              <Switch checkedChildren="是" unCheckedChildren="否" />
            </Form.Item>
            <Form.Item name="hasBidNotice" label="是否有中标通知书" valuePropName="checked" style={{ flex: 2 }}>
              <Switch checkedChildren="是" unCheckedChildren="否" />
            </Form.Item>
            <Form.Item name="borrowStatus" label="借用状态" style={{ flex: 1 }}>
              <Select
                allowClear
                options={[
                  { value: "在档", label: "在档" },
                  { value: "借出", label: "借出" }
                ]}
              />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="currentBorrower" label="当前借用人" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
            <Form.Item name="currentBorrowUnit" label="当前借用单位" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
          </Space>

          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
