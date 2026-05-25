import { Button, Form, Input, Modal, Select, Table, Typography, message, Tag } from "antd";
import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../api";
import type { Employee } from "../types";
import type { UserRole } from "../user";

export function AccountManagementPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form] = Form.useForm();

  async function refresh() {
    setLoading(true);
    try {
      const res = await api.get<Employee[]>("/api/employees");
      setEmployees(res.data);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  function startEdit(emp: Employee) {
    setEditing(emp);
    form.resetFields();
    form.setFieldsValue({
      role: emp.role,
      name: emp.name,
      mobile: emp.mobile
    });
    setOpen(true);
  }

  async function submit() {
    const values = await form.validateFields();
    try {
      if (editing) {
        await api.put(`/api/employees/${editing.id}`, { role: values.role });
        message.success("角色已更新");
        setOpen(false);
        await refresh();
      }
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  }

  const roleLabels: Record<UserRole, string> = {
    admin: "管理员",
    boss: "董事长",
    manager: "项目经理",
    hr: "人事",
    employee: "普通员工"
  };

  const roleColors: Record<UserRole, string> = {
    admin: "red",
    boss: "gold",
    manager: "orange",
    hr: "blue",
    employee: "green"
  };

  return (
    <div>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        账号管理
      </Typography.Title>
      
      <div style={{ marginBottom: 16, color: "#666" }}>
        管理员可在此查看系统所有账号并修改其角色权限。
      </div>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={employees}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: "工号", dataIndex: "empNo", width: 120 },
          { title: "姓名", dataIndex: "name", width: 140 },
          { title: "手机号", dataIndex: "mobile", width: 140 },
          { title: "身份证号", dataIndex: "idCard", width: 200 },
          { 
            title: "当前角色", 
            dataIndex: "role", 
            width: 140,
            render: (role: UserRole) => (
              <Tag color={roleColors[role]}>{roleLabels[role]}</Tag>
            )
          },
          { title: "注册时间", dataIndex: "createdAt", width: 180, render: (v) => v?.slice(0, 16).replace("T", " ") },
          {
            title: "操作",
            width: 120,
            render: (_, r) => (
              <Button type="link" onClick={() => startEdit(r)}>
                修改角色
              </Button>
            )
          }
        ]}
      />

      <Modal
        title="修改用户角色"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        okText="确认修改"
        cancelText="取消"
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item label="姓名" name="name">
            <Input disabled />
          </Form.Item>
          <Form.Item label="手机号" name="mobile">
            <Input disabled />
          </Form.Item>
          <Form.Item name="role" label="分配角色" rules={[{ required: true, message: "请选择角色" }]}>
            <Select
              options={[
                { value: "admin", label: "管理员" },
                { value: "boss", label: "董事长" },
                { value: "manager", label: "项目经理" },
                { value: "hr", label: "人事" },
                { value: "employee", label: "普通员工" }
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
