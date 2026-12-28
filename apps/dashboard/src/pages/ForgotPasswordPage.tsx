import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { api } from '../lib/api';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
    } catch {
      // Deliberately ignored. The server answers identically for known and
      // unknown addresses so this page cannot be used to discover who has an
      // account; showing an error here would undo that.
    } finally {
      setLoading(false);
      setSent(true);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll email you a link to set a new one."
    >
      {sent ? (
        <div className="space-y-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary-600/10">
            <MailCheck size={22} className="text-primary-400" />
          </div>
          <div>
            <p className="text-surface-200 font-medium">Check your inbox</p>
            <p className="text-sm text-surface-400 mt-1.5 leading-relaxed">
              If an account exists for{' '}
              <span className="text-surface-300">{email}</span>, a reset
              link is on its way. It expires in an hour.
            </p>
          </div>
          <Link to="/login" className="block pt-2">
            <Button variant="secondary" className="w-full">
              Back to sign in
            </Button>
          </Link>
        </div>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Button
              type="submit"
              className="w-full"
              size="lg"
              isLoading={loading}
            >
              Send reset link
            </Button>
          </form>

          <p className="text-sm text-surface-300 mt-6">
            Remembered it?{' '}
            <Link
              to="/login"
              className="link"
            >
              Sign in
            </Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}
