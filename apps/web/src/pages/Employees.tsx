import { Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Typography, message } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import type { Department, Employee } from "../types";

type EmployeeForm = Partial<Employee> & { empNo: string; name: string };

export function EmployeesPage() {
  const [sp, setSp] = useSearchParams();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form] = Form.useForm<EmployeeForm>();
  const [filters, setFilters] = useState<{ q: string; departmentId?: string; rosterStatus?: string }>({
    q: "",
    departmentId: undefined,
    rosterStatus: undefined
  });

  const deptOptions = useMemo(
    () => departments.map((d) => ({ value: d.id, label: d.name })),
    [departments]
  );

  async function refresh(next?: Partial<typeof filters>) {
    setLoading(true);
    try {
      const f = { ...filters, ...(next || {}) };
      setFilters(f);
      const qs = new URLSearchParams();
      if (f.q.trim()) qs.set("q", f.q.trim());
      if (f.departmentId) qs.set("departmentId", f.departmentId);
      if (f.rosterStatus) qs.set("rosterStatus", f.rosterStatus);
      const [emps, depts] = await Promise.all([
        api.get<Employee[]>(`/api/employees?${qs.toString()}`),
        api.get<Department[]>("/api/departments")
      ]);
      setEmployees(emps.data);
      setDepartments(depts.data);

      const focusId = sp.get("focus");
      if (focusId) {
        const hit = emps.data.find((e) => e.id === focusId);
        if (hit) startEdit(hit);
        const nextSp = new URLSearchParams(sp);
        nextSp.delete("focus");
        setSp(nextSp, { replace: true });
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

  function startCreate() {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      rosterStatus: "在册",
      postStatus: "在岗",
      isRehire: false,
      gender: "男"
    });
    setOpen(true);
  }

  function startEdit(emp: Employee) {
    setEditing(emp);
    form.resetFields();
    form.setFieldsValue(emp);
    setOpen(true);
  }

  async function submit() {
    const values = await form.validateFields();
    try {
      if (editing) {
        await api.put(`/api/employees/${editing.id}`, values);
        message.success("已更新");
      } else {
        await api.post("/api/employees", values);
        message.success("已创建");
      }
      setOpen(false);
      await refresh();
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  }

  async function remove(emp: Employee) {
    try {
      await api.delete(`/api/employees/${emp.id}`);
      message.success("已删除");
      if (editing?.id === emp.id) setOpen(false);
      await refresh();
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  }

  const deptMap = useMemo(() => new Map(departments.map((d) => [d.id, d.name])), [departments]);

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          员工花名册
        </Typography.Title>
        <Button type="primary" onClick={startCreate}>
          新增员工
        </Button>
      </Space>

      <Space style={{ margin: "12px 0", width: "100%" }} wrap>
        <Input
          style={{ width: 260 }}
          allowClear
          placeholder="搜索：姓名/工号/电话/部门"
          value={filters.q}
          onChange={(e) => void refresh({ q: e.target.value })}
        />
        <Select
          style={{ width: 200 }}
          allowClear
          placeholder="部门"
          value={filters.departmentId}
          options={deptOptions}
          showSearch
          optionFilterProp="label"
          onChange={(v) => void refresh({ departmentId: v })}
        />
        <Select
          style={{ width: 140 }}
          allowClear
          placeholder="在册状态"
          value={filters.rosterStatus}
          options={[
            { value: "在册", label: "在册" },
            { value: "离职", label: "离职" },
            { value: "退休", label: "退休" }
          ]}
          onChange={(v) => void refresh({ rosterStatus: v })}
        />
        <Button onClick={() => void refresh()}>刷新</Button>
      </Space>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={employees}
        pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (total) => `共 ${total} 条记录` }}
        scroll={{ x: 1400 }}
        size="middle"
        columns={[
          { title: "工号", dataIndex: "empNo", width: 120, fixed: "left" },
          { title: "姓名", dataIndex: "name", width: 140, fixed: "left" },
          {
            title: "在职状况",
            width: 140,
            render: (_, r) => `${r.rosterStatus}${r.postStatus ? `/${r.postStatus}` : ""}${r.isRehire ? "/返聘" : ""}`
          },
          { title: "身份证号", dataIndex: "idCard", width: 200 },
          { title: "性别", dataIndex: "gender", width: 80 },
          { title: "民族", dataIndex: "ethnicity", width: 100 },
          { title: "婚姻状况", dataIndex: "maritalStatus", width: 120 },
          { title: "政治面貌", dataIndex: "politicalStatus", width: 120 },
          { title: "移动电话", dataIndex: "mobile", width: 140 },
          { title: "入本单位时间", dataIndex: "joinDate", width: 140 },
          { title: "学历", dataIndex: "education", width: 120 },
          { title: "专业", dataIndex: "major", width: 160 },
          { title: "所属部门", width: 140, render: (_, r) => (r.departmentId ? deptMap.get(r.departmentId) : "") },
          { title: "职务", dataIndex: "jobTitle", width: 140 },
          { title: "岗位", dataIndex: "position", width: 140 },
          {
            title: "操作",
            width: 120,
            fixed: "right",
            render: (_, r) => (
              <Space>
                <Button size="small" onClick={() => startEdit(r)}>
                  编辑
                </Button>
                <Popconfirm title="确定删除该员工吗？" okText="删除" cancelText="取消" onConfirm={() => void remove(r)}>
                  <Button size="small" danger>
                    删除
                  </Button>
                </Popconfirm>
              </Space>
            )
          }
        ]}
      />

      <Modal
        title={editing ? "编辑员工" : "新增员工"}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        okText="保存"
        cancelText="取消"
        destroyOnHidden
        width={760}
      >
        <Form<EmployeeForm> form={form} layout="vertical" preserve={false}>
          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="empNo" label="工号" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="name" label="姓名" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="departmentId" label="所属部门">
              <Select options={deptOptions} allowClear showSearch optionFilterProp="label" />
            </Form.Item>
          </Space>
          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="rosterStatus" label="在册状态" rules={[{ required: true }]}>
              <Select
                options={[
                  { value: "在册", label: "在册" },
                  { value: "离职", label: "离职" },
                  { value: "退休", label: "退休" }
                ]}
              />
            </Form.Item>
            <Form.Item name="postStatus" label="在岗状态">
              <Select
                allowClear
                options={[
                  { value: "在岗", label: "在岗" },
                  { value: "待岗", label: "待岗" }
                ]}
              />
            </Form.Item>
            <Form.Item name="isRehire" label="是否返聘" rules={[{ required: true }]}>
              <Select options={[{ value: true, label: "是" }, { value: false, label: "否" }]} />
            </Form.Item>
            <Form.Item name="gender" label="性别">
              <Select options={[{ value: "男", label: "男" }, { value: "女", label: "女" }]} />
            </Form.Item>
          </Space>
          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="idCard" label="身份证号">
              <Input />
            </Form.Item>
            <Form.Item name="mobile" label="移动电话">
              <Input />
            </Form.Item>
            <Form.Item name="joinDate" label="入本单位时间">
              <Input placeholder="YYYY-MM-DD" />
            </Form.Item>
          </Space>
          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="education" label="学历">
              <Input placeholder="例如：本科" />
            </Form.Item>
            <Form.Item name="major" label="专业">
              <Input placeholder="例如：计算机科学与技术" />
            </Form.Item>
            <Form.Item name="jobTitle" label="职务">
              <Input />
            </Form.Item>
            <Form.Item name="position" label="岗位">
              <Input />
            </Form.Item>
          </Space>
          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="ethnicity" label="民族">
              <Input placeholder="例如：汉族" />
            </Form.Item>
            <Form.Item name="maritalStatus" label="婚姻状况">
              <Select options={[{ value: "未婚", label: "未婚" }, { value: "已婚", label: "已婚" }]} />
            </Form.Item>
            <Form.Item name="politicalStatus" label="政治面貌">
              <Select options={[
                { label: '群众', value: '群众' },
                { label: '共青团员', value: '共青团员' },
                { label: '中共党员', value: '中共党员' },
                { label: '其他', value: '其他' }
              ]} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  );
}
