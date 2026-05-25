import { Button, Card, Descriptions, Modal, Space, Table, Typography, Upload, message } from "antd";
import type { UploadProps, TableColumnsType } from "antd";
import { ArrowLeftOutlined, QrcodeOutlined, UploadOutlined, EyeOutlined, ReloadOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, getErrorMessage, getProjectAttachmentQr, getProjectAttachments, getProjectDetail, uploadProjectAttachment } from "../api";
import type { Employee, ProjectAttachment, ProjectDetail } from "../types";

function storageUrl(attachment: ProjectAttachment) {
  return `/storage/${attachment.path}`;
}

function boolLabel(v: unknown) {
  if (v === true) return "是";
  if (v === false) return "否";
  return "-";
}

export function ProjectDetailPage() {
  const { id } = useParams();
  const projectId = id || "";
  const nav = useNavigate();

  const [loading, setLoading] = useState(false);
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [attachments, setAttachments] = useState<ProjectAttachment[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [qrOpen, setQrOpen] = useState(false);
  const [qrData, setQrData] = useState<{ token: string; expiresAt: string; url: string; qrDataUrl: string } | null>(null);

  async function refresh() {
    if (!projectId) return;
    setLoading(true);
    try {
      const [p, atts] = await Promise.all([getProjectDetail(projectId), getProjectAttachments(projectId)]);
      setProject(p);
      setAttachments(atts);
    } catch (e) {
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [projectId]);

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

  const employeeMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);

  async function openQr() {
    try {
      const baseUrl = window.location.origin;
      const res = await getProjectAttachmentQr(projectId, baseUrl);
      setQrData(res);
      setQrOpen(true);
    } catch (e) {
      message.error(getErrorMessage(e));
    }
  }

  const attachmentColumns: TableColumnsType<ProjectAttachment> = [
    { title: "文件名", dataIndex: "originalName" },
    { title: "来源", dataIndex: "source", width: 90 },
    { title: "大小", dataIndex: "size", width: 120, render: (v: number) => `${Math.round((v || 0) / 1024)} KB` },
    { title: "上传时间", dataIndex: "uploadedAt", width: 180, render: (v: string) => (v ? v.replace("T", " ").slice(0, 19) : "-") },
    {
      title: "操作",
      width: 120,
      render: (_: unknown, r: ProjectAttachment) => (
        <Button type="link" icon={<EyeOutlined />} onClick={() => window.open(storageUrl(r), "_blank")}>
          查看
        </Button>
      )
    }
  ];

  const uploadProps: UploadProps = {
    multiple: false,
    showUploadList: false,
    customRequest: async (options: Parameters<NonNullable<UploadProps["customRequest"]>>[0]) => {
      const { file, onSuccess, onError } = options;
      try {
        const res = await uploadProjectAttachment(projectId, file as File);
        onSuccess?.(res);
        message.success("附件已上传");
        await refresh();
      } catch (err) {
        onError?.(err as Error);
        message.error(getErrorMessage(err));
      }
    }
  };

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => nav("/projects")}>
            返回列表
          </Button>
          <Typography.Title level={4} style={{ margin: 0 }}>
            项目详情
          </Typography.Title>
        </Space>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => void refresh()}>
            刷新
          </Button>
        </Space>
      </Space>

      <Card style={{ marginTop: 12 }} loading={loading}>
        <Descriptions
          bordered
          column={{ xs: 1, sm: 2, md: 2, lg: 2 }}
          size="small"
          labelStyle={{ width: 140 }}
        >
          <Descriptions.Item label="工程名称">{project?.name || "-"}</Descriptions.Item>
          <Descriptions.Item label="合同编号">{project?.contractNo || "-"}</Descriptions.Item>
          <Descriptions.Item label="年度">{project?.year ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="数量">{project?.quantity ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="建设单位">{project?.ownerUnit || "-"}</Descriptions.Item>
          <Descriptions.Item label="工程地点">{project?.location || "-"}</Descriptions.Item>
          <Descriptions.Item label="项目类别">{project?.projectCategory || project?.projectType || "-"}</Descriptions.Item>
          <Descriptions.Item label="建筑面积">{project?.buildingArea ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="结构形式">{project?.structureForm || "-"}</Descriptions.Item>
          <Descriptions.Item label="层数">{project?.floors ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="工程造价（万）">{project?.costWan ?? "-"}</Descriptions.Item>
          <Descriptions.Item label="质量">{project?.quality || "-"}</Descriptions.Item>
          <Descriptions.Item label="开工日期">{project?.startDate || "-"}</Descriptions.Item>
          <Descriptions.Item label="竣工日期">{project?.endDate || "-"}</Descriptions.Item>
          <Descriptions.Item label="项目经理">
            {project?.projectManager
              ? employeeMap.get(project.projectManager)?.name
                ? `${employeeMap.get(project.projectManager)!.name}（${employeeMap.get(project.projectManager)!.empNo}）`
                : project.projectManager
              : "-"}
          </Descriptions.Item>
          <Descriptions.Item label="签订日期">{project?.signDate || "-"}</Descriptions.Item>
          <Descriptions.Item label="施工单位">{project?.contractor || project?.constructionUnit || "-"}</Descriptions.Item>
          <Descriptions.Item label="是否备案">{boolLabel(project?.isFiled)}</Descriptions.Item>
          <Descriptions.Item label="是否有中标通知书">{boolLabel(project?.hasBidNotice)}</Descriptions.Item>
          <Descriptions.Item label="借用状态">{project?.borrowStatus || "-"}</Descriptions.Item>
          <Descriptions.Item label="当前借用人">{project?.currentBorrower || "-"}</Descriptions.Item>
          <Descriptions.Item label="当前借用单位">{project?.currentBorrowUnit || "-"}</Descriptions.Item>
          <Descriptions.Item label="当前阶段">{project?.stage || "-"}</Descriptions.Item>
          <Descriptions.Item label="跟踪单位">{project?.trackingOrg || "-"}</Descriptions.Item>
          <Descriptions.Item label="跟踪人">{project?.tracker || "-"}</Descriptions.Item>
          <Descriptions.Item label="经营模式">{project?.businessMode || "-"}</Descriptions.Item>
          <Descriptions.Item label="备注" span={2}>
            {project?.remark || "-"}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card
        style={{ marginTop: 12 }}
        title="附件协同管理"
        extra={
          <Space>
            <Upload {...uploadProps}>
              <Button icon={<UploadOutlined />}>PC端上传</Button>
            </Upload>
            <Button icon={<QrcodeOutlined />} onClick={() => void openQr()}>
              扫码上传
            </Button>
          </Space>
        }
      >

        <Table
          rowKey="id"
          dataSource={attachments}
          pagination={{ pageSize: 10 }}
          columns={attachmentColumns}
          size="middle"
          sticky
        />
      </Card>

      <Modal
        title="手机扫码上传"
        open={qrOpen}
        onCancel={() => setQrOpen(false)}
        footer={null}
        destroyOnHidden
        centered
      >
        {qrData ? (
          <div style={{ textAlign: "center" }}>
            <img src={qrData.qrDataUrl} style={{ width: 280, height: 280 }} />
            <div style={{ marginTop: 8, color: "#666" }}>有效期至：{qrData.expiresAt.replace("T", " ").slice(0, 19)}</div>
            <div style={{ marginTop: 8 }}>
              <Button type="link" onClick={() => window.open(qrData.url, "_blank")}>
                打开手机上传页面
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
