import { Card, Col, Drawer, Row, Space, Table, Typography } from "antd";
import * as echarts from "echarts";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, getErrorMessage } from "../api";
import type { Employee, HrOverview } from "../types";

type Drill = { title: string; params: Record<string, string> } | null;

type HrCharts = {
  postStatusCounts: Array<{ name: string; count: number }>;
  departmentCounts: Array<{ name: string; count: number }>;
  monthlyTrend: Array<{ month: string; 入职: number; 离职: number; 转正: number; 内部调动: number }>;
};

export function HrOverviewPage() {
  const [overview, setOverview] = useState<HrOverview | null>(null);
  const [charts, setCharts] = useState<HrCharts | null>(null);
  const [drill, setDrill] = useState<Drill>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const postRef = useRef<HTMLDivElement | null>(null);
  const deptRef = useRef<HTMLDivElement | null>(null);
  const trendRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [res, c] = await Promise.all([
          api.get<HrOverview>("/api/hr/overview"),
          api.get<HrCharts>("/api/hr/overview/charts")
        ]);
        setOverview(res.data);
        setCharts(c.data);
      } catch (e) {
        throw new Error(getErrorMessage(e));
      }
    })();
  }, []);

  useEffect(() => {
    void (async () => {
      if (!drill) return;
      try {
        const query = new URLSearchParams(drill.params);
        const res = await api.get<Employee[]>(`/api/hr/overview/drill?${query.toString()}`);
        setEmployees(res.data);
      } catch (e) {
        setEmployees([]);
        throw new Error(getErrorMessage(e));
      }
    })();
  }, [drill]);

  const cards = useMemo(() => {
    if (!overview) return [];
    return [
      { label: "在册人数", value: overview.inRoster, onClick: () => setDrill({ title: "在册人员", params: { rosterStatus: "在册" } }) },
      { label: "在岗人数", value: overview.onPost, onClick: () => setDrill({ title: "在岗人员", params: { rosterStatus: "在册", postStatus: "在岗" } }) },
      { label: "待岗人数", value: overview.waiting, onClick: () => setDrill({ title: "待岗人员", params: { rosterStatus: "在册", postStatus: "待岗" } }) },
      { label: "返聘人数", value: overview.rehire, onClick: () => setDrill({ title: "返聘人员", params: { rosterStatus: "在册", isRehire: "true" } }) },
      { label: "本月入职", value: overview.thisMonthHire, onClick: () => setDrill({ title: "本月入职人员", params: { changeType: "入职" } }) },
      { label: "本月转正", value: overview.thisMonthRegular, onClick: () => setDrill({ title: "本月转正人员", params: { changeType: "转正" } }) },
      { label: "本月离职", value: overview.thisMonthLeave, onClick: () => setDrill({ title: "本月离职人员", params: { changeType: "离职" } }) },
      { label: "本月退休", value: overview.thisMonthRetire, onClick: () => setDrill({ title: "本月退休人员", params: { changeType: "退休" } }) },
      { label: "内部调动人数", value: overview.thisMonthTransfer, onClick: () => setDrill({ title: "本月内部调动人员", params: { changeType: "内部调动" } }) }
    ];
  }, [overview]);

  useEffect(() => {
    if (!charts) return;

    const postEl = postRef.current;
    const deptEl = deptRef.current;
    const trendEl = trendRef.current;
    if (!postEl || !deptEl || !trendEl) return;

    const postChart = echarts.init(postEl);
    const deptChart = echarts.init(deptEl);
    const trendChart = echarts.init(trendEl);

    postChart.setOption({
      tooltip: { trigger: "item" },
      legend: {
        orient: 'vertical',
        left: 'left',
        type: 'scroll',
        textStyle: { fontSize: 12 }
      },
      series: [
        {
          type: "pie",
          radius: ["30%", "50%"],
          center: ["60%", "50%"],
          avoidLabelOverlap: false,
          label: { show: false },
          labelLine: { show: false },
          data: charts.postStatusCounts.map((x) => ({ name: x.name, value: x.count }))
        }
      ]
    });

    deptChart.setOption({
      tooltip: { trigger: "item" },
      legend: {
        orient: 'vertical',
        left: 'left',
        type: 'scroll',
        textStyle: { fontSize: 12 }
      },
      series: [
        {
          type: "pie",
          radius: "50%",
          center: ["60%", "50%"],
          avoidLabelOverlap: false,
          label: { show: false },
          labelLine: { show: false },
          data: charts.departmentCounts.slice(0, 10).map((x) => ({ name: x.name, value: x.count }))
        }
      ]
    });

    trendChart.setOption({
      tooltip: { trigger: "axis" },
      legend: { 
        data: ["入职", "离职", "转正", "内部调动"],
        type: 'scroll',
        top: 0
      },
      grid: { left: 40, right: 20, top: 40, bottom: 40 },
      xAxis: { type: "category", data: charts.monthlyTrend.map((m) => m.month) },
      yAxis: { type: "value", minInterval: 1 },
      series: [
        { name: "入职", type: "line", data: charts.monthlyTrend.map((m) => m.入职) },
        { name: "离职", type: "line", data: charts.monthlyTrend.map((m) => m.离职) },
        { name: "转正", type: "line", data: charts.monthlyTrend.map((m) => m.转正) },
        { name: "内部调动", type: "line", data: charts.monthlyTrend.map((m) => m.内部调动) }
      ]
    });

    const onResize = () => {
      postChart.resize();
      deptChart.resize();
      trendChart.resize();
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      postChart.dispose();
      deptChart.dispose();
      trendChart.dispose();
    };
  }, [charts]);

  return (
    <div>
      <div
        style={{
          borderRadius: 12,
          padding: 16,
          background: "linear-gradient(135deg, var(--oa-primary) 0%, #69b1ff 100%)",
          boxShadow: "0 10px 26px rgba(var(--oa-primary-rgb), 0.18)"
        }}
      >
        <Space direction="vertical" size={6} style={{ width: "100%" }}>
          <Space style={{ width: "100%", justifyContent: "space-between" }} align="baseline">
            <Typography.Title level={4} style={{ margin: 0, color: "#fff" }}>
              人事信息总览
            </Typography.Title>
            <div style={{ color: "rgba(255,255,255,0.9)", fontSize: 12 }}>点击指标可下钻到人员明细</div>
          </Space>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 12,
              marginTop: 8
            }}
          >
            {cards.map((c) => (
                <div
                  key={c.label}
                  onClick={c.onClick}
                  className="hr-data-card"
                >
                  <div style={{ color: "rgba(255,255,255,0.9)", fontSize: 13 }}>{c.label}</div>
                  <div style={{ marginTop: 6, color: "#fff", fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>
                    {c.value}
                  </div>
                </div>
              ))}
          </div>
        </Space>
      </div>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={8}>
          <Card title="在岗分布">
            <div ref={postRef} style={{ height: 260 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="部门人员比例">
            <div ref={deptRef} style={{ height: 260 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="异动趋势（近6个月）">
            <div ref={trendRef} style={{ height: 260 }} />
          </Card>
        </Col>
      </Row>

      <Drawer
        width={820}
        title={drill?.title}
        open={!!drill}
        onClose={() => {
          setDrill(null);
          setEmployees([]);
        }}
      >
        <Space style={{ marginBottom: 8 }}>
          <span style={{ color: "#999" }}>点击总览卡片可下钻到人员明细</span>
        </Space>
        <Table
          rowKey="id"
          dataSource={employees}
          pagination={{ pageSize: 20 }}
          columns={[
            { title: "工号", dataIndex: "empNo", width: 120 },
            { title: "姓名", dataIndex: "name", width: 140 },
            { title: "在职状况", render: (_, r) => `${r.rosterStatus}${r.postStatus ? `/${r.postStatus}` : ""}${r.isRehire ? "/返聘" : ""}` },
            { title: "移动电话", dataIndex: "mobile" }
          ]}
        />
      </Drawer>
    </div>
  );
}
