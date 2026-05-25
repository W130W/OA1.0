import { Card, Input, Select, Space, Table, Typography, message, Button } from "antd";
import { EyeOutlined, ReloadOutlined } from "@ant-design/icons";
import { useEffect, useMemo, useState } from "react";
import { api, getErrorMessage } from "../api";
import type { EmployeeCertificate, UploadedFile } from "../types";

const typeOptions = {
  注册类: ["一级建造师", "二级建造师", "一级造价师", "二级造价师", "注册安全工程师"],
  岗位类: ["安全员A本", "安全员B本", "安全员C本"],
  职称类: ["工程系列初级", "工程系列中级", "工程系列高级职称"]
} as const;

export function CertificatesLedgerPage() {
  const [rows, setRows] = useState<EmployeeCertificate[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<{ category?: EmployeeCertificate["category"] | "全部"; type?: string; keyword: string }>({
    category: "全部",
    type: undefined,
    keyword: ""
  });

  async function refresh(next?: Partial<typeof filters>) {
    setLoading(true);
    try {
      const f = { ...filters, ...(next || {}) };
      setFilters(f);

      const qs = new URLSearchParams();
      if (f.category && f.category !== "全部") qs.set("category", f.category);
      if (f.type) qs.set("type", f.type);

      const certs = await api.get<EmployeeCertificate[]>(`/api/certificates/employees?${qs.toString()}`);
      setRows(certs.data);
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

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          证照管理 - 人员证书台账
        </Typography.Title>
        <Button icon={<ReloadOutlined />} onClick={() => void refresh()}>
          刷新
        </Button>
      </Space>

      <Card style={{ marginTop: 12 }}>
        <Space style={{ marginBottom: 12, width: "100%" }} wrap>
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
          scroll={{ x: 1200 }}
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
      </Card>
    </div>
  );
}

