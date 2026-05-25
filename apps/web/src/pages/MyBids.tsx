import { Card, Space, Typography, Table, Tag, Empty, Spin, message } from "antd";
import { HistoryOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { getMyBids, getErrorMessage } from "../api";

type Bid = {
  id: string;
  name: string;
  data?: { projectName?: string; bidPrice?: number; status?: string };
  createdAt?: string;
};

export function MyBidsPage() {
  const [loading, setLoading] = useState(false);
  const [bids, setBids] = useState<Bid[]>([]);

  async function fetchData() {
    setLoading(true);
    try {
      const bidList = await getMyBids();
      setBids(bidList as Bid[]);
    } catch (err) {
      message.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchData();
  }, []);

  if (loading) {
    return <div style={{ textAlign: 'center', padding: '50px' }}><Spin size="large" /></div>;
  }

  return (
    <div>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        我的投标记录
      </Typography.Title>
      
      <Card title={<Space><HistoryOutlined /><span>投标历史</span></Space>} styles={{ body: { padding: 0 } }}>
        <Table
          dataSource={bids}
          pagination={{ pageSize: 10 }}
          rowKey="id"
          columns={[
            { title: '投标名称', dataIndex: 'name' },
            { 
              title: '关联项目', 
              dataIndex: 'projectName', 
              render: (_: unknown, record: Bid) => record.data?.projectName || record.name 
            },
            { 
              title: '投标金额(万)', 
              dataIndex: 'bidPrice', 
              render: (_: unknown, record: Bid) => record.data?.bidPrice ?? '-' 
            },
            { 
              title: '状态', 
              dataIndex: 'status', 
              render: (_: unknown, record: Bid) => <Tag color="blue">{record.data?.status || '进行中'}</Tag> 
            },
            { 
              title: '提交日期', 
              dataIndex: 'createdAt', 
              render: (d: string | undefined) => d?.slice(0, 10) 
            },
          ]}
          locale={{ emptyText: <Empty description="暂无投标记录" /> }}
        />
      </Card>
    </div>
  );
}
