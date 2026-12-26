import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import PageMeta from '@/components/common/PageMeta';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/contexts/AuthContext';
import { listProfiles, updateProfile } from '@/services/api';
import type { Profile } from '@/types/types';
import { formatDate } from '@/lib/format';

type UserRole = Profile['role'];

export default function UserManagementPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [changingId, setChangingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await listProfiles());
    } catch (error) {
      toast.error(`Could not load users: ${(error as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const adminCount = useMemo(() => users.filter((entry) => entry.role === 'admin').length, [users]);

  const handleRoleChange = async (target: Profile, nextRole: UserRole) => {
    if (nextRole === target.role) return;
    setChangingId(target.id);
    try {
      await updateProfile(target.id, { role: nextRole });
      setUsers((current) =>
        current.map((entry) => (entry.id === target.id ? { ...entry, role: nextRole } : entry)),
      );
      toast.success(`${target.display_name || target.email || 'User'} is now ${nextRole}`);
    } catch (error) {
      toast.error(`Could not update role: ${(error as Error).message}`);
    } finally {
      setChangingId(null);
    }
  };

  return (
    <>
      <PageMeta title="User Management · Personal Finance Monitor" description="Manage account roles" />
      <PageHeader
        eyebrow="Access control"
        title="User Management"
        description="Review accounts and assign administrator or standard user roles. New registrations start as standard users."
        actions={
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total accounts</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">{users.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Administrators
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">{adminCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Users className="h-4 w-4" aria-hidden="true" />
              Standard users
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">{users.length - adminCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Accounts</CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          {loading ? (
            <div className="flex items-center justify-center py-14 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading accounts...
            </div>
          ) : users.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Users}
                title="No accounts found"
                description="Accounts will appear here once users register."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap pl-6">User</TableHead>
                  <TableHead className="whitespace-nowrap">Login email</TableHead>
                  <TableHead className="whitespace-nowrap">Role</TableHead>
                  <TableHead className="whitespace-nowrap">Currency</TableHead>
                  <TableHead className="whitespace-nowrap">Created</TableHead>
                  <TableHead className="whitespace-nowrap pr-6 text-right">Change role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((entry) => {
                  const isSelf = entry.id === user?.id;
                  const isLastAdmin = entry.role === 'admin' && adminCount <= 1;
                  const disabled = isSelf || isLastAdmin || changingId === entry.id;
                  const hint = isSelf
                    ? 'You cannot change your own role'
                    : isLastAdmin
                      ? 'At least one administrator must remain'
                      : undefined;
                  return (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap pl-6 font-medium">
                        {entry.display_name || 'Unnamed'}
                        {isSelf ? (
                          <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {entry.email ?? '-'}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant={entry.role === 'admin' ? 'default' : 'secondary'}>
                          {entry.role === 'admin' ? 'Admin' : 'User'}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {entry.currency}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDate(entry.created_at)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap pr-6 text-right">
                        <div className="inline-flex items-center gap-2" title={hint}>
                          {changingId === entry.id ? (
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                          ) : null}
                          <Select
                            value={entry.role}
                            disabled={disabled}
                            onValueChange={(value) => handleRoleChange(entry, value as UserRole)}
                          >
                            <SelectTrigger
                              className="h-8 w-32"
                              aria-label={`Role for ${entry.display_name || entry.email || entry.id}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="user">User</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
        Administrators can view and update every profile and financial record. Only administrators can
        access this page. At least one administrator is always retained, and your own role cannot be
        changed here to prevent accidental lockout.
      </p>
    </>
  );
}
