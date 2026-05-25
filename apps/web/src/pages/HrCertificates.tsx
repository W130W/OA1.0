import { Button, Form, Input, Modal, Select, Space, Table, Typography, message, Upload } from "antd";
import type { UploadFile } from "antd";
import { useEffect, useMemo, useState } from "react";
import { EyeOutlined, UploadOutlined } from "@ant-design/icons";
import { api, getErrorMessage, uploadFile } from "../api";
import type { Employee, UploadedFile } from "../types";

type CertRow = {
  id: string;
  employeeId: string;
  category: "注册类" | "岗位类" | "职称类";
  type: string;
  number?: string;
  issueDate?: string;
  expireDate?: string;
  remark?: string;
  employeeName?: string;
  empNo?: string;
  attachments?: UploadedFile[];
};

type CertForm = {
  employeeId: string;
  category: "注册类" | "岗位类" | "职称类";
  type: string;
  number?: string;
  issueDate?: string;
  expireDate?: string;
  remark?: string;
  attachments?: UploadedFile[];
};

const typeOptions = {
  注册类: ["一级建造师", "二级建造师", "一级造价师", "二级造价师", "注册安全工程师"],
  岗位类: ["安全员A本", "安全员B本", "安全员C本"],
  职称类: ["工程系列初级", "工程系列中级", "工程系列高级职称"]
} as const;

