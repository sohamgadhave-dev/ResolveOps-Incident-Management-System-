import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { api } from '../lib/api';
import { useAction } from '../lib/actions';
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
  type Audit,
  type Knowledge,
  type Page,
  type User,
} from '../types';

export function UsersPage() {
  const users = useQuery({
    queryKey: ['users'],
    queryFn: () => api<User[]>('/users'),
  });
  const action = useAction();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return (
    <>
      <PageTitle
        eyebrow="ADMINISTRATION"
        title="User management"
        description="Manage reporter and engineer accounts."
        action={
          <Button onClick={() => setCreating(!creating)}>
            <Plus size={17} /> Create engineer
          </Button>
        }
      />
      {creating && (
        <Panel title="New engineer">
          <form
            className="form-stack panel-body"
            onSubmit={(e) => {
              e.preventDefault();
              action.mutate(
                {
                  path: '/users',
                  method: 'POST',
                  body: { name, email, password },
                },
                {
                  onSuccess: () => {
                    setCreating(false);
                    setName('');
                    setEmail('');
                    setPassword('');
                  },
                },
              );
            }}
          >
            <div className="form-grid">
              <label>
                Full name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
            </div>
            <label>
              Initial password
              <input
                type="password"
                autoComplete="new-password"
                minLength={12}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <Button disabled={action.isPending} type="submit">
              Create account
            </Button>
          </form>
        </Panel>
      )}
      {action.error && <Failure error={action.error} />}
      {action.message && (
        <div className="success-note" role="status">
          {action.message}
        </div>
      )}
      <Panel title="Accounts" subtitle="Account roles and availability">
        {users.isLoading ? (
          <Loading />
        ) : users.error ? (
          <Failure error={users.error} />
        ) : !users.data?.length ? (
          <Empty>No accounts.</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.data.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                    </td>
                    <td>{u.email}</td>
                    <td>{label(u.role)}</td>
                    <td>
                      <Badge value={u.isActive ? 'ACTIVE' : 'DISABLED'} />
                    </td>
                    <td>
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={action.isPending}
                        onClick={() =>
                          action.run('/users/' + u.id + '/status', 'PATCH', {
                            isActive: !u.isActive,
                          })
                        }
                      >
                        {u.isActive ? 'Disable' : 'Enable'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
export function KnowledgePage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const entries = useQuery({
    queryKey: ['knowledge'],
    queryFn: () => api<Knowledge[]>('/knowledge-base'),
  });
  const action = useAction();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [source, setSource] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [cause, setCause] = useState('');
  const [resolution, setResolution] = useState('');
  const filtered = entries.data?.filter(
    (e) =>
      (e.title + ' ' + e.rootCause + ' ' + e.verifiedResolution)
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!category || e.category === category) &&
      (!params.get('entry') || e.id === params.get('entry')),
  );
  const isAdmin = user?.role === 'ADMIN';
  return (
    <>
      <PageTitle
        eyebrow="HISTORICAL KNOWLEDGE"
        title="Knowledge base"
        description="Review approved solutions and verified root causes."
      />
      {isAdmin && (
        <Panel
          title="Create knowledge entry"
          subtitle="Use a resolved incident as the source."
        >
          <form
            className="inline-form panel-body"
            onSubmit={(e) => {
              e.preventDefault();
              action.run('/knowledge-base', 'POST', {
                sourceIncidentId: source,
              });
            }}
          >
            <label>
              Incident ID
              <input
                placeholder="INC-2026-0001"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                required
              />
            </label>
            <Button type="submit" disabled={action.isPending}>
              Create entry
            </Button>
          </form>
        </Panel>
      )}
      {action.error && <Failure error={action.error} />}
      {action.message && (
        <div className="success-note" role="status">
          {action.message}
        </div>
      )}
      <Panel title="Knowledge entries">
        <div className="filter-bar">
          <div className="search-field">
            <Search size={17} />
            <input
              aria-label="Search knowledge"
              placeholder="Search solutions"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All categories</option>
            {[...new Set(entries.data?.map((e) => e.category))].map((c) => (
              <option key={c} value={c}>
                {label(c)}
              </option>
            ))}
          </select>
        </div>
        {entries.isLoading ? (
          <Loading />
        ) : entries.error ? (
          <Failure error={entries.error} />
        ) : !filtered?.length ? (
          <Empty>No matching entries.</Empty>
        ) : (
          <div className="panel-body">
            {filtered.map((entry) => (
              <article className="knowledge-card" key={entry.id}>
                <div className="badge-row">
                  <Badge value={entry.category} />
                  <Badge value={entry.approvalStatus} />
                  <Badge value={entry.indexingStatus} />
                </div>
                <h3>{entry.title}</h3>
                <strong>Root cause</strong>
                <p>{entry.rootCause}</p>
                <strong>Verified resolution</strong>
                <p>{entry.verifiedResolution}</p>
                {entry.sourceIncidentId && (
                  <small>Source {entry.sourceIncidentId}</small>
                )}
                {entry.sourceIncidentId && (
                  <div className="form-actions">
                    <Button
                      size="small"
                      variant="secondary"
                      onClick={() => {
                        setEditing(entry.id);
                        setTitle(entry.title);
                        setCause(entry.rootCause);
                        setResolution(entry.verifiedResolution);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="small"
                      variant="secondary"
                      onClick={() =>
                        action.run(
                          '/knowledge-base/' + entry.id + '/reindex',
                          'POST',
                        )
                      }
                    >
                      Reindex
                    </Button>
                    <Button
                      size="small"
                      disabled={entry.indexingStatus !== 'READY'}
                      onClick={() =>
                        action.run('/knowledge-base/' + entry.id, 'PATCH', {
                          approvalStatus: 'APPROVED',
                        })
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      size="small"
                      variant="ghost"
                      onClick={() =>
                        action.run('/knowledge-base/' + entry.id, 'PATCH', {
                          approvalStatus: 'DISABLED',
                        })
                      }
                    >
                      Disable
                    </Button>
                  </div>
                )}
                {editing === entry.id && (
                  <form
                    className="form-stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      action.mutate(
                        {
                          path: '/knowledge-base/' + entry.id,
                          method: 'PATCH',
                          body: {
                            title,
                            rootCause: cause,
                            verifiedResolution: resolution,
                          },
                        },
                        { onSuccess: () => setEditing(null) },
                      );
                    }}
                  >
                    <label>
                      Title
                      <input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      Root cause
                      <textarea
                        value={cause}
                        onChange={(e) => setCause(e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      Resolution
                      <textarea
                        value={resolution}
                        onChange={(e) => setResolution(e.target.value)}
                        required
                      />
                    </label>
                    <Button type="submit">Save for review</Button>
                  </form>
                )}
              </article>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}
export function AuditPage() {
  const [filter, setFilter] = useState('');
  const [entity, setEntity] = useState('');
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({
    page: String(page),
    ...(entity ? { entityId: entity } : {}),
  });
  const events = useQuery({
    queryKey: ['audit', params.toString()],
    queryFn: () => api<Page<Audit>>('/audit-logs?' + params),
  });
  return (
    <>
      <PageTitle
        eyebrow="ADMINISTRATION"
        title="Audit log"
        description="Review recorded incident activity."
      />
      <Panel title="System activity">
        <form
          className="filter-bar"
          onSubmit={(e) => {
            e.preventDefault();
            setEntity(filter);
            setPage(1);
          }}
        >
          <div className="search-field">
            <Search size={17} />
            <input
              aria-label="Incident ID"
              placeholder="Filter by incident ID"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <Button variant="secondary" type="submit">
            Filter
          </Button>
        </form>
        {events.isLoading ? (
          <Loading />
        ) : events.error ? (
          <Failure error={events.error} />
        ) : !events.data?.items.length ? (
          <Empty>No audit events.</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Actor</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {events.data.items.map((a) => (
                  <tr key={a._id}>
                    <td>{label(a.action)}</td>
                    <td>{a.entityId}</td>
                    <td>{a.actorId}</td>
                    <td>{date(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pagination">
          <span>Page {page}</span>
          <div>
            <Button
              size="small"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              size="small"
              variant="secondary"
              disabled={!events.data || page * 50 >= events.data.total}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Panel>
    </>
  );
}
