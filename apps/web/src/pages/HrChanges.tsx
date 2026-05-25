import { Button, DatePicker, Form, Input, Select, Space, Table, Typography, message } from "antd";
import dayjs from "dayjs";
import { useEffect, useMemo, useState } from "react";
import { api, getErrorMessage } from "../api";
import type { Department, Employee } from "../types";

type ChangeRow = {
  id: string;
  employeeId: string;
  type: "入职" | "转正" | "离职" | "退休" | "内部调动" | "返聘";
  effectiveDate: string;
  detail?: Record<string, unknown>;
  createdAt: string;
};

type ChangeForm = {
  employeeId: string;
  type: ChangeRow["type"];
  effectiveDate: dayjs.Dayjs;
  toDepartmentId?: string;
  handoverStatus?: "未交接" | "交接中" | "已交接";
  remark?: string;
};

export function HrChangesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [rows, setRows] = useState<ChangeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm<ChangeForm>();
  const type = Form.useWatch("type", form) as ChangeRow["type"] | undefined;

  const employeeOptions = useMemo(
    () => employees.map((e) => ({ value: e.id, label: `${e.name}（${e.empNo}）` })),
    [employees]
  );
  const deptOptions = useMemo(
    () => departments.map((d) => ({ value: d.id, label: d.name })),
    [departments]
  );

  async function refresh(employeeId?: string) {
    setLoading(true);
    try {
      const [emps, depts] = await Promise.all([
        api.get<Employee[]>("/api/employees"),
        api.get<Department[]>("/api/departments")
      ]);
      setEmployees(emps.data);
      setDepartments(depts.data);
      const eid = employeeId || form.getFieldValue("employeeId") || emps.data[0]?.id;
      if (eid) {
        form.setFieldValue("employeeId", eid);
        const changes = await api.get<ChangeRow[]>(`/api/employee-changes?employeeId=${eid}`);
        setRows(changes.data);
      } else {
        setRows([]);
      }
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function submit() {
    const values = await form.validateFields();
    const effectiveDate = values.effectiveDate.format("YYYY-MM-DD");
    try {
      const emp = employees.find((e) => e.id === values.employeeId);
      await api.post(`/api/employees/${values.employeeId}/changes`, {
        type: values.type,
        effectiveDate,
        detail: {
          remark: values.remark || "",
          handoverStatus: values.handoverStatus || "",
          fromDepartmentId: emp?.departmentId || "",
          toDepartmentId: values.toDepartmentId || ""
        }
      });
      message.success("已录入异动");
      form.setFieldValue("effectiveDate", dayjs());
      form.setFieldValue("remark", "");
      form.setFieldValue("handoverStatus", undefined);
      form.setFieldValue("toDepartmentId", undefined);
      await refresh(values.employeeId);
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  }

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          人员异动管理
        </Typography.Title>
        <Button onClick={() => void refresh()}>刷新</Button>
      </Space>

      <Form<ChangeForm> form={form} layout="inline" style={{ marginBottom: 12 }}>
        <Form.Item name="employeeId" label="员工" rules={[{ required: true }]}>
          <Select
            style={{ width: 260 }}
            options={employeeOptions}
            showSearch
            optionFilterProp="label"
            onChange={(v) => void refresh(v)}
          />
        </Form.Item>
        <Form.Item name="type" label="异动类型" rules={[{ required: true }]}>
          <Select
            style={{ width: 160 }}
            options={[
              { value: "入职", label: "入职" },
              { value: "转正", label: "转正" },
              { value: "离职", label: "离职" },
              { value: "退休", label: "退休" },
              { value: "内部调动", label: "内部调动" },
              { value: "返聘", label: "返聘" }
            ]}
          />
        </Form.Item>
        <Form.Item name="effectiveDate" label="生效日期" rules={[{ required: true }]}>
          <DatePicker />
        </Form.Item>
        {type === "内部调动" ? (
          <Form.Item name="toDepartmentId" label="调入部门" rules={[{ required: true, message: "请选择调入部门" }]}>
            <Select style={{ width: 180 }} options={deptOptions} allowClear showSearch optionFilterProp="label" />
          </Form.Item>
        ) : null}
        {type === "离职" || type === "内部调动" ? (
          <Form.Item name="handoverStatus" label="交接状态">
            <Select
              style={{ width: 140 }}
              allowClear
              options={[
                { value: "未交接", label: "未交接" },
                { value: "交接中", label: "交接中" },
                { value: "已交接", label: "已交接" }
              ]}
            />
          </Form.Item>
        ) : null}
        <Form.Item name="remark" label="备注" style={{ width: "100%" }}>
          <Input.TextArea rows={2} style={{ width: 720 }} />
        </Form.Item>
        <Form.Item>
          <Button type="primary" onClick={() => void submit()}>
            录入
          </Button>
        </Form.Item>
      </Form>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: "异动类型", dataIndex: "type", width: 140 },
          { title: "生效日期", dataIndex: "effectiveDate", width: 160 },
          {
            title: "交接状态",
            width: 120,
            render: (_, r) => String(r.detail?.handoverStatus || "")
          },
          {
            title: "调动去向",
            width: 160,
            render: (_, r) => {
              const toId = String(r.detail?.toDepartmentId || "");
              if (!toId) return "";
              const hit = departments.find((d) => d.id === toId);
              return hit?.name || "";
            }
          },
          {
            title: "备注",
            render: (_, r) => String(r.detail?.remark || "")
          },
          { title: "录入时间", dataIndex: "createdAt", width: 220 }
        ]}
      />
    </div>
  );
}
