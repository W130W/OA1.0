import { Button, Card, Form, Input, Modal, Space, Table, Typography, Upload, message } from "antd";
import type { UploadFile } from "antd";
import { EyeOutlined, PlusOutlined, ReloadOutlined, UploadOutlined, EditOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useState } from "react";
import { createCompanyLicense, getCompanyLicenses, getErrorMessage, updateCompanyLicense, uploadFile } from "../api";
import type { CompanyLicense, UploadedFile } from "../types";
import { useAuth } from "../user";

type LicenseForm = Omit<CompanyLicense, "id" | "createdAt" | "updatedAt">;

export function CompanyLicensesPage() {
  const { user } = useAuth();
  const isBoss = user?.role === "boss";

  const [rows, setRows] = useState<CompanyLicense[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<CompanyLicense | null>(null);
  const [fileList, setFileList] = useState<Array<UploadFile<UploadedFile>>>([]);
  const [form] = Form.useForm<LicenseForm>();

  async function refresh() {
    setLoading(true);
    try {
      const list = await getCompanyLicenses();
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

  function startCreate() {
    setEditing(null);
    form.resetFields();
    setFileList([]);
    setOpen(true);
  }

  function startEdit(r: CompanyLicense) {
    setEditing(r);
    form.setFieldsValue({
      name: r.name,
      type: r.type,
      number: r.number,
      issueOrg: r.issueOrg,
      issueDate: r.issueDate,
      expireDate: r.expireDate,
      remark: r.remark,
      attachments: r.attachments
    });
    const atts = r.attachments || [];
    setFileList(
      atts.map((a) => ({
        uid: a.id,
        name: a.name,
        status: "done",
        url: a.url,
        response: a
      }))
    );
    setOpen(true);
  }

  async function submit() {
    const values = await form.validateFields();
    const attachments = fileList.map((f) => f.response).filter(Boolean) as UploadedFile[];
    setSubmitting(true);
    try {
      if (editing) {
        await updateCompanyLicense(editing.id, { ...values, attachments });
        message.success("已更新企业证照");
      } else {
        await createCompanyLicense({ ...values, attachments });
        message.success("已新增企业证照");
      }
      setOpen(false);
      await refresh();
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  const columns = useMemo(() => {
    return [
      { title: "证照名称", dataIndex: "name", width: 220 },
      { title: "证照类型", dataIndex: "type", width: 160 },
      { title: "证照编号", dataIndex: "number", width: 180, render: (v: unknown) => (v as string) || "-" },
      { title: "发证机关", dataIndex: "issueOrg", width: 180, render: (v: unknown) => (v as string) || "-" },
      { title: "发证日期", dataIndex: "issueDate", width: 140, render: (v: unknown) => (v as string) || "-" },
      { title: "到期日期", dataIndex: "expireDate", width: 140, render: (v: unknown) => (v as string) || "-" },
      {
        title: "附件",
        dataIndex: "attachments",
        width: 140,
        render: (atts: UploadedFile[] | undefined) => {
          if (!atts || atts.length === 0) return "-";
          return (
            <Space>
              {atts.map((f) => (
                <Button key={f.id} type="link" size="small" icon={<EyeOutlined />} onClick={() => window.open(f.url, "_blank")}>
                  查看
                </Button>
              ))}
            </Space>
          );
        }
      },
      { title: "备注", dataIndex: "remark", width: 200, render: (v: unknown) => (v as string) || "-" },
      isBoss
        ? {
            title: "操作",
            key: "action",
            fixed: "right" as const,
            width: 110,
            render: (_: unknown, r: CompanyLicense) => (
              <Button size="small" icon={<EditOutlined />} onClick={() => startEdit(r)}>
                编辑
              </Button>
            )
          }
        : null
    ].filter(Boolean);
  }, [isBoss]);

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          证照管理 - 企业证照大厅
        </Typography.Title>
        <Space>
          {isBoss ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={startCreate}>
              上传/新增
            </Button>
          ) : null}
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
          scroll={{ x: 1300 }}
          columns={columns as any}
        />
      </Card>

      <Modal
        title={editing ? "编辑企业证照" : "上传/新增企业证照"}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        okText="保存"
        cancelText="取消"
        confirmLoading={submitting}
        width={860}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="name" label="证照名称" rules={[{ required: true }]} style={{ flex: 2 }}>
              <Input />
            </Form.Item>
            <Form.Item name="type" label="证照类型" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Input placeholder="如：营业执照/资质证书" />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
            <Form.Item name="number" label="证照编号" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
            <Form.Item name="issueOrg" label="发证机关" style={{ flex: 1 }}>
              <Input />
            </Form.Item>
          </Space>

          <Space style={{ width: "100%" }} size={16} align="start">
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

          <Form.Item label="附件">
            <Upload
              fileList={fileList}
              onRemove={(file) => {
                setFileList((prev) => prev.filter((x) => x.uid !== file.uid));
                return true;
              }}
              customRequest={async (options) => {
                const { file, onSuccess, onError } = options;
                try {
                  const res = await uploadFile(file as File);
                  setFileList((prev) => [
                    ...prev,
                    {
                      uid: res.id,
                      name: res.name,
                      status: "done",
                      url: res.url,
                      response: res
                    }
                  ]);
                  onSuccess?.(res);
                } catch (err) {
                  onError?.(err as Error);
                  message.error(getErrorMessage(err));
                }
              }}
            >
              <Button disabled={!isBoss} icon={<UploadOutlined />}>
                选择文件上传
              </Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