export function HrCertificatesPage() {
  const [rows, setRows] = useState<CertRow[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [fileList, setFileList] = useState<Array<UploadFile<UploadedFile>>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<CertForm>();
  const [filters, setFilters] = useState<{ category?: CertForm["category"] | "全部"; type?: string; keyword: string }>({
    category: "全部",
    type: undefined,
    keyword: ""
  });

  const employeeOptions = useMemo(
    () => employees.map((e) => ({ value: e.id, label: `${e.name}（${e.empNo}）` })),
    [employees]
  );

  async function refresh(next?: Partial<typeof filters>) {
    setLoading(true);
    try {
      const f = { ...filters, ...(next || {}) };
      setFilters(f);

      const qs = new URLSearchParams();
      if (f.category && f.category !== "全部") qs.set("category", f.category);
      if (f.type) qs.set("type", f.type);

      const [certs, emps] = await Promise.all([
        api.get<CertRow[]>(`/api/certificates/employees?${qs.toString()}`),
        api.get<Employee[]>("/api/employees")
      ]);
      setRows(certs.data);
      setEmployees(emps.data);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const visibleTypeOptions = useMemo(() => {
    const c = filters.category && filters.category !== "全部" ? filters.category : undefined;
    if (!c) return [];
    return typeOptions[c].map((v) => ({ value: v, label: v }));
  }, [filters.category]);

  const filteredRows = useMemo(() => {
    const kw = filters.keyword.trim();
    if (!kw) return rows;
    return rows.filter((r) => {
      return (
        String(r.employeeName || "").includes(kw) ||
        String(r.empNo || "").includes(kw) ||
        String(r.type || "").includes(kw) ||
        String(r.number || "").includes(kw)
      );
    });
  }, [filters.keyword, rows]);

  function startCreate() {
    form.resetFields();
    setFileList([]);
    const firstEmp = employees[0]?.id;
    form.setFieldsValue({ employeeId: firstEmp, category: "注册类", type: typeOptions.注册类[0] });
    setOpen(true);
  }

  async function submit() {
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      const attachments = fileList.map((f) => f.response).filter(Boolean) as UploadedFile[];
      await api.post(`/api/employees/${values.employeeId}/certificates`, {
        ...values,
        attachments
      });
      message.success("已新增证件");
      setOpen(false);
      await refresh();
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  const category = Form.useWatch("category", form) as CertForm["category"] | undefined;
  const currentTypeOptions = (category ? typeOptions[category] : typeOptions.注册类).map((v) => ({
    value: v,
    label: v
  }));

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          证件信息管理（人员）
        </Typography.Title>
        <Space>
          <Button type="primary" onClick={startCreate}>
            新增证件
          </Button>
          <Button onClick={() => void refresh()}>刷新</Button>
        </Space>
      </Space>

      <Space style={{ margin: "12px 0", width: "100%" }} wrap>
        <Select
          style={{ width: 160 }}
          value={filters.category}
          options={[
            { value: "全部", label: "全部" },
            { value: "注册类", label: "注册类" },
            { value: "岗位类", label: "岗位类" },
            { value: "职称类", label: "职称类" }
          ]}
          onChange={(v) => void refresh({ category: v as typeof filters.category, type: undefined })}
        />
        <Select
          style={{ width: 220 }}
          value={filters.type}
          disabled={!filters.category || filters.category === "全部"}
          allowClear
          placeholder="证件类型"
          options={visibleTypeOptions}
          onChange={(v) => void refresh({ type: v })}
        />
        <Input
          style={{ width: 260 }}
          allowClear
          placeholder="搜索：姓名/工号/证件类型/证书编号"
          value={filters.keyword}
          onChange={(e) => setFilters((prev) => ({ ...prev, keyword: e.target.value }))}
        />
      </Space>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={filteredRows}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: "员工", render: (_, r) => `${r.employeeName || ""}（${r.empNo || ""}）`, width: 200 },
          { title: "类别", dataIndex: "category", width: 120 },
          { title: "证件类型", dataIndex: "type", width: 200 },
          { title: "证书编号", dataIndex: "number", width: 180 },
          { title: "发证日期", dataIndex: "issueDate", width: 140 },
          { title: "到期日期", dataIndex: "expireDate", width: 140 },
          {
            title: "附件",
            dataIndex: "attachments",
            width: 100,
            render: (atts: UploadedFile[] | undefined) => {
              if (!atts || atts.length === 0) return "-";
              return (
                <Space>
                  {atts.map((file) => (
                    <Button
                      key={file.id}
                      type="link"
                      size="small"
                      icon={<EyeOutlined />}
                      onClick={() => window.open(file.url, "_blank")}
                    >
                      查看
                    </Button>
                  ))}
                </Space>
              );
            }
          },
          { title: "备注", dataIndex: "remark" }
        ]}
      />

      <Modal
        title="新增证件"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        destroyOnHidden
        width={600}
      >
        <Form<CertForm> form={form} layout="vertical" preserve={false}>
          <Form.Item name="employeeId" label="选择员工" rules={[{ required: true }]}>
            <Select options={employeeOptions} showSearch optionFilterProp="label" />
          </Form.Item>
          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="category" label="类别" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Select
                options={[
                  { value: "注册类", label: "注册类" },
                  { value: "岗位类", label: "岗位类" },
                  { value: "职称类", label: "职称类" }
                ]}
              />
            </Form.Item>
            <Form.Item name="type" label="证件类型" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Select options={currentTypeOptions} />
            </Form.Item>
          </Space>
          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="number" label="证书编号" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
            <Form.Item name="issueDate" label="发证日期" style={{ flex: 1 }}>
              <Input placeholder="YYYY-MM-DD" />
            </Form.Item>
            <Form.Item name="expireDate" label="到期日期" style={{ flex: 1 }}>
              <Input placeholder="YYYY-MM-DD" />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item label="附件上传">
            <Upload
              fileList={fileList}
              multiple={false}
              beforeUpload={(file) => {
                const isAllowed = ["image/jpeg", "image/png", "application/pdf"].includes(file.type);
                if (!isAllowed) message.error("仅支持 JPG, PNG, PDF 格式");
                const isLt2M = file.size / 1024 / 1024 < 2;
                if (!isLt2M) message.error("文件大小不能超过 2MB");
                return isAllowed && isLt2M ? true : Upload.LIST_IGNORE;
              }}
              customRequest={async (options) => {
                const { file, onSuccess, onError } = options;
                try {
                  const res = await uploadFile(file as File);
                  onSuccess?.(res);
                } catch (err) {
                  onError?.(err as Error);
                }
              }}
              onChange={(info) => setFileList(info.fileList as Array<UploadFile<UploadedFile>>)}
            >
              <Button icon={<UploadOutlined />}>上传证件扫描件</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
