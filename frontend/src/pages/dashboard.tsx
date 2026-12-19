import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Plus,
  ArrowUpRight,
  Layers3,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
  BarChart,
} from 'recharts';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import {
  Badge,
  Empty,
  Failure,
  Loading,
  PageTitle,
  Panel,
} from '../components/shared';
import { Button } from '../components/ui/button';
import {
  date,
  label,
  type Analytics,
  type Incident,
  type Page,
} from '../types';

function duration(ms: number | null) {
  return ms === null ? '—' : (ms / 3600000).toFixed(1) + ' h';
}
function Metric({
  title,
  value,
  icon: Icon,
  tone,
  hint,
}: {
  title: string;
  value: string | number;
  icon: typeof Activity;
  tone: string;
  hint: string;
}) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{title}</span>
        <span className={'metric-icon ' + tone}>
          <Icon size={19} />
        </span>
      </div>
      <strong>{value}</strong>
      <small>{hint}</small>
    </div>
  );
}
export function DashboardPage() {
  return <Dashboard analyticsOnly={false} />;
}
export function AnalyticsPage() {
  return <Dashboard analyticsOnly />;
}
function Dashboard({ analyticsOnly }: { analyticsOnly: boolean }) {
  const { user } = useAuth();
  const metrics = useQuery({
    queryKey: ['analytics'],
    queryFn: () => api<Analytics>('/analytics/overview'),
  });
  const recent = useQuery({
    queryKey: ['incidents', 'recent'],
    queryFn: () => api<Page<Incident>>('/incidents?limit=5'),
    enabled: !analyticsOnly,
  });
  const data = metrics.data;
  const title = analyticsOnly ? 'Incident analytics' : 'Dashboard';
  return (
    <>
      <PageTitle
        eyebrow={analyticsOnly ? 'INSIGHTS' : 'WORKSPACE OVERVIEW'}
        title={title}
        description={
          analyticsOnly
            ? 'Explore incident trends and service-level performance.'
            : 'Your ' +
              (user?.role === 'ADMIN' ? 'system-wide' : 'personal') +
              ' incident activity at a glance.'
        }
        action={
          !analyticsOnly && user?.role === 'REPORTER' ? (
            <Button asChild>
              <Link to="/incidents/new">
                <Plus size={18} /> Report incident
              </Link>
            </Button>
          ) : undefined
        }
      />
      {metrics.isLoading ? (
        <Loading />
      ) : metrics.error ? (
        <Failure error={metrics.error} retry={() => void metrics.refetch()} />
      ) : (
        data && (
          <>
            <div className="metrics-grid">
              <Metric
                title="Total incidents"
                value={data.total}
                icon={Layers3}
                tone="blue"
                hint="All recorded incidents"
              />
              <Metric
                title="Overdue"
                value={data.overdue}
                icon={AlertTriangle}
                tone="amber"
                hint="Past SLA deadline"
              />
              <Metric
                title="Resolved"
                value={data.resolved}
                icon={CheckCircle2}
                tone="green"
                hint="Resolved or closed"
              />
              <Metric
                title="SLA compliance"
                value={
                  data.slaCompliance === null
                    ? '—'
                    : Math.round(data.slaCompliance * 100) + '%'
                }
                icon={Clock3}
                tone="purple"
                hint="Of eligible resolutions"
              />
            </div>
            <div className="chart-grid">
              <Panel
                title="Incident trends"
                subtitle="Incidents created by UTC date"
              >
                <div className="chart">
                  {data.trends.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.trends}>
                        <defs>
                          <linearGradient
                            id="trendFill"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#2a9d8f"
                              stopOpacity={0.35}
                            />
                            <stop
                              offset="100%"
                              stopColor="#2a9d8f"
                              stopOpacity={0.03}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#e5e9ee"
                        />
                        <XAxis dataKey="_id" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Area
                          dataKey="count"
                          name="Incidents"
                          stroke="#168477"
                          fill="url(#trendFill)"
                          strokeWidth={2.5}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <Empty>No incident trends yet.</Empty>
                  )}
                </div>
              </Panel>
              <Panel
                title="Priority distribution"
                subtitle="Incidents by priority"
              >
                <div className="chart">
                  {data.byPriority.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[...data.byPriority].sort((a, b) =>
                          a._id.localeCompare(b._id),
                        )}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#e5e9ee"
                        />
                        <XAxis dataKey="_id" />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar
                          dataKey="count"
                          name="Incidents"
                          fill="#438f9b"
                          radius={[5, 5, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <Empty>No priorities recorded.</Empty>
                  )}
                </div>
              </Panel>
            </div>
            {analyticsOnly && (
              <div className="chart-grid">
                <Panel title="Status breakdown">
                  {data.byStatus.length ? (
                    data.byStatus.map((g) => (
                      <div className="list-line" key={g._id}>
                        <Badge value={g._id} />
                        <strong>{g.count}</strong>
                      </div>
                    ))
                  ) : (
                    <Empty>No status data.</Empty>
                  )}
                </Panel>
                <Panel title="Category breakdown">
                  {data.byCategory.length ? (
                    data.byCategory.map((g) => (
                      <div className="list-line" key={g._id}>
                        <span>{label(g._id)}</span>
                        <strong>{g.count}</strong>
                      </div>
                    ))
                  ) : (
                    <Empty>No category data.</Empty>
                  )}
                </Panel>
              </div>
            )}
            <div className="timing-strip">
              <span>
                <Clock3 size={17} /> Mean acknowledgement{' '}
                <strong>{duration(data.meanAcknowledgeMs)}</strong>
              </span>
              <span>
                <Activity size={17} /> Mean resolution{' '}
                <strong>{duration(data.meanResolveMs)}</strong>
              </span>
            </div>
          </>
        )
      )}
      {!analyticsOnly && (
        <Panel
          title="Recent incidents"
          subtitle="Latest activity in your access scope"
          action={
            <Button asChild variant="secondary" size="small">
              <Link to="/incidents">
                View all <ArrowUpRight size={15} />
              </Link>
            </Button>
          }
        >
          {recent.isLoading ? (
            <Loading />
          ) : recent.error ? (
            <Failure error={recent.error} />
          ) : !recent.data?.items.length ? (
            <Empty>No incidents yet.</Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Incident</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.data.items.map((i) => (
                    <tr key={i.incidentId}>
                      <td>
                        <Link
                          className="incident-link"
                          to={'/incidents/' + i.incidentId}
                        >
                          <small>{i.incidentId}</small>
                          <strong>{i.title}</strong>
                        </Link>
                      </td>
                      <td>
                        <Badge value={i.priority} />
                      </td>
                      <td>
                        <Badge value={i.status} />
                      </td>
                      <td>{date(i.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
    </>
  );
}
