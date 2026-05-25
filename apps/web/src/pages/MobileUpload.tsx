import { Button, Card, Space, Typography, Upload, message } from "antd";
import type { UploadProps } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { getErrorMessage, uploadProjectAttachmentMobile } from "../api";

function useQuery() {
  const { search } = useLocation();
  return useMemo(() => new URLSearchParams(search), [search]);
}

export function MobileUploadPage() {
  const query = useQuery();
  const projectId = query.get("projectId") || "";
  const token = query.get("token") || "";
  const [uploading, setUploading] = useState(false);

  const ready = Boolean(projectId && token);

  return (
    <div style={{ maxWidth: 520, margin: "0 auto", padding: 16 }}>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        项目附件上传
      </Typography.Title>

      <Card>
        <div style={{ color: "#666", marginBottom: 12 }}>
          {ready ? `项目ID：${projectId}` : "缺少参数：projectId / token"}
        </div>

        <Upload
          multiple={false}
          disabled={!ready || uploading}
          showUploadList={false}
          accept="image/*,application/pdf"
          customRequest={async (options: Parameters<NonNullable<UploadProps["customRequest"]>>[0]) => {
            const { file, onSuccess, onError } = options;
            setUploading(true);
            try {
              const res = await uploadProjectAttachmentMobile({ projectId, token, file: file as File });
              onSuccess?.(res);
              message.success("上传成功");
            } catch (e) {
              onError?.(e as Error);
              message.error(getErrorMessage(e));
            } finally {
              setUploading(false);
            }
          }}
        >
          <Space direction="vertical" style={{ width: "100%" }}>
            <Button type="primary" icon={<UploadOutlined />} block loading={uploading} disabled={!ready}>
              拍照或选择文件上传
            </Button>
            <div style={{ color: "#999", fontSize: 12 }}>
              建议使用清晰扫描件/原图，避免模糊、倒置、镜像。
            </div>
          </Space>
        </Upload>
      </Card>
    </div>
  );
}
