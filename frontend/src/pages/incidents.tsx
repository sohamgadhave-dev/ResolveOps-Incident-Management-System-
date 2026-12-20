import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  Clock3,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useAction } from '../lib/actions';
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
  categories,
  priorities,
  statuses,
  date,
  label,
  remaining,
  type AiResult,
  type Audit,
  type Comment,
  type Incident,
  type Page,
  type User,
} from '../types';

export function IncidentsPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useState({
    search: '',
    category: '',
    priority: '',
    status: '',
    sort: 'newest',
  });
  const [search, setSearch] = useState(filters.search);
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(filters.search), 300);
    return () => window.clearTimeout(timeout);
  }, [filters.search]);
  const params = new URLSearchParams({
    page: String(page),
    limit: '20',
    ...Object.fromEntries(
      Object.entries({ ...filters, search }).filter(([, v]) => v),
    ),
  });
  const query = useQuery({
    queryKey: ['incidents', params.toString()],
    queryFn: () => api<Page<Incident>>('/incidents?' + params),
  });
  function updateFilter<K extends keyof typeof filters>(
    key: K,
    value: (typeof filters)[K],
  ) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }
  return (
    <>
      <PageTitle
        eyebrow="INCIDENT MANAGEMENT"
        title="Incidents"
        description="Search and manage incidents within your access scope."
        action={
          user?.role === 'REPORTER' && (
            <Button asChild>
              <Link to="/incidents/new">
                <Plus size={18} /> Report incident
              </Link>
            </Button>
          )
        }
      />
      <section className="panel">
        <div className="filter-bar">
          <div className="search-field">
            <Search size={17} />
            <input
              aria-label="Search incidents"
              placeholder="Search ID or title"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
            />
          </div>
          {(
            [
              ['category', categories],
              ['priority', priorities],
              ['status', statuses],
            ] as const
          ).map(([key, values]) => (
            <select
              key={key}
              aria-label={'Filter by ' + key}
              value={filters[key]}
              onChange={(e) => updateFilter(key, e.target.value)}
            >
              <option value="">
                All {key === 'category' ? 'categories' : key + 's'}
              </option>
              {values.map((v) => (
                <option key={v} value={v}>
                  {label(v)}
                </option>
              ))}
            </select>
          ))}
          <select
            aria-label="Sort incidents"
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="priority">Priority</option>
          </select>
        </div>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <Failure error={query.error} retry={() => void query.refetch()} />
        ) : !query.data?.items.length ? (
          <Empty>No matching incidents.</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Incident</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>SLA</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((i) => (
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
                    <td>{label(i.category)}</td>
                    <td>
                      <Badge value={i.priority} />
                    </td>
                    <td>
                      <Badge value={i.status} />
                    </td>
                    <td>
                      <Badge value={i.slaState} />
                    </td>
                    <td>{date(i.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pagination">
          <span>
            {query.data?.total ?? 0} incidents · Page {page}
          </span>
          <div>
            <Button
              size="small"
              variant="secondary"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              size="small"
              variant="secondary"
              disabled={!query.data || page * 20 >= query.data.total}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}

const createSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(10000),
  affectedService: z.string().trim().min(1).max(160),
  category: z.enum(categories),
  priority: z.enum(priorities),
});
type CreateInput = z.infer<typeof createSchema>;
export function CreateIncidentPage() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const form = useForm<CreateInput>({
    resolver: zodResolver(createSchema),
    defaultValues: { category: 'OTHER', priority: 'P3' },
  });
  const create = useMutation({
    mutationFn: (data: CreateInput) =>
      api<Incident>('/incidents', 'POST', data),
    onSuccess: async (incident) => {
      await client.invalidateQueries({ queryKey: ['incidents'] });
      navigate('/incidents/' + incident.incidentId);
    },
  });
  const duplicates = useMutation({
    mutationFn: (data: CreateInput) =>
      api<{
        mode: string;
        items: {
          incidentId: string;
          title: string;
          status: string;
          score?: number;
        }[];
      }>('/incidents/duplicates/check', 'POST', {
        title: data.title,
        description: data.description,
        affectedService: data.affectedService,
      }),
  });
  return (
    <>
      <PageTitle
        eyebrow="NEW REPORT"
        title="Report an incident"
        description="Provide enough detail for an engineer to investigate."
        action={
          <Button asChild variant="secondary">
            <Link to="/incidents">
              <ArrowLeft size={16} /> Back
            </Link>
          </Button>
        }
      />
      <Panel
        title="Incident information"
        subtitle="Fields are validated before submission."
      >
        <form
          className="form-stack panel-body"
          onSubmit={form.handleSubmit((data) => create.mutate(data))}
        >
          <label>
            Incident title
            <input
              placeholder="e.g. Payment API returning 503"
              {...form.register('title')}
            />
            <span className="field-error">
              {form.formState.errors.title?.message}
            </span>
          </label>
          <label>
            Affected service
            <input
              placeholder="e.g. Payment API"
              {...form.register('affectedService')}
            />
            <span className="field-error">
              {form.formState.errors.affectedService?.message}
            </span>
          </label>
          <label>
            Description
            <textarea
              rows={6}
              placeholder="Describe the symptoms and business impact…"
              {...form.register('description')}
            />
            <span className="field-error">
              {form.formState.errors.description?.message}
            </span>
          </label>
          <div className="form-grid">
            <label>
              Category
              <select {...form.register('category')}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {label(c)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Suggested priority
              <select {...form.register('priority')}>
                {priorities.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          </div>
          {create.error && <Failure error={create.error} />}
          {duplicates.error && <Failure error={duplicates.error} />}
          {duplicates.data && (
            <div className="notice">
              <strong>Potential matches · {duplicates.data.mode} search</strong>
              {duplicates.data.items.length ? (
                duplicates.data.items.map((i) => (
                  <Link key={i.incidentId} to={'/incidents/' + i.incidentId}>
                    {i.incidentId} · {i.title}
                  </Link>
                ))
              ) : (
                <p>No matching incidents found.</p>
              )}
              <small>You can still submit your report.</small>
            </div>
          )}
          <div className="form-actions">
            <Button
              type="button"
              variant="secondary"
              disabled={duplicates.isPending}
              onClick={() =>
                void form.trigger().then((valid) => {
                  if (valid) duplicates.mutate(form.getValues());
                })
              }
            >
              <Search size={16} /> Check duplicates
            </Button>
            <Button type="submit" disabled={create.isPending}>
              Submit incident <ArrowRight size={16} />
            </Button>
          </div>
        </form>
      </Panel>
    </>
  );
}

export function IncidentDetailsPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const incident = useQuery({
    queryKey: ['incident', id],
    queryFn: () => api<Incident>('/incidents/' + id),
  });
  const comments = useQuery({
    queryKey: ['comments', id],
    queryFn: () => api<Page<Comment>>('/incidents/' + id + '/comments'),
  });
  const activity = useQuery({
    queryKey: ['activity', id],
    queryFn: () => api<Page<Audit>>('/incidents/' + id + '/activity'),
  });
  const ai = useQuery({
    queryKey: ['ai', id],
    queryFn: () => api<AiResult>('/incidents/' + id + '/ai/analysis'),
  });
  const engineers = useQuery({
    queryKey: ['engineers'],
    queryFn: () => api<User[]>('/users/engineers'),
    enabled: user?.role === 'ADMIN',
  });
  const action = useAction();
  const [comment, setComment] = useState('');
  const [resolving, setResolving] = useState(false);
  const [rootCause, setRootCause] = useState('');
  const [summary, setSummary] = useState('');
  const [engineer, setEngineer] = useState('');
  const [priority, setPriority] = useState('');
  const i = incident.data;
  if (incident.isLoading) return <Loading />;
  if (incident.error || !i)
    return (
      <Failure error={incident.error} retry={() => void incident.refetch()} />
    );
  const path = '/incidents/' + id;
  const assigned =
    user?.role === 'ENGINEER' && user.id === i.assignedEngineerId;
  const canConfirm =
    user?.role === 'ADMIN' ||
    (user?.role === 'REPORTER' && user.id === i.reporterId);
  return (
    <>
      <Button asChild variant="ghost" size="small">
        <Link to="/incidents">
          <ArrowLeft size={16} /> All incidents
        </Link>
      </Button>
      <PageTitle
        eyebrow={i.incidentId}
        title={i.title}
        description={'Reported ' + date(i.createdAt)}
      />
      <div className="detail-grid">
        <div className="detail-main">
          <Panel title="Incident overview">
            <div className="panel-body">
              <div className="badge-row">
                <Badge value={i.status} />
                <Badge value={i.priority} />
                <Badge value={i.slaState} />
              </div>
              <p className="description-text">{i.description}</p>
              <div className="detail-facts">
                <span>
                  <UserRound size={16} /> Service{' '}
                  <strong>{i.affectedService}</strong>
                </span>
                <span>
                  Category <strong>{label(i.category)}</strong>
                </span>
                <span>
                  <Clock3 size={16} /> SLA deadline{' '}
                  <strong>{date(i.slaDeadline)}</strong>
                </span>
                <span>
                  Time remaining <strong>{remaining(i.slaDeadline)}</strong>
                </span>
                <span>
                  Assigned engineer{' '}
                  <strong>{i.assignedEngineerId ?? 'Unassigned'}</strong>
                </span>
              </div>
              {i.rootCause && (
                <div className="notice">
                  <strong>Verified root cause</strong>
                  <p>{i.rootCause}</p>
                  <strong>Resolution</strong>
                  <p>{i.resolutionSummary}</p>
                </div>
              )}
              {i.resolutionHistory.length > 0 && (
                <details>
                  <summary>Resolution history</summary>
                  {i.resolutionHistory.map((r, n) => (
                    <div className="list-line" key={n}>
                      <span>{r.summary}</span>
                      <small>{date(r.resolvedAt)}</small>
                    </div>
                  ))}
                </details>
              )}
            </div>
          </Panel>
          <Panel title="Comments" subtitle="Authorized incident discussion">
            <div className="panel-body">
              {comments.isLoading ? (
                <Loading />
              ) : comments.error ? (
                <Failure error={comments.error} />
              ) : !comments.data?.items.length ? (
                <Empty>No comments yet.</Empty>
              ) : (
                comments.data.items.map((c) => (
                  <div className="comment" key={c._id}>
                    <div>
                      <MessageSquare size={15} />
                      <strong>{c.authorId.slice(-6)}</strong>
                      <small>{date(c.createdAt)}</small>
                    </div>
                    <p>{c.content}</p>
                  </div>
                ))
              )}
              <form
                className="form-stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (comment.trim()) {
                    action.run(path + '/comments', 'POST', {
                      content: comment,
                    });
                  }
                }}
              >
                <label>
                  Add a comment
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    maxLength={4000}
                    required
                    rows={3}
                  />
                </label>
                <Button
                  type="button"
                  disabled={!comment.trim() || action.isPending}
                  onClick={() => {
                    action.mutate(
                      {
                        path: path + '/comments',
                        method: 'POST',
                        body: { content: comment },
                      },
                      { onSuccess: () => setComment('') },
                    );
                  }}
                >
                  Post comment
                </Button>
              </form>
            </div>
          </Panel>
          <Panel title="Activity timeline">
            <div className="panel-body">
              {activity.isLoading ? (
                <Loading />
              ) : activity.error ? (
                <Failure error={activity.error} />
              ) : !activity.data?.items.length ? (
                <Empty>No activity.</Empty>
              ) : (
                activity.data.items.map((a) => (
                  <div className="list-line" key={a._id}>
                    <span>{label(a.action)}</span>
                    <small>{date(a.createdAt)}</small>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
        <div className="detail-side">
          <Panel title="Available actions">
            <div className="panel-body form-stack">
              {user?.role === 'ADMIN' &&
                !['RESOLVED', 'CLOSED'].includes(i.status) && (
                  <>
                    <label>
                      Assign engineer
                      <select
                        value={engineer}
                        onChange={(e) => setEngineer(e.target.value)}
                      >
                        <option value="">Select engineer</option>
                        {engineers.data?.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button
                      variant="secondary"
                      disabled={!engineer || action.isPending}
                      onClick={() =>
                        action.run(path + '/assign', 'PATCH', {
                          engineerId: engineer,
                        })
                      }
                    >
                      Assign engineer
                    </Button>
                    <label>
                      Change priority
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                      >
                        <option value="">Select priority</option>
                        {priorities.map((p) => (
                          <option key={p}>{p}</option>
                        ))}
                      </select>
                    </label>
                    <Button
                      variant="secondary"
                      disabled={!priority || action.isPending}
                      onClick={() =>
                        action.run(path + '/priority', 'PATCH', { priority })
                      }
                    >
                      Update priority
                    </Button>
                  </>
                )}
              {assigned && ['ASSIGNED', 'REOPENED'].includes(i.status) && (
                <Button
                  onClick={() =>
                    action.run(path + '/status', 'PATCH', {
                      status: 'IN_PROGRESS',
                    })
                  }
                >
                  Start investigation
                </Button>
              )}
              {assigned && i.status === 'IN_PROGRESS' && (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => setResolving(!resolving)}
                  >
                    Resolve incident
                  </Button>
                  {resolving && (
                    <form
                      className="form-stack"
                      onSubmit={(e) => {
                        e.preventDefault();
                        action.run(path + '/resolve', 'POST', {
                          rootCause,
                          resolutionSummary: summary,
                        });
                      }}
                    >
                      <label>
                        Root cause
                        <input
                          value={rootCause}
                          onChange={(e) => setRootCause(e.target.value)}
                          placeholder="Not yet confirmed, if applicable"
                          required
                        />
                      </label>
                      <label>
                        Resolution summary
                        <textarea
                          value={summary}
                          onChange={(e) => setSummary(e.target.value)}
                          minLength={5}
                          required
                        />
                      </label>
                      <Button type="submit" disabled={action.isPending}>
                        Save resolution
                      </Button>
                    </form>
                  )}
                </>
              )}
              {canConfirm && i.status === 'RESOLVED' && (
                <>
                  <Button onClick={() => action.run(path + '/close', 'POST')}>
                    <Check size={16} /> Confirm closure
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => action.run(path + '/reopen', 'POST')}
                  >
                    Request reopening
                  </Button>
                </>
              )}
              {action.error && <Failure error={action.error} />}
              {action.message && (
                <div className="success-note" role="status">
                  {action.message}
                </div>
              )}
            </div>
          </Panel>
          <Panel
            title="AI assistance"
            subtitle="Suggestions require human verification."
          >
            <div className="panel-body form-stack">
              <Button
                variant="secondary"
                disabled={action.isPending}
                onClick={() => action.run(path + '/ai/analyze', 'POST')}
              >
                <Sparkles size={16} /> Run / retry analysis
              </Button>
              {ai.isLoading ? (
                <Loading />
              ) : ai.error ? (
                <Failure error={ai.error} />
              ) : ai.data?.analysis ? (
                <div className="ai-result">
                  <div className="badge-row">
                    <Badge value={ai.data.analysis.suggestedPriority} />
                    <Badge value={ai.data.analysis.suggestedCategory} />
                  </div>
                  <p>{ai.data.analysis.summary}</p>
                  <strong>Reasoning</strong>
                  <p>{ai.data.analysis.reasoning}</p>
                  <strong>Possible causes</strong>
                  <ul>
                    {ai.data.analysis.possibleCauses.map((v) => (
                      <li key={v}>{v}</li>
                    ))}
                  </ul>
                  <strong>Investigation steps</strong>
                  <ul>
                    {ai.data.analysis.recommendedSteps.map((v) => (
                      <li key={v}>{v}</li>
                    ))}
                  </ul>
                  <strong>Suggested team</strong>
                  <p>{ai.data.analysis.suggestedTeam}</p>
                  <strong>Possible resolution</strong>
                  <p>{ai.data.analysis.possibleResolution}</p>
                </div>
              ) : (
                <small>No analysis yet.</small>
              )}
              {user?.role !== 'REPORTER' && (
                <Button
                  variant="secondary"
                  disabled={action.isPending}
                  onClick={() =>
                    action.run(path + '/ai/recommendations', 'POST')
                  }
                >
                  <Bot size={16} /> Find historical guidance
                </Button>
              )}
              {ai.data?.recommendation && (
                <div className="notice">
                  <strong>
                    {ai.data.recommendation.grounded
                      ? 'Grounded recommendation'
                      : 'General guidance'}
                  </strong>
                  <p>{ai.data.recommendation.recommendation}</p>
                  {ai.data.recommendation.sourceIds.map((source) => (
                    <Link key={source} to={'/knowledge?entry=' + source}>
                      Source {source}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
