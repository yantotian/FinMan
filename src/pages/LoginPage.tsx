import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Landmark, Lock, ShieldCheck, TrendingUp, User, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import PageMeta from '@/components/common/PageMeta';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useAuth } from '@/contexts/AuthContext';

const MODULES = [
  { icon: TrendingUp, label: 'Investments', detail: 'Holdings, cost basis and gain or loss' },
  { icon: Landmark, label: 'Bank accounts', detail: 'Monthly balances you enter yourself' },
  { icon: ShieldCheck, label: 'Insurance', detail: 'Premiums due and remittances paid' },
];

export default function LoginPage() {
  const { user, loading, signInWithUsername, signUpWithUsername } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? '/';

  useEffect(() => {
    if (!loading && user) {
      navigate(from, { replace: true });
    }
  }, [user, loading, from, navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (mode === 'register') {
      if (!username.trim() || !password || !confirmPassword) {
        setError('Enter your username and password.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else {
      if (!username.trim() || !password) {
        setError('Enter both your username and password.');
        return;
      }
    }

    setSubmitting(true);
    const { error: signInError } = mode === 'signin'
      ? await signInWithUsername(username, password)
      : await signUpWithUsername(username, password);
    setSubmitting(false);

    if (signInError) {
      setError('Those credentials were not accepted. Check your username and password, then try again.');
      return;
    }

    navigate(from, { replace: true });
  };

  return (
    <>
      <PageMeta
        title="Sign in · Personal Finance Monitor"
        description="Private sign-in for the owner of this personal finance ledger."
      />
      <div className="flex min-h-screen w-full">
        {/* Editorial panel */}
        <div className="relative hidden w-1/2 shrink-0 flex-col justify-between overflow-hidden bg-primary px-12 py-12 text-primary-foreground md:flex lg:px-16">
          <div className="ed-ledger-lines pointer-events-none absolute inset-0 z-0" aria-hidden="true" />

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-md border border-primary-foreground/25">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="ed-serif text-lg font-bold leading-tight">Finance Monitor</span>
            </div>
            <div className="mt-6 h-[5px] border-t-2 border-primary-foreground/80 border-b border-primary-foreground/25" />
          </div>

          <div className="relative z-10 max-w-md">
            <p className="ed-meta text-primary-foreground/60">Private ledger · Single owner</p>
            <h1 className="mt-4 text-4xl leading-[1.1] text-balance lg:text-5xl">
              Every account, every premium, on one page.
            </h1>
            <p className="mt-5 max-w-prose text-sm leading-relaxed text-primary-foreground/70 text-pretty">
              A quiet record of what you own. Balances are entered by hand each month — nothing here
              is wired into a bank, so the numbers are exactly the ones you write down.
            </p>
          </div>

          <div className="relative z-10 space-y-4">
            {MODULES.map((module) => (
              <div key={module.label} className="flex items-start gap-3">
                <module.icon className="mt-0.5 h-4 w-4 shrink-0 text-primary-foreground/60" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{module.label}</p>
                  <p className="text-xs text-primary-foreground/60">{module.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Form panel */}
        <div className="flex min-w-0 flex-1 flex-col bg-background">
          <div className="flex items-center justify-between px-6 py-5 md:px-10">
            <div className="flex items-center gap-2 md:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="ed-serif text-base font-bold">Finance Monitor</span>
            </div>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center px-6 pb-16 md:px-10">
            <div className="w-full max-w-sm">
              <Tabs value={mode} onValueChange={(value) => setMode(value as 'signin' | 'register')}>
                <TabsList>
                  <TabsTrigger value="signin">Sign in</TabsTrigger>
                  <TabsTrigger value="register">Register</TabsTrigger>
                </TabsList>
                <TabsContent value="signin">
              <p className="ed-meta">Sign in</p>
              <h2 className="mt-3 text-3xl text-balance">Welcome back</h2>
              <p className="mt-2 text-sm text-muted-foreground text-pretty">
                Use the owner credentials for this ledger.
              </p>

              <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id="username"
                      name="username"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="admin"
                      className="h-11 pl-9 text-base"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className="h-11 pl-9 text-base"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                  </div>
                </div>

                {error ? (
                  <p
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  >
                    {error}
                  </p>
                ) : null}

                <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={submitting}>
                  {submitting ? 'Signing in...' : 'Sign in'}
                  {submitting ? null : <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />}
                </Button>
              </form>
                </TabsContent>
                <TabsContent value="register">
                  <p className="ed-meta">Register</p>
                  <h2 className="mt-3 text-3xl text-balance">Create an account</h2>
                  <p className="mt-2 text-sm text-muted-foreground text-pretty">
                    Set up a new owner account for this ledger.
                  </p>

                  <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
                    <div className="space-y-2">
                      <Label htmlFor="username">Username</Label>
                      <div className="relative">
                        <User
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <Input
                          id="username"
                          name="username"
                          autoComplete="username"
                          autoCapitalize="none"
                          spellCheck={false}
                          placeholder="adminowner"
                          className="h-11 pl-9 text-base"
                          value={username}
                          onChange={(event) => setUsername(event.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="password">Password</Label>
                      <div className="relative">
                        <Lock
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <Input
                          id="password"
                          name="password"
                          type="password"
                          autoComplete="new-password"
                          placeholder="••••••••"
                          className="h-11 pl-9 text-base"
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm password</Label>
                      <div className="relative">
                        <Lock
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <Input
                          id="confirmPassword"
                          name="confirmPassword"
                          type="password"
                          autoComplete="new-password"
                          placeholder="••••••••"
                          className="h-11 pl-9 text-base"
                          value={confirmPassword}
                          onChange={(event) => setConfirmPassword(event.target.value)}
                        />
                      </div>
                    </div>

                    {error ? (
                      <p
                        role="alert"
                        className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                      >
                        {error}
                      </p>
                    ) : null}

                    <Button type="submit" className="h-11 w-full text-sm font-semibold" disabled={submitting}>
                      {submitting ? 'Signing up...' : 'Create account'}
                      {submitting ? null : <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>

              <p className="mt-8 border-t border-border pt-5 text-xs leading-relaxed text-muted-foreground">
                Sign in with existing credentials or register a new owner account.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
