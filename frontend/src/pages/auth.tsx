import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Layers3, ShieldCheck, ArrowRight } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui/button';
import { Failure, Loading } from '../components/shared';

const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});
const registerSchema = loginSchema
  .extend({
    name: z.string().trim().min(1, 'Enter your name').max(100),
    password: z.string().min(12, 'Use at least 12 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match',
  });
type Login = z.infer<typeof loginSchema>;
type Register = z.infer<typeof registerSchema>;

function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-shell">
      <div className="auth-aside">
        <div className="auth-brand">
          <span className="brand-mark">
            <Layers3 size={24} />
          </span>
          <strong>ResolveOps AI</strong>
        </div>
        <div className="auth-copy">
          <div className="eyebrow">INCIDENT WORKSPACE</div>
          <h1>Clarity when incidents matter.</h1>
          <p>
            Report, investigate and resolve technical incidents in one
            accountable workspace.
          </p>
          <div className="auth-feature">
            <ShieldCheck size={20} /> Secure, role-based access
          </div>
        </div>
        <div className="auth-footer">ResolveOps AI · Incident management</div>
      </div>
      <div className="auth-form-area">{children}</div>
    </div>
  );
}
export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<unknown>(null);
  const form = useForm<Login>({ resolver: zodResolver(loginSchema) });
  if (loading) return <Loading />;
  if (user) return <Navigate to="/dashboard" replace />;
  const submit = form.handleSubmit(async (data) => {
    setError(null);
    try {
      await login(data.email, data.password);
      navigate('/dashboard');
    } catch (e) {
      setError(e);
    }
  });
  return (
    <AuthFrame>
      <div className="auth-card">
        <div className="eyebrow">WELCOME BACK</div>
        <h1>Sign in</h1>
        <p>Access your incident workspace.</p>
        {error ? <Failure error={error} /> : null}
        <form onSubmit={submit} className="form-stack">
          <label>
            Email address
            <input
              type="email"
              autoComplete="email"
              {...form.register('email')}
              placeholder="you@company.com"
            />
            <span className="field-error">
              {form.formState.errors.email?.message}
            </span>
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              {...form.register('password')}
            />
            <span className="field-error">
              {form.formState.errors.password?.message}
            </span>
          </label>
          <Button disabled={form.formState.isSubmitting} type="submit">
            Sign in <ArrowRight size={17} />
          </Button>
        </form>
        <p className="auth-switch">
          New reporter? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </AuthFrame>
  );
}
export function RegisterPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<unknown>(null);
  const form = useForm<Register>({ resolver: zodResolver(registerSchema) });
  const submit = form.handleSubmit(async ({ confirm: _confirm, ...data }) => {
    try {
      await api('/auth/register', 'POST', data);
      navigate('/login');
    } catch (e) {
      setError(e);
    }
  });
  return (
    <AuthFrame>
      <div className="auth-card">
        <div className="eyebrow">GET STARTED</div>
        <h1>Create account</h1>
        <p>Register as a reporter.</p>
        {error ? <Failure error={error} /> : null}
        <form onSubmit={submit} className="form-stack">
          {(
            [
              ['name', 'Full name', 'text'],
              ['email', 'Email address', 'email'],
              ['password', 'Password', 'password'],
              ['confirm', 'Confirm password', 'password'],
            ] as const
          ).map(([key, title, type]) => (
            <label key={key}>
              {title}
              <input type={type} {...form.register(key)} />
              <span className="field-error">
                {form.formState.errors[key]?.message}
              </span>
            </label>
          ))}
          <Button type="submit" disabled={form.formState.isSubmitting}>
            Create account <ArrowRight size={17} />
          </Button>
        </form>
        <p className="auth-switch">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </AuthFrame>
  );
}
