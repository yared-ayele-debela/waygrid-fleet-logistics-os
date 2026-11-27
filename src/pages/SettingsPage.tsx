import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Bell,
  Building2,
  MapPin,
  Plug,
  Plus,
  Save,
  Users,
} from 'lucide-react';
import { applyLaravelValidationErrors } from '@/api/errors';
import {
  useAddDepot,
  useInviteUser,
  useSettings,
  useToggleIntegration,
  useUpdateCompanySettings,
  useUpdateNotificationRule,
  useUpdateUserRole,
} from '@/features/settings/hooks';
import {
  ErrorState,
  Modal,
  SkeletonCard,
  StatusBadge,
} from '@/components/shared';
import type { CompanySettings, UserRole } from '@/types';
import { ROLE_LABELS } from '@/config/permissions';
import { useUIStore } from '@/stores/useUIStore';
import { cn } from '@/lib/cn';

type SettingsTab = 'company' | 'depots' | 'users' | 'notifications' | 'integrations';

const companySchema = z.object({
  companyName: z.string().min(2, 'Company name is required'),
  legalEntity: z.string().min(2, 'Legal entity is required'),
  taxId: z.string().min(4, 'Tax / VAT ID is required'),
  hqAddress: z.string().min(5, 'HQ address is required'),
  timezone: z.string().min(2),
  defaultCurrency: z.enum(['USD', 'EUR', 'GBP']),
  distanceUnit: z.enum(['km', 'mi']),
  weightUnit: z.enum(['kg', 'lb']),
});

const depotSchema = z.object({
  name: z.string().min(3, 'Depot name required'),
  code: z.string().min(3, 'Code required').max(10),
  city: z.string().min(2, 'City required'),
  country: z.string().min(2, 'Country required'),
  region: z.enum(['EU', 'US']),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  capacityTrucks: z.coerce.number().int().min(2).max(200),
  managerName: z.string().min(2, 'Manager name required'),
});

const inviteSchema = z.object({
  name: z.string().min(2, 'Full name required'),
  email: z.string().email('Valid email required'),
  role: z.enum(['admin', 'fleet_manager', 'dispatcher', 'driver']),
  depotId: z.string().min(1),
});

