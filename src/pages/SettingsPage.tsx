import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Bell,
  Building2,
  Edit3,
  KeyRound,
  MapPin,
  Plug,
  Plus,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { applyLaravelValidationErrors } from '@/api/errors';
import type { IntegrationItem } from '@/api/settings';
import {
  useAddDepot,
  useDeleteDepot,
  useDeleteNotificationRule,
  useDeleteUser,
  useInviteUser,
  useSettings,
  useSyncIntegration,
  useUpdateCompanySettings,
  useUpdateDepot,
  useUpdateIntegration,
  useUpdateNotificationRule,
  useUpdateUser,
  useUpdateUserRole,
} from '@/features/settings/hooks';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Modal,
  SkeletonCard,
  StatusBadge,
} from '@/components/shared';
import type { CompanySettings, Depot, NotificationRule, User, UserRole } from '@/types';
import { ROLE_LABELS } from '@/config/permissions';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUIStore } from '@/stores/useUIStore';
import { formatRelativeTime } from '@/lib/format';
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
  code: z.string().min(2, 'Code required').max(20, 'Maximum 20 characters'),
  city: z.string().min(2, 'City required'),
  country: z.string().min(2, 'Country required'),
  region: z.enum(['EU', 'US']),
  lat: z.coerce.number().min(-90, 'Min -90').max(90, 'Max 90'),
  lng: z.coerce.number().min(-180, 'Min -180').max(180, 'Max 180'),
  capacityTrucks: z.coerce.number().int().min(1, 'Min 1 truck').max(500, 'Max 500 trucks'),
  managerName: z.string().min(2, 'Manager name required'),
});

const userFormSchema = z.object({
  name: z.string().min(2, 'Full name required'),
  email: z.string().email('Valid email required'),
  role: z.enum(['admin', 'fleet_manager', 'dispatcher', 'driver']),
  depotId: z.string(),
  password: z
    .string()
    .refine((val) => val.trim() === '' || val.length >= 8, {
      message: 'Password must be at least 8 characters',
    }),
});

const integrationSchema = z
  .object({
    enabled: z.boolean(),
    endpointUrl: z
      .string()
      .trim()
      .refine((v) => v === '' || /^https?:\/\/.+/.test(v), {
        message: 'Enter a valid http:// or https:// URL',
      }),
    apiKey: z.string(),
    webhookSecret: z.string(),
    clearApiKey: z.boolean().optional(),
    clearWebhookSecret: z.boolean().optional(),
    channel: z.string().optional(),
    organizationId: z.string().optional(),
    syncIntervalMinutes: z.coerce.number().int().min(5, 'Min 5 min').max(1440, 'Max 1440 min'),
  })
  .refine((v) => !v.enabled || v.endpointUrl.length > 0, {
    path: ['endpointUrl'],
    message: 'Endpoint URL is required when enabling this integration',
  });

type DepotFormValues = z.infer<typeof depotSchema>;
type UserFormValues = z.infer<typeof userFormSchema>;
type IntegrationFormValues = z.infer<typeof integrationSchema>;

const DEFAULT_DEPOT_VALUES: DepotFormValues = {
  name: 'Antwerp Port Cross-Dock',
  code: 'ANR-04',
  city: 'Antwerp',
  country: 'Belgium',
  region: 'EU',
  lat: 51.2194,
  lng: 4.4025,
  capacityTrucks: 18,
  managerName: 'Koen Peeters',
};

