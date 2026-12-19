import { useEffect, useState, type ReactNode } from 'react';
import { AlertCircle, LoaderCircle, Inbox, CheckCircle2 } from 'lucide-react';
import { errorMessage } from '../lib/api';
import { label } from '../types';

export function Badge({ value }: { value: string }) {
  return (
    <span className={'badge badge-' + value.toLowerCase().replaceAll('_', '-')}>
      {label(value)}
    </span>
  );
}
export function Loading() {
  return (
    <div className="state" role="status">
      <LoaderCircle className="spin" size={20} /> Loading…
    </div>
  );
}
export function Failure({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  return (
    <div className="error-box" role="alert">
      <AlertCircle size={18} />
      <span>{errorMessage(error)}</span>
      {retry && <button onClick={retry}>Retry</button>}
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="state empty">
      <Inbox size={24} />
      <span>{children}</span>
    </div>
  );
}
export function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
export function Toast({
  message,
  clear,
}: {
  message: string;
  clear: () => void;
}) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(clear, 4000);
    return () => clearTimeout(timer);
  }, [message, clear]);
  return message ? (
    <div className="toast" role="status">
      <CheckCircle2 size={18} />
      {message}
    </div>
  ) : null;
}
export function useToast() {
  return useState('');
}