export function SettingsPage() {
  const addToast = useUIStore((s) => s.addToast);

  const [tab, setTab] = useState<SettingsTab>('company');
  const [depotModalOpen, setDepotModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);

  const settingsQuery = useSettings();
  const companyMutation = useUpdateCompanySettings();
  const depotMutation = useAddDepot();
  const roleMutation = useUpdateUserRole();
  const inviteMutation = useInviteUser();
  const ruleMutation = useUpdateNotificationRule();
  const integrationMutation = useToggleIntegration();

  const companyForm = useForm<CompanySettings>({
    resolver: zodResolver(companySchema),
  });

  const depotForm = useForm<z.infer<typeof depotSchema>>({
    resolver: zodResolver(depotSchema),
    defaultValues: {
      name: 'Antwerp Port Cross-Dock',
      code: 'ANR-04',
      city: 'Antwerp',
      country: 'Belgium',
      region: 'EU',
      lat: 51.2194,
      lng: 4.4025,
      capacityTrucks: 18,
      managerName: 'Koen Peeters',
    },
  });

  const inviteForm = useForm<z.infer<typeof inviteSchema>>({
    resolver: zodResolver(inviteSchema),
    defaultValues: {
      name: '',
      email: '',
      role: 'dispatcher',
      depotId: '',
    },
  });

  useEffect(() => {
    if (settingsQuery.data?.company) {
      companyForm.reset(settingsQuery.data.company);
    }
    if (settingsQuery.data?.depots?.[0]?.id && !inviteForm.getValues('depotId')) {
      inviteForm.setValue('depotId', settingsQuery.data.depots[0].id);
    }
  }, [settingsQuery.data?.company, settingsQuery.data?.depots, companyForm, inviteForm]);

  useEffect(() => {
    if (companyMutation.error) {
      applyLaravelValidationErrors(companyMutation.error, companyForm.setError);
    }
  }, [companyMutation.error, companyForm.setError]);

  useEffect(() => {
    if (depotMutation.error) {
      applyLaravelValidationErrors(depotMutation.error, depotForm.setError);
    }
  }, [depotMutation.error, depotForm.setError]);

  useEffect(() => {
    if (inviteMutation.error) {
      applyLaravelValidationErrors(inviteMutation.error, inviteForm.setError);
    }
  }, [inviteMutation.error, inviteForm.setError]);

  if (settingsQuery.isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (settingsQuery.isError || !settingsQuery.data) {
    return (
      <ErrorState
        title="Settings Unavailable"
        onRetry={() => settingsQuery.refetch()}
      />
    );
  }

  const { depots, users, notificationRules, integrations } = settingsQuery.data;

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Building2 }> = [
    { id: 'company', label: 'Company Profile', icon: Building2 },
    { id: 'depots', label: 'Depots & Locations', icon: MapPin },
    { id: 'users', label: 'Users & Roles', icon: Users },
    { id: 'notifications', label: 'Notification Rules', icon: Bell },
    { id: 'integrations', label: 'Integrations', icon: Plug },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">System Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Configure Waygrid organization defaults, regional depots, team RBAC roles, alerts, and telematics integrations.
        </p>
      </div>

      {/* Tab Bar */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="scrollbar-thin flex items-center gap-1 overflow-x-auto rounded-full bg-subtle p-1 w-fit max-w-full"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                'haulora-pill text-xs px-4 py-1.5 whitespace-nowrap',
                active ? 'haulora-pill-active' : 'haulora-pill-idle',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 1. COMPANY PROFILE */}
      {tab === 'company' && (
        <form
          onSubmit={companyForm.handleSubmit((vals) =>
            companyMutation.mutate(vals, {
              onSuccess: () => addToast({ title: 'Company profile updated', variant: 'success' }),
            }),
          )}
          className="haulora-card max-w-3xl p-6 space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-ink">Company Name *</label>
              <input {...companyForm.register('companyName')} className="haulora-input mt-1" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Legal Entity *</label>
              <input {...companyForm.register('legalEntity')} className="haulora-input mt-1" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">VAT / Tax ID *</label>
              <input {...companyForm.register('taxId')} className="haulora-input mt-1" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Primary Timezone</label>
              <select {...companyForm.register('timezone')} className="haulora-input mt-1">
                <option value="Europe/Amsterdam">Europe/Amsterdam (CET)</option>
                <option value="Europe/Berlin">Europe/Berlin (CET)</option>
                <option value="America/Chicago">America/Chicago (CST)</option>
                <option value="America/New_York">America/New_York (EST)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-ink">Headquarters Address *</label>
              <input {...companyForm.register('hqAddress')} className="haulora-input mt-1" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Default Currency</label>
              <select {...companyForm.register('defaultCurrency')} className="haulora-input mt-1">
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink">Distance</label>
                <select {...companyForm.register('distanceUnit')} className="haulora-input mt-1">
                  <option value="km">Kilometers (km)</option>
                  <option value="mi">Miles (mi)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Weight</label>
                <select {...companyForm.register('weightUnit')} className="haulora-input mt-1">
                  <option value="kg">Kilograms (kg)</option>
                  <option value="lb">Pounds (lb)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-border pt-4">
            <button
              type="submit"
              disabled={companyMutation.isPending}
              className="haulora-btn-primary"
            >
              <Save className="h-4 w-4" />
              {companyMutation.isPending ? 'Saving...' : 'Save Company Profile'}
            </button>
          </div>
        </form>
      )}

      {/* 2. DEPOTS & LOCATIONS */}
      {tab === 'depots' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setDepotModalOpen(true)}
              className="haulora-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Add Depot
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {depots.map((depot) => (
              <div key={depot.id} className="haulora-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-300">
                      {depot.code}
                    </span>
                    <h3 className="text-sm font-bold text-ink">{depot.name}</h3>
                    <p className="text-xs text-muted">
                      {depot.city}, {depot.country}
                    </p>
                  </div>
                  <StatusBadge label={depot.region} variant={depot.region === 'EU' ? 'brand' : 'success'} dot={false} />
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                  <span className="text-muted">Manager: <strong className="text-ink">{depot.managerName}</strong></span>
                  <span className="font-semibold text-ink">
                    {depot.activeTrucks} / {depot.capacityTrucks} bays
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. USERS & ROLES */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setInviteModalOpen(true)}
              className="haulora-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Invite Team Member
            </button>
          </div>

          <div className="haulora-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-muted">
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Role (RBAC)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.map((usr) => (
                    <tr key={usr.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                            {usr.avatarInitials}
                          </span>
                          <span className="font-semibold text-ink">{usr.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">{usr.email}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={usr.status} />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Change role for ${usr.name}`}
                          value={usr.role}
                          onChange={(e) =>
                            roleMutation.mutate(
                              {
                                userId: usr.id,
                                role: e.target.value as UserRole,
                              },
                              {
                                onSuccess: (updated) =>
                                  addToast({
                                    title: `Updated role for ${updated.name}`,
                                    description: `Assigned ${ROLE_LABELS[updated.role]} permissions.`,
                                    variant: 'info',
                                  }),
                              },
                            )
                          }
                          className="haulora-input w-auto rounded-full py-1 text-xs font-semibold"
                        >
                          {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABELS[role]}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. NOTIFICATION RULES */}
      {tab === 'notifications' && (
        <div className="haulora-card divide-y divide-border">
          {notificationRules.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div>
                <p className="text-sm font-semibold text-ink">{rule.name}</p>
                <p className="font-mono text-xs text-muted">{rule.event}</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                {(['email', 'sms', 'inApp'] as const).map((channel) => (
                  <label key={channel} className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={rule.channels[channel]}
                      onChange={(e) =>
                        ruleMutation.mutate({
                          ruleId: rule.id,
                          patch: {
                            event: rule.event,
                            name: rule.name,
                            enabled: rule.enabled,
                            channels: {
                              ...rule.channels,
                              [channel]: e.target.checked,
                            },
                          },
                        })
                      }
                      className="rounded border-border text-brand-600 focus:ring-brand-500"
                    />
                    {channel === 'inApp' ? 'In-App' : channel.toUpperCase()}
                  </label>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    ruleMutation.mutate({
                      ruleId: rule.id,
                      patch: {
                        event: rule.event,
                        name: rule.name,
                        channels: rule.channels,
                        enabled: !rule.enabled,
                      },
                    })
                  }
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-bold transition-colors',
                    rule.enabled
                      ? 'bg-lime-400 text-slate-950'
                      : 'bg-subtle text-muted border border-border',
                  )}
                >
                  {rule.enabled ? 'Enabled' : 'Paused'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 5. INTEGRATIONS */}
      {tab === 'integrations' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {integrations.map((intg) => (
            <div key={intg.id} className="haulora-card flex flex-col justify-between p-5 space-y-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
                      {intg.category}
                    </span>
                    <h3 className="mt-0.5 text-sm font-bold text-ink">{intg.name}</h3>
                  </div>
                  <StatusBadge
                    label={intg.connected ? 'Connected' : 'Available'}
                    variant={intg.connected ? 'success' : 'neutral'}
                  />
                </div>
                <p className="mt-2 text-xs text-muted">{intg.description}</p>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="text-[11px] text-muted">
                  {intg.lastSync ? `Synced ${intg.lastSync}` : 'Not configured'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    integrationMutation.mutate(intg.id, {
                      onSuccess: (updated) =>
                        addToast({
                          title: `${updated.name} ${updated.connected ? 'connected' : 'disconnected'}`,
                          variant: updated.connected ? 'success' : 'info',
                        }),
                    })
                  }
                  className={
                    intg.connected
                      ? 'haulora-btn-secondary py-1 text-xs'
                      : 'haulora-btn-primary py-1 text-xs'
                  }
                >
                  {intg.connected ? 'Disconnect' : 'Connect'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Depot Modal */}
      <Modal
        open={depotModalOpen}
        onClose={() => setDepotModalOpen(false)}
        title="Add Regional Depot"
        footer={
          <>
            <button type="button" onClick={() => setDepotModalOpen(false)} className="haulora-btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              form="add-depot-form"
              disabled={depotMutation.isPending}
              className="haulora-btn-primary"
            >
              Save Depot
            </button>
          </>
        }
      >
        <form
          id="add-depot-form"
          onSubmit={depotForm.handleSubmit((v) =>
            depotMutation.mutate(v, {
              onSuccess: (created) => {
                setDepotModalOpen(false);
                depotForm.reset();
                addToast({
                  title: `Depot ${created.code} added`,
                  description: `${created.name} is now available for fleet assignment.`,
                  variant: 'success',
                });
              },
            }),
          )}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Depot Name *</label>
            <input {...depotForm.register('name')} className="haulora-input mt-1" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Code *</label>
            <input {...depotForm.register('code')} className="haulora-input mt-1 uppercase" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Region</label>
            <select {...depotForm.register('region')} className="haulora-input mt-1">
              <option value="EU">EU</option>
              <option value="US">US</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">City *</label>
            <input {...depotForm.register('city')} className="haulora-input mt-1" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Country *</label>
            <input {...depotForm.register('country')} className="haulora-input mt-1" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Truck Capacity</label>
            <input type="number" {...depotForm.register('capacityTrucks')} className="haulora-input mt-1" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Hub Manager *</label>
            <input {...depotForm.register('managerName')} className="haulora-input mt-1" />
          </div>
        </form>
      </Modal>

      {/* Invite User Modal */}
      <Modal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Invite Team Member"
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setInviteModalOpen(false)} className="haulora-btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              form="invite-user-form"
              disabled={inviteMutation.isPending}
              className="haulora-btn-primary"
            >
              Send Invite
            </button>
          </>
        }
      >
        <form
          id="invite-user-form"
          onSubmit={inviteForm.handleSubmit((v) =>
            inviteMutation.mutate(v, {
              onSuccess: (invited) => {
                setInviteModalOpen(false);
                inviteForm.reset();
                addToast({
                  title: `Invitation sent to ${invited.email}`,
                  variant: 'success',
                });
              },
            }),
          )}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs font-semibold text-ink">Full Name *</label>
            <input {...inviteForm.register('name')} className="haulora-input mt-1" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Work Email *</label>
            <input type="email" {...inviteForm.register('email')} className="haulora-input mt-1" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Role</label>
            <select {...inviteForm.register('role')} className="haulora-input mt-1">
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Assigned Depot</label>
            <select {...inviteForm.register('depotId')} className="haulora-input mt-1">
              {depots.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}
