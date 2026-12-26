import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import PageMeta from '@/components/common/PageMeta';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { createProperty, deleteProperty, listProperties, updateProperty } from '@/services/api';
import type { Property, PropertyType } from '@/types/types';
import { PROPERTY_TYPE_LABEL, propertyTotals } from '@/lib/derive';
import {
  DEFAULT_CURRENCY,
  formatCurrency,
  formatDate,
  formatPercent,
  formatSignedCurrency,
} from '@/lib/format';
import { cn } from '@/lib/utils';

const PROPERTY_TYPES: PropertyType[] = ['residential', 'commercial', 'land', 'vehicle', 'other'];

interface PropertyForm {
  name: string;
  property_type: PropertyType;
  location: string;
  purchase_date: string;
  acquisition_cost: string;
  current_value: string;
  notes: string;
}

const EMPTY_FORM: PropertyForm = {
  name: '',
  property_type: 'residential',
  location: '',
  purchase_date: '',
  acquisition_cost: '',
  current_value: '',
  notes: '',
};

export default function PropertiesPage() {
  const { profile } = useAuth();
  const currency = profile?.currency ?? DEFAULT_CURRENCY;

  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Property | null>(null);
  const [form, setForm] = useState<PropertyForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Property | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProperties(await listProperties());
    } catch (error) {
      toast.error(`Could not load your properties: ${(error as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => propertyTotals(properties), [properties]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (property: Property) => {
    setEditing(property);
    setForm({
      name: property.name,
      property_type: property.property_type,
      location: property.location ?? '',
      purchase_date: property.purchase_date ?? '',
      acquisition_cost: String(property.acquisition_cost),
      current_value: String(property.current_value),
      notes: property.notes ?? '',
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);

    if (!form.name.trim()) {
      setFormError('Give the property a name.');
      return;
    }

    const cost = Number(form.acquisition_cost || 0);
    const value = Number(form.current_value || 0);
    if (!Number.isFinite(cost) || cost < 0) {
      setFormError('The acquisition cost must be zero or a positive number.');
      return;
    }
    if (!Number.isFinite(value) || value < 0) {
      setFormError('The current value must be zero or a positive number.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        property_type: form.property_type,
        location: form.location.trim() || null,
        purchase_date: form.purchase_date || null,
        acquisition_cost: cost,
        current_value: value,
        notes: form.notes.trim() || null,
      };

      if (editing) {
        await updateProperty(editing.id, payload);
        toast.success('Property updated');
      } else {
        await createProperty(payload);
        toast.success('Property added');
      }

      setDialogOpen(false);
      await load();
    } catch (error) {
      setFormError((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteProperty(pendingDelete.id);
      toast.success('Property removed');
      setPendingDelete(null);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <>
      <PageMeta
        title="Properties · Personal Finance Monitor"
        description="Track real estate and other property assets against their acquisition cost."
      />
      <PageHeader
        eyebrow="Real assets"
        title="Property management"
        description="What you own outright, what it cost, and what you estimate it is worth today."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add property
          </Button>
        }
      />

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
        </div>
      ) : properties.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No properties yet"
          description="Add a house, lot, commercial unit or vehicle to track its value against what you paid."
          action={<Button onClick={openCreate}>Add your first property</Button>}
        />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Market value
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{formatCurrency(totals.marketValue, currency)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {totals.count} {totals.count === 1 ? 'property' : 'properties'} tracked
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Acquisition cost
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">
                  {formatCurrency(totals.acquisitionCost, currency)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Total purchase price paid</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Unrealised change
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  className={cn(
                    'ed-figure text-2xl',
                    totals.appreciation >= 0 ? 'text-success' : 'text-destructive',
                  )}
                >
                  {formatSignedCurrency(totals.appreciation, currency)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {totals.appreciationPercent !== null
                    ? `${formatPercent(totals.appreciationPercent)} against cost`
                    : 'No cost basis recorded'}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Largest holding
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">
                  {formatCurrency(
                    properties.reduce((max, item) => Math.max(max, Number(item.current_value)), 0),
                    currency,
                  )}
                </p>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {properties.slice().sort((a, b) => Number(b.current_value) - Number(a.current_value))[0]
                    ?.name ?? '—'}
                </p>
              </CardContent>
            </Card>
          </div>

          <section>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-3">
              <h2 className="text-lg text-balance">Holdings</h2>
              <p className="text-xs text-muted-foreground">Sorted by estimated value</p>
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {properties.map((property) => {
                const cost = Number(property.acquisition_cost);
                const value = Number(property.current_value);
                const change = value - cost;
                const changePercent = cost > 0 ? (change / cost) * 100 : null;
                return (
                  <Card key={property.id} className="flex h-full flex-col">
                    <CardHeader className="pb-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <CardTitle className="truncate text-base">{property.name}</CardTitle>
                          <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {property.location || 'No location recorded'}
                            </span>
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className="shrink-0 whitespace-nowrap border-border bg-muted text-muted-foreground"
                        >
                          {PROPERTY_TYPE_LABEL[property.property_type] ?? property.property_type}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col">
                      <div className="flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <p className="ed-meta">Estimated value</p>
                          <p className="ed-figure mt-1 text-2xl">
                            {formatCurrency(value, currency)}
                          </p>
                        </div>
                        <div className="min-w-0 text-right">
                          <p className="ed-meta">Acquired for</p>
                          <p className="mt-1 text-sm font-medium">{formatCurrency(cost, currency)}</p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
                        <span
                          className={cn(
                            'flex items-center gap-1 text-xs font-medium',
                            change >= 0 ? 'text-success' : 'text-destructive',
                          )}
                        >
                          {change >= 0 ? (
                            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                          )}
                          {formatSignedCurrency(change, currency)}
                          {changePercent !== null ? ` (${formatPercent(changePercent)})` : ''}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {property.purchase_date
                            ? `Bought ${formatDate(property.purchase_date)}`
                            : 'Purchase date unknown'}
                        </span>
                      </div>

                      <div className="mt-auto flex gap-2 pt-5">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="flex-1"
                          onClick={() => openEdit(property)}
                        >
                          <Pencil className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                          Edit property
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setPendingDelete(property)}
                          aria-label={`Delete ${property.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit property' : 'Add property'}</DialogTitle>
            <DialogDescription>
              Record what you paid and what you estimate it is worth now.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prop-name">Property name</Label>
              <Input
                id="prop-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="e.g. Quezon City condo"
                className="px-3"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="prop-type">Property type</Label>
                <Select
                  value={form.property_type}
                  onValueChange={(value) =>
                    setForm({ ...form, property_type: value as PropertyType })
                  }
                >
                  <SelectTrigger id="prop-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROPERTY_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {PROPERTY_TYPE_LABEL[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="prop-location">Location</Label>
                <Input
                  id="prop-location"
                  value={form.location}
                  onChange={(event) => setForm({ ...form, location: event.target.value })}
                  placeholder="Optional"
                  className="px-3"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="prop-purchased">Purchase date</Label>
                <Input
                  id="prop-purchased"
                  type="date"
                  value={form.purchase_date}
                  onChange={(event) => setForm({ ...form, purchase_date: event.target.value })}
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prop-cost">Acquisition cost</Label>
                <Input
                  id="prop-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.acquisition_cost}
                  onChange={(event) => setForm({ ...form, acquisition_cost: event.target.value })}
                  placeholder="0.00"
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prop-value">Current value</Label>
                <Input
                  id="prop-value"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.current_value}
                  onChange={(event) => setForm({ ...form, current_value: event.target.value })}
                  placeholder="0.00"
                  className="px-3"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="prop-notes">Notes</Label>
              <Textarea
                id="prop-notes"
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                placeholder="Optional — title number, mortgage, remarks"
                className="px-3"
                rows={3}
              />
            </div>

            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Add property'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this property?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? `“${pendingDelete.name}” will be removed from your net worth. This cannot be undone.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete property</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