export function SettingsPage() {
  const currentUser = useAuthStore((s) => s.user);
  const addToast = useUIStore((s) => s.addToast);

  const [tab, setTab] = useState<SettingsTab>('company');

  // Depot modal & delete state
  const [depotModalOpen, setDepotModalOpen] = useState(false);
  const [editingDepot, setEditingDepot] = useState<Depot | null>(null);
  const [deletingDepot, setDeletingDepot] = useState<Depot | null>(null);

  // User modal & delete state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);

  // Notification rule delete state
  const [deletingRule, setDeletingRule] = useState<NotificationRule | null>(null);

  // Integration configure & sync state
  const [configuringIntegration, setConfiguringIntegration] = useState<IntegrationItem | null>(null);
  const [syncingProvider, setSyncingProvider] = useState<string | null>(null);

  const settingsQuery = useSettings();
  const companyMutation = useUpdateCompanySettings();
  const addDepotMutation = useAddDepot();
  const updateDepotMutation = useUpdateDepot();
  const deleteDepotMutation = useDeleteDepot();
  const roleMutation = useUpdateUserRole();
  const inviteMutation = useInviteUser();
  const updateUserMutation = useUpdateUser();
  const deleteUserMutation = useDeleteUser();
  const ruleMutation = useUpdateNotificationRule();
  const deleteRuleMutation = useDeleteNotificationRule();
  const updateIntegrationMutation = useUpdateIntegration();
  const syncIntegrationMutation = useSyncIntegration();

  const companyForm = useForm<CompanySettings>({
    resolver: zodResolver(companySchema),
  });

  const depotForm = useForm<DepotFormValues>({
    resolver: zodResolver(depotSchema),
    defaultValues: DEFAULT_DEPOT_VALUES,
  });

  const userForm = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      name: '',
      email: '',
      role: 'dispatcher',
      depotId: '',
      password: '',
    },
  });

  const integrationForm = useForm<IntegrationFormValues>({
    resolver: zodResolver(integrationSchema),
    defaultValues: {
      enabled: false,
      endpointUrl: '',
      apiKey: '',
      webhookSecret: '',
      clearApiKey: false,
      clearWebhookSecret: false,
      channel: '#fleet-ops',
      organizationId: '',
      syncIntervalMinutes: 30,
    },
  });

  useEffect(() => {
    if (settingsQuery.data?.company) {
      companyForm.reset(settingsQuery.data.company);
    }
    if (settingsQuery.data?.depots?.[0]?.id && !userForm.getValues('depotId')) {
      userForm.setValue('depotId', settingsQuery.data.depots[0].id);
    }
  }, [settingsQuery.data?.company, settingsQuery.data?.depots, companyForm, userForm]);

  useEffect(() => {
    if (companyMutation.error) {
      applyLaravelValidationErrors(companyMutation.error, companyForm.setError);
    }
  }, [companyMutation.error, companyForm.setError]);

  const activeDepotError = editingDepot ? updateDepotMutation.error : addDepotMutation.error;
  useEffect(() => {
    if (activeDepotError) {
      applyLaravelValidationErrors(activeDepotError, depotForm.setError, {
        capacity_trucks: 'capacityTrucks',
      });
    }
  }, [activeDepotError, depotForm.setError]);

  const activeUserError = editingUser ? updateUserMutation.error : inviteMutation.error;
  useEffect(() => {
    if (activeUserError) {
      applyLaravelValidationErrors(activeUserError, userForm.setError);
    }
  }, [activeUserError, userForm.setError]);

  useEffect(() => {
    if (updateIntegrationMutation.error) {
      applyLaravelValidationErrors(updateIntegrationMutation.error, integrationForm.setError, {
        endpoint_url: 'endpointUrl',
        api_key: 'apiKey',
        webhook_secret: 'webhookSecret',
      });
    }
  }, [updateIntegrationMutation.error, integrationForm.setError]);

  const openConfigureIntegrationModal = (intg: IntegrationItem) => {
    setConfiguringIntegration(intg);
    updateIntegrationMutation.reset();
    integrationForm.reset({
      enabled: intg.connected,
      endpointUrl: intg.endpointUrl ?? '',
      apiKey: '',
      webhookSecret: '',
      clearApiKey: false,
      clearWebhookSecret: false,
      channel: intg.settings.channel ?? '#fleet-ops',
      organizationId: intg.settings.organizationId ?? '',
      syncIntervalMinutes: intg.settings.syncIntervalMinutes ?? 30,
    });
  };

  const handleSaveIntegration = (values: IntegrationFormValues) => {
    if (!configuringIntegration) return;
    const provider = configuringIntegration.provider;

    updateIntegrationMutation.mutate(
      {
        provider,
        input: {
          enabled: values.enabled,
          endpointUrl: values.endpointUrl || null,
          apiKey: values.apiKey || undefined,
          webhookSecret: values.webhookSecret || undefined,
          clearApiKey: values.clearApiKey,
          clearWebhookSecret: values.clearWebhookSecret,
          settings:
            provider === 'slack_webhooks'
              ? {
                  channel: values.channel?.trim() || '#fleet-ops',
                  syncIntervalMinutes: values.syncIntervalMinutes,
                }
              : {
                  organizationId: values.organizationId?.trim() || '',
                  syncIntervalMinutes: values.syncIntervalMinutes,
                },
        },
      },
      {
        onSuccess: (updated) => {
          setConfiguringIntegration(null);
          addToast({
            title: `${updated.name} saved`,
            description: updated.connected
              ? 'Credentials encrypted at rest and integration enabled.'
              : 'Integration settings saved (currently disabled).',
            variant: 'success',
          });
        },
        onError: (err) => {
          addToast({
            title: 'Failed to save integration',
            description: err instanceof Error ? err.message : 'Check fields and retry.',
            variant: 'error',
          });
        },
      },
    );
  };

  const handleSyncIntegration = (intg: IntegrationItem) => {
    setSyncingProvider(intg.provider);
    syncIntegrationMutation.mutate(intg.provider, {
      onSuccess: (updated) => {
        setSyncingProvider(null);
        addToast({
          title:
            updated.lastSyncStatus === 'failed'
              ? `${updated.name} sync failed`
              : `${updated.name} sync ${updated.lastSyncStatus === 'queued' ? 'queued' : 'completed'}`,
          description: updated.lastSyncMessage ?? 'Background sync job dispatched.',
          variant: updated.lastSyncStatus === 'failed' ? 'error' : 'success',
        });
      },
      onError: (err) => {
        setSyncingProvider(null);
        addToast({
          title: `Unable to sync ${intg.name}`,
          description: err instanceof Error ? err.message : 'Please check integration configuration.',
          variant: 'error',
        });
      },
    });
  };

  const openCreateDepotModal = () => {
    setEditingDepot(null);
    addDepotMutation.reset();
    updateDepotMutation.reset();
    depotForm.reset(DEFAULT_DEPOT_VALUES);
    setDepotModalOpen(true);
  };

  const openEditDepotModal = (depot: Depot) => {
    setEditingDepot(depot);
    addDepotMutation.reset();
    updateDepotMutation.reset();
    depotForm.reset({
      name: depot.name,
      code: depot.code,
      city: depot.city,
      country: depot.country,
      region: depot.region,
      lat: depot.lat,
      lng: depot.lng,
      capacityTrucks: depot.capacityTrucks,
      managerName: depot.managerName || 'Hub Operations',
    });
    setDepotModalOpen(true);
  };

  const handleSaveDepot = (values: DepotFormValues) => {
    if (editingDepot) {
      updateDepotMutation.mutate(
        { depotId: editingDepot.id, input: values },
        {
          onSuccess: (updated) => {
            setDepotModalOpen(false);
            setEditingDepot(null);
            addToast({
              title: `Depot ${updated.code} updated`,
              description: `${updated.name} changes saved.`,
              variant: 'success',
            });
          },
          onError: (err) => {
            addToast({
              title: 'Failed to update depot',
              description: err instanceof Error ? err.message : 'Check fields and retry.',
              variant: 'error',
            });
          },
        },
      );
      return;
    }

    addDepotMutation.mutate(values, {
      onSuccess: (created) => {
        setDepotModalOpen(false);
        depotForm.reset(DEFAULT_DEPOT_VALUES);
        addToast({
          title: `Depot ${created.code} added`,
          description: `${created.name} is now available for fleet assignment.`,
          variant: 'success',
        });
      },
      onError: (err) => {
        addToast({
          title: 'Failed to add depot',
          description: err instanceof Error ? err.message : 'Check fields and retry.',
          variant: 'error',
        });
      },
    });
  };

  const handleDeleteDepot = () => {
    if (!deletingDepot) return;
    const label = `${deletingDepot.code} (${deletingDepot.name})`;
    deleteDepotMutation.mutate(deletingDepot.id, {
      onSuccess: () => {
        setDeletingDepot(null);
        addToast({
          title: 'Depot deleted',
          description: `${label} removed from regional hubs.`,
          variant: 'info',
        });
      },
      onError: (err) => {
        addToast({
          title: 'Unable to delete depot',
          description: err instanceof Error ? err.message : 'Please retry.',
          variant: 'error',
        });
      },
    });
  };

  const openInviteUserModal = () => {
    setEditingUser(null);
    inviteMutation.reset();
    updateUserMutation.reset();
    userForm.reset({
      name: '',
      email: '',
      role: 'dispatcher',
      depotId: settingsQuery.data?.depots?.[0]?.id ?? '',
      password: '',
    });
    setUserModalOpen(true);
  };

  const openEditUserModal = (usr: User) => {
    setEditingUser(usr);
    inviteMutation.reset();
    updateUserMutation.reset();
    userForm.reset({
      name: usr.name,
      email: usr.email,
      role: usr.role,
      depotId: usr.depotId || settingsQuery.data?.depots?.[0]?.id || '',
      password: '',
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = (values: UserFormValues) => {
    if (editingUser) {
      updateUserMutation.mutate(
        {
          userId: editingUser.id,
          input: {
            name: values.name,
            email: values.email,
            role: values.role,
            depotId: values.depotId,
            password: values.password.trim() || undefined,
          },
        },
        {
          onSuccess: (updated) => {
            setUserModalOpen(false);
            setEditingUser(null);
            addToast({
              title: `Updated ${updated.name}`,
              description: `${updated.email} (${ROLE_LABELS[updated.role]}) saved.`,
              variant: 'success',
            });
          },
          onError: (err) => {
            addToast({
              title: 'Failed to update user',
              description: err instanceof Error ? err.message : 'Check fields and retry.',
              variant: 'error',
            });
          },
        },
      );
      return;
    }

    inviteMutation.mutate(
      {
        name: values.name,
        email: values.email,
        role: values.role,
        depotId: values.depotId,
      },
      {
        onSuccess: (invited) => {
          setUserModalOpen(false);
          userForm.reset();
          addToast({
            title: `Invitation sent to ${invited.email}`,
            variant: 'success',
          });
        },
        onError: (err) => {
          addToast({
            title: 'Failed to invite user',
            description: err instanceof Error ? err.message : 'Check fields and retry.',
            variant: 'error',
          });
        },
      },
    );
  };

  const handleDeleteUser = () => {
    if (!deletingUser) return;
    const label = `${deletingUser.name} (${deletingUser.email})`;
    deleteUserMutation.mutate(deletingUser.id, {
      onSuccess: () => {
        setDeletingUser(null);
        addToast({
          title: 'User removed',
          description: `${label} revoked from Waygrid workspace.`,
          variant: 'info',
        });
      },
      onError: (err) => {
        addToast({
          title: 'Unable to delete user',
          description: err instanceof Error ? err.message : 'Please retry.',
          variant: 'error',
        });
      },
    });
  };

  const handleDeleteRule = () => {
    if (!deletingRule) return;
    const ruleName = deletingRule.name;
    deleteRuleMutation.mutate(deletingRule, {
      onSuccess: () => {
        setDeletingRule(null);
        addToast({
          title: 'Notification rule deleted',
          description: `${ruleName} removed.`,
          variant: 'info',
        });
      },
      onError: (err) => {
        addToast({
          title: 'Unable to delete rule',
          description: err instanceof Error ? err.message : 'Please retry.',
          variant: 'error',
        });
      },
    });
  };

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
                <option value="UTC">UTC</option>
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
              onClick={openCreateDepotModal}
              className="haulora-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Add Depot
            </button>
          </div>

          {depots.length === 0 ? (
            <div className="haulora-card p-6">
              <EmptyState
                title="No depots configured"
                description="Add a regional depot to organize fleet vehicles, drivers, and dispatch hubs."
                action={
                  <button
                    type="button"
                    onClick={openCreateDepotModal}
                    className="haulora-btn-primary"
                  >
                    <Plus className="h-4 w-4" />
                    Add Depot
                  </button>
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {depots.map((depot) => (
                <div key={depot.id} className="haulora-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-300">
                        {depot.code}
                      </span>
                      <h3 className="truncate text-sm font-bold text-ink">{depot.name}</h3>
                      <p className="text-xs text-muted">
                        {depot.city}, {depot.country}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <StatusBadge
                        label={depot.region}
                        variant={depot.region === 'EU' ? 'brand' : 'success'}
                        dot={false}
                      />
                      <button
                        type="button"
                        onClick={() => openEditDepotModal(depot)}
                        aria-label={`Edit depot ${depot.name}`}
                        title={`Edit ${depot.name}`}
                        className="rounded-lg p-1.5 text-muted transition-colors hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-950/60"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingDepot(depot)}
                        aria-label={`Delete depot ${depot.name}`}
                        title={`Delete ${depot.name}`}
                        className="rounded-lg p-1.5 text-muted transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                    <span className="text-muted">
                      Manager: <strong className="text-ink">{depot.managerName}</strong>
                    </span>
                    <span className="font-semibold text-ink">
                      {depot.activeTrucks} / {depot.capacityTrucks} bays
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. USERS & ROLES */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openInviteUserModal}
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
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.map((usr) => {
                    const isSelf =
                      currentUser !== null &&
                      (currentUser.email.toLowerCase() === usr.email.toLowerCase() ||
                        currentUser.id === usr.id);
                    return (
                      <tr key={usr.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                              {usr.avatarInitials}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-ink">{usr.name}</span>
                              {isSelf && (
                                <span className="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-semibold text-muted border border-border">
                                  You
                                </span>
                              )}
                            </div>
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
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditUserModal(usr)}
                              aria-label={`Edit user ${usr.name}`}
                              title={`Edit ${usr.name}`}
                              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-950/60"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => setDeletingUser(usr)}
                              aria-label={`Delete user ${usr.name}`}
                              title={
                                isSelf
                                  ? 'You cannot delete your own account'
                                  : `Delete ${usr.name}`
                              }
                              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. NOTIFICATION RULES */}
      {tab === 'notifications' && (
        <div className="haulora-card divide-y divide-border">
          {notificationRules.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No notification rules configured"
                description="Alert delivery rules for fleet events will appear here."
              />
            </div>
          ) : (
            notificationRules.map((rule) => (
              <div
                key={rule.id}
                className="flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">{rule.name}</p>
                  <p className="font-mono text-xs text-muted">{rule.event}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
                  {(['email', 'sms', 'inApp'] as const).map((channel) => (
                    <label
                      key={channel}
                      className="inline-flex items-center gap-1.5 font-medium text-ink"
                    >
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
                  <button
                    type="button"
                    onClick={() => setDeletingRule(rule)}
                    aria-label={`Delete notification rule ${rule.name}`}
                    title={`Delete ${rule.name}`}
                    className="rounded-lg p-1.5 text-muted transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. INTEGRATIONS */}
      {tab === 'integrations' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-brand-200/80 bg-brand-50/60 px-4 py-3 text-xs text-brand-900 dark:border-brand-900/70 dark:bg-brand-950/30 dark:text-brand-200 flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
            <span>
              API keys and webhook signing secrets are encrypted at rest via Laravel&apos;s{' '}
              <code className="font-mono font-semibold">encrypted</code> cast and never returned in plaintext. Outbound sync requests include HMAC-SHA256 signatures when configured.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {integrations.map((intg) => {
              const isSyncing =
                syncingProvider === intg.provider ||
                intg.lastSyncStatus === 'queued' ||
                intg.lastSyncStatus === 'syncing';

              return (
                <div key={intg.id} className="haulora-card flex flex-col justify-between p-5 space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
                          {intg.category}
                        </span>
                        <h3 className="mt-0.5 text-sm font-bold text-ink">{intg.name}</h3>
                      </div>
                      <StatusBadge
                        label={intg.connected ? 'Connected' : 'Disabled'}
                        variant={intg.connected ? 'success' : 'neutral'}
                      />
                    </div>
                    <p className="text-xs text-muted">{intg.description}</p>

                    <div className="space-y-1 rounded-xl border border-border/70 bg-subtle/40 px-3 py-2 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted">Endpoint</span>
                        <span className="truncate max-w-[190px] font-mono text-ink" title={intg.endpointUrl ?? undefined}>
                          {intg.endpointUrl ?? 'Not configured'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted">API Key</span>
                        <span className="inline-flex items-center gap-1 font-mono text-ink">
                          {intg.hasApiKey ? (
                            <>
                              <KeyRound className="h-3 w-3 text-lime-600" />
                              {intg.apiKeyHint ?? 'Encrypted'}
                            </>
                          ) : (
                            <span className="text-muted">None</span>
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted">Webhook HMAC</span>
                        <span className="font-mono text-ink">
                          {intg.hasWebhookSecret ? intg.webhookSecretHint ?? 'Encrypted' : <span className="text-muted">None</span>}
                        </span>
                      </div>
                    </div>

                    {intg.lastSyncMessage && (
                      <p
                        className={cn(
                          'text-[11px]',
                          intg.lastSyncStatus === 'failed' ? 'text-rose-600 dark:text-rose-400' : 'text-muted',
                        )}
                      >
                        {intg.lastSyncMessage}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                    <span className="text-[11px] text-muted">
                      {intg.lastSyncedAt
                        ? `Synced ${formatRelativeTime(intg.lastSyncedAt)}`
                        : 'Never synced'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {intg.connected && intg.endpointUrl && (
                        <button
                          type="button"
                          disabled={isSyncing}
                          onClick={() => handleSyncIntegration(intg)}
                          className="haulora-btn-secondary py-1 px-2.5 text-xs"
                        >
                          <RefreshCw className={cn('h-3 w-3', isSyncing && 'animate-spin')} />
                          {isSyncing ? 'Syncing...' : 'Sync Now'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openConfigureIntegrationModal(intg)}
                        className={
                          intg.connected
                            ? 'haulora-btn-secondary py-1 px-3 text-xs'
                            : 'haulora-btn-primary py-1 px-3 text-xs'
                        }
                      >
                        <Settings2 className="h-3 w-3" />
                        Configure
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add / Edit Depot Modal */}
      <Modal
        open={depotModalOpen}
        onClose={() => {
          setDepotModalOpen(false);
          setEditingDepot(null);
        }}
        title={editingDepot ? `Edit Depot ${editingDepot.code}` : 'Add Regional Depot'}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setDepotModalOpen(false);
                setEditingDepot(null);
              }}
              className="haulora-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="depot-form"
              disabled={addDepotMutation.isPending || updateDepotMutation.isPending}
              className="haulora-btn-primary"
            >
              {addDepotMutation.isPending || updateDepotMutation.isPending
                ? 'Saving...'
                : editingDepot
                  ? 'Save Changes'
                  : 'Save Depot'}
            </button>
          </>
        }
      >
        <form
          id="depot-form"
          onSubmit={depotForm.handleSubmit(handleSaveDepot)}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Depot Name *</label>
            <input {...depotForm.register('name')} className="haulora-input mt-1" />
            {depotForm.formState.errors.name && (
              <p className="mt-1 text-xs text-rose-600">{depotForm.formState.errors.name.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Code *</label>
            <input {...depotForm.register('code')} className="haulora-input mt-1 uppercase" />
            {depotForm.formState.errors.code && (
              <p className="mt-1 text-xs text-rose-600">{depotForm.formState.errors.code.message}</p>
            )}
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
            {depotForm.formState.errors.city && (
              <p className="mt-1 text-xs text-rose-600">{depotForm.formState.errors.city.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Country *</label>
            <input {...depotForm.register('country')} className="haulora-input mt-1" />
            {depotForm.formState.errors.country && (
              <p className="mt-1 text-xs text-rose-600">
                {depotForm.formState.errors.country.message}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Latitude</label>
            <input
              type="number"
              step="0.0001"
              {...depotForm.register('lat')}
              className="haulora-input mt-1"
            />
            {depotForm.formState.errors.lat && (
              <p className="mt-1 text-xs text-rose-600">{depotForm.formState.errors.lat.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Longitude</label>
            <input
              type="number"
              step="0.0001"
              {...depotForm.register('lng')}
              className="haulora-input mt-1"
            />
            {depotForm.formState.errors.lng && (
              <p className="mt-1 text-xs text-rose-600">{depotForm.formState.errors.lng.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Truck Capacity</label>
            <input
              type="number"
              {...depotForm.register('capacityTrucks')}
              className="haulora-input mt-1"
            />
            {depotForm.formState.errors.capacityTrucks && (
              <p className="mt-1 text-xs text-rose-600">
                {depotForm.formState.errors.capacityTrucks.message}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Hub Manager *</label>
            <input {...depotForm.register('managerName')} className="haulora-input mt-1" />
            {depotForm.formState.errors.managerName && (
              <p className="mt-1 text-xs text-rose-600">
                {depotForm.formState.errors.managerName.message}
              </p>
            )}
          </div>
        </form>
      </Modal>

      {/* Invite / Edit User Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => {
          setUserModalOpen(false);
          setEditingUser(null);
        }}
        title={editingUser ? `Edit ${editingUser.name}` : 'Invite Team Member'}
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setUserModalOpen(false);
                setEditingUser(null);
              }}
              className="haulora-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="user-form"
              disabled={inviteMutation.isPending || updateUserMutation.isPending}
              className="haulora-btn-primary"
            >
              {inviteMutation.isPending || updateUserMutation.isPending
                ? 'Saving...'
                : editingUser
                  ? 'Save User'
                  : 'Send Invite'}
            </button>
          </>
        }
      >
        <form
          id="user-form"
          onSubmit={userForm.handleSubmit(handleSaveUser)}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs font-semibold text-ink">Full Name *</label>
            <input {...userForm.register('name')} className="haulora-input mt-1" />
            {userForm.formState.errors.name && (
              <p className="mt-1 text-xs text-rose-600">{userForm.formState.errors.name.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Work Email *</label>
            <input type="email" {...userForm.register('email')} className="haulora-input mt-1" />
            {userForm.formState.errors.email && (
              <p className="mt-1 text-xs text-rose-600">{userForm.formState.errors.email.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Role</label>
            <select {...userForm.register('role')} className="haulora-input mt-1">
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Assigned Depot</label>
            <select {...userForm.register('depotId')} className="haulora-input mt-1">
              {depots.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          {editingUser && (
            <div>
              <label className="block text-xs font-semibold text-ink">
                New Password <span className="font-normal text-muted">(leave blank to keep current)</span>
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                {...userForm.register('password')}
                className="haulora-input mt-1"
              />
              {userForm.formState.errors.password && (
                <p className="mt-1 text-xs text-rose-600">
                  {userForm.formState.errors.password.message}
                </p>
              )}
            </div>
          )}
        </form>
      </Modal>

      {/* Delete Depot Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingDepot)}
        onClose={() => setDeletingDepot(null)}
        onConfirm={handleDeleteDepot}
        loading={deleteDepotMutation.isPending}
        title={`Delete Depot ${deletingDepot?.code ?? ''}?`}
        description={`This removes ${deletingDepot?.name ?? 'this depot'} from active hub locations. Assigned vehicles and drivers will become unassigned.`}
        confirmLabel="Delete Depot"
      />

      {/* Delete User Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        onConfirm={handleDeleteUser}
        loading={deleteUserMutation.isPending}
        title={`Delete User ${deletingUser?.name ?? ''}?`}
        description={`This revokes workspace access for ${deletingUser?.email ?? 'this account'} and deletes their user profile.`}
        confirmLabel="Delete User"
      />

      {/* Configure Integration Credentials Modal */}
      <Modal
        open={Boolean(configuringIntegration)}
        onClose={() => setConfiguringIntegration(null)}
        title={`Configure ${configuringIntegration?.name ?? 'Integration'}`}
        description="Endpoint URL and encrypted API / webhook credentials for background sync jobs."
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfiguringIntegration(null)}
              className="haulora-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="integration-form"
              disabled={updateIntegrationMutation.isPending}
              className="haulora-btn-primary"
            >
              <Save className="h-4 w-4" />
              {updateIntegrationMutation.isPending ? 'Encrypting & Saving...' : 'Save Integration'}
            </button>
          </>
        }
      >
        <form
          id="integration-form"
          onSubmit={integrationForm.handleSubmit(handleSaveIntegration)}
          className="space-y-4"
        >
          <label className="flex items-center justify-between rounded-xl border border-border bg-subtle/40 px-3.5 py-2.5 text-xs font-semibold text-ink">
            <span>Enable Integration &amp; Scheduled Syncs</span>
            <input
              type="checkbox"
              {...integrationForm.register('enabled')}
              className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500"
            />
          </label>

          <div>
            <label className="block text-xs font-semibold text-ink">
              API / Webhook Endpoint URL *
            </label>
            <input
              type="url"
              placeholder={
                configuringIntegration?.provider === 'slack_webhooks'
                  ? 'https://hooks.slack.com/services/T000/B000/XXXX'
                  : 'https://api.provider.com/v1/waygrid/sync'
              }
              {...integrationForm.register('endpointUrl')}
              className="haulora-input mt-1 font-mono text-xs"
            />
            {integrationForm.formState.errors.endpointUrl && (
              <p className="mt-1 text-xs text-rose-600">
                {integrationForm.formState.errors.endpointUrl.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-ink">
                API Key / Bearer Token{' '}
                {configuringIntegration?.hasApiKey && (
                  <span className="font-mono font-normal text-lime-700 dark:text-lime-400">
                    ({configuringIntegration.apiKeyHint})
                  </span>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder={
                  configuringIntegration?.hasApiKey
                    ? 'Leave blank to keep stored key'
                    : 'Enter API key or token'
                }
                {...integrationForm.register('apiKey')}
                className="haulora-input mt-1 font-mono text-xs"
              />
              {configuringIntegration?.hasApiKey && (
                <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-muted">
                  <input
                    type="checkbox"
                    {...integrationForm.register('clearApiKey')}
                    className="rounded border-border text-rose-600 focus:ring-rose-500"
                  />
                  Remove stored API key
                </label>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Webhook Signing Secret{' '}
                {configuringIntegration?.hasWebhookSecret && (
                  <span className="font-mono font-normal text-lime-700 dark:text-lime-400">
                    ({configuringIntegration.webhookSecretHint})
                  </span>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder={
                  configuringIntegration?.hasWebhookSecret
                    ? 'Leave blank to keep stored secret'
                    : 'Optional HMAC-SHA256 secret'
                }
                {...integrationForm.register('webhookSecret')}
                className="haulora-input mt-1 font-mono text-xs"
              />
              {configuringIntegration?.hasWebhookSecret && (
                <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-muted">
                  <input
                    type="checkbox"
                    {...integrationForm.register('clearWebhookSecret')}
                    className="rounded border-border text-rose-600 focus:ring-rose-500"
                  />
                  Remove stored secret
                </label>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {configuringIntegration?.provider === 'slack_webhooks' ? (
              <div>
                <label className="block text-xs font-semibold text-ink">Target Slack Channel</label>
                <input
                  placeholder="#fleet-ops"
                  {...integrationForm.register('channel')}
                  className="haulora-input mt-1 text-xs"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-ink">
                  Organization / Account ID
                </label>
                <input
                  placeholder="e.g. ORG-EU-01"
                  {...integrationForm.register('organizationId')}
                  className="haulora-input mt-1 text-xs"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-ink">
                Sync Interval (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={1440}
                {...integrationForm.register('syncIntervalMinutes')}
                className="haulora-input mt-1 text-xs"
              />
              {integrationForm.formState.errors.syncIntervalMinutes && (
                <p className="mt-1 text-xs text-rose-600">
                  {integrationForm.formState.errors.syncIntervalMinutes.message}
                </p>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* Delete Notification Rule Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingRule)}
        onClose={() => setDeletingRule(null)}
        onConfirm={handleDeleteRule}
        loading={deleteRuleMutation.isPending}
        title={`Delete "${deletingRule?.name ?? ''}" Rule?`}
        description="This removes all channel subscriptions (Email, SMS, In-App) for this event rule."
        confirmLabel="Delete Rule"
      />
    </div>
  );
}
