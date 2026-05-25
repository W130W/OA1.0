import { Button, Card, Descriptions, Space, Steps, Typography, message } from "antd";
import { ArrowLeftOutlined, ReloadOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getErrorMessage, getWorkflowTracking } from "../api";
import type { WorkflowTracking } from "../types";

function toStepStatus(s: string): "wait" | "process" | "finish" | "error" {
  if (s === "待办") return "process";
  if (s === "已通过") return "finish";
  if (s === "已驳回") return "error";
  return "wait";
}

export function ApprovalDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);
  const [tracking, setTracking] = useState<WorkflowTracking | null>(null);

  async function refresh() {
    if (!id) return;
    setLoading(true);
    try {
      const res = await getWorkflowTracking(id);
      setTracking(res);
    } catch (e) {
      setTracking(null);
      message.error(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [id]);

  const items = useMemo(() => {
    if (!tracking) return [];
    return tracking.tasks.map((t) => {
      const descParts: string[] = [];
      if (t.departmentName) descParts.push(`部门：${t.departmentName}`);
      if (t.assigneeName) descParts.push(`处理人：${t.assigneeName}`);
      if (t.decidedAt) descParts.push(`时间：${t.decidedAt.slice(0, 16).replace("T", " ")}`);
      if (t.comment) descParts.push(`意见：${t.comment}`);
      return {
        title: t.stepName,
        description: descParts.join("；") || undefined,
        status: toStepStatus(t.status)
      };
    });
  }, [tracking]);

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => nav(-1)}>
            返回
          </Button>
          <Typography.Title level={4} style={{ marginTop: 0, marginBottom: 0 }}>
            审批路径跟踪
          </Typography.Title>
        </Space>
        <Button icon={<ReloadOutlined />} onClick={() => void refresh()} loading={loading}>
          刷新
        </Button>
      </Space>

      <Card style={{ marginTop: 12 }} loading={loading}>
        {tracking ? (
          <>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="标题">{tracking.instance.title}</Descriptions.Item>
              <Descriptions.Item label="业务类型">{tracking.instance.businessType}</Descriptions.Item>
              <Descriptions.Item label="状态">{tracking.instance.status}</Descriptions.Item>
              <Descriptions.Item label="发起时间">
                {tracking.instance.createdAt?.slice(0, 16).replace("T", " ")}
              </Descriptions.Item>
              <Descriptions.Item label="当前环节" span={2}>
                {tracking.current
                  ? `${tracking.current.stepName}${tracking.current.departmentName ? `（${tracking.current.departmentName}）` : ""}${
                      tracking.current.assigneeName ? ` - ${tracking.current.assigneeName}` : ""
                    }`
                  : "已结束"}
              </Descriptions.Item>
            </Descriptions>

            <div style={{ marginTop: 16 }}>
              <Steps direction="vertical" items={items as any} />
            </div>
          </>
        ) : null}
      </Card>
    </div>
  );
}

