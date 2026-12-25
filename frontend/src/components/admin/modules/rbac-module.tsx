'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  Lock,
  Save,
  Plus,
  Trash2,
  CheckSquare,
  Square,
  AlertCircle,
  RefreshCw,
  Users,
  History,
  Power,
  X
} from 'lucide-react';

interface PermissionRecord {
  id: string;
  key: string;
  label: string;
  group: string;
}

interface RoleRecord {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  isActive: boolean;
  userCount: number;
  permissionKeys: string[];
  persistedCount: number;
  createdAt: string;
}

interface AssignedUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  status: string;
  lastLoginAt?: string | null;
  createdAt: string;
}

interface RoleHistoryEntry {
  id: string;
  action: string;
  actorEmail: string;
  actorName: string;
  ipAddress: string;
  createdAt: string;
}

export function RBACModule() {
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [permissions, setPermissions] = useState<PermissionRecord[]>([]);
  const [roleHistory, setRoleHistory] = useState<RoleHistoryEntry[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [assignedUsers, setAssignedUsers] = useState<AssignedUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'permissions' | 'users' | 'history'>('permissions');

  // Create Role Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const fetchRolesData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/roles', { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load roles & permissions');

      const fetchedRoles: RoleRecord[] = data.roles || [];
      setRoles(fetchedRoles);
      setPermissions(data.permissions || []);
      setRoleHistory(data.roleHistory || []);

      if (fetchedRoles.length > 0) {
        setSelectedRoleId((prev) => {
          const match = fetchedRoles.find((r) => r.id === prev);
          return match ? match.id : fetchedRoles[0].id;
        });
      }
    } catch (err: any) {
      setError(err.message || 'Network error loading RBAC configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRolesData();
  }, [fetchRolesData]);

  const activeRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  useEffect(() => {
    if (!activeRole) return;
    setEditName(activeRole.name);
    setEditDesc(activeRole.description || '');
    setEditActive(activeRole.isActive !== false);
    setSelectedKeys(activeRole.permissionKeys || []);
  }, [activeRole]);

  const fetchAssignedUsers = useCallback(async (roleId: string) => {
    if (!roleId) return;
    setLoadingUsers(true);
    try {
      const res = await fetch(`/api/admin/roles/${roleId}`, { headers: getHeaders() });
      const data = await res.json();
      if (res.ok && Array.isArray(data.users)) {
        setAssignedUsers(data.users);
      } else {
        setAssignedUsers([]);
      }
    } catch {
      setAssignedUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    if (selectedRoleId && activeSubTab === 'users') {
      fetchAssignedUsers(selectedRoleId);
    }
  }, [selectedRoleId, activeSubTab, fetchAssignedUsers]);

  const groupedPermissions = useMemo(() => {
    const groups: Record<string, PermissionRecord[]> = {};
    for (const p of permissions) {
      const g = p.group || 'General';
      if (!groups[g]) groups[g] = [];
      groups[g].push(p);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [permissions]);

  const isLockedAdmin = activeRole?.name === 'ADMIN';

  const togglePermission = (key: string) => {
    if (isLockedAdmin) return;
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleGroup = (items: PermissionRecord[]) => {
    if (isLockedAdmin) return;
    const keys = items.map((i) => i.key);
    const allSelected = keys.every((k) => selectedKeys.includes(k));
    if (allSelected) {
      setSelectedKeys((prev) => prev.filter((k) => !keys.includes(k)));
    } else {
      setSelectedKeys((prev) => Array.from(new Set([...prev, ...keys])));
    }
  };

  const handleSaveRole = async () => {
    if (!activeRole) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload: any = {
        description: editDesc
      };
      if (!activeRole.isSystem) {
        payload.name = editName;
      }
      if (!isLockedAdmin) {
        payload.isActive = editActive;
        payload.permissionKeys = selectedKeys;
      }

      const res = await fetch(`/api/admin/roles/${activeRole.id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update role');
      setNotice(data.message || `Role '${activeRole.name}' saved to database.`);
      await fetchRolesData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/roles', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          name: newRoleName.trim(),
          description: newRoleDesc.trim(),
          permissionKeys: ['view:dashboard']
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create role');
      setShowCreateModal(false);
      setNewRoleName('');
      setNewRoleDesc('');
      setNotice(`Custom role '${data.role.name}' created successfully.`);
      await fetchRolesData();
      if (data.role?.id) setSelectedRoleId(data.role.id);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteRole = async (role: RoleRecord) => {
    if (role.isSystem) return;
    if (!confirm(`Permanently delete custom role '${role.name}'?`)) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/roles/${role.id}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete role');
      setNotice(data.message || `Role '${role.name}' deleted.`);
      await fetchRolesData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#FFC107]" /> Centralized Role & Permission Management
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Database-enforced RBAC across all {roles.length} platform roles and {permissions.length} granular permissions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchRolesData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-600 glass-secondary border border-slate-200 rounded-xl hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 font-bold text-xs rounded-xl shadow-sm"
          >
            <Plus className="w-4 h-4" /> Create Role
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Role Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {roles.map((r) => {
          const isSelected = r.id === selectedRoleId;
          return (
            <button
              key={r.id}
              onClick={() => setSelectedRoleId(r.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border ${
                isSelected
                  ? 'bg-[#FFC107] text-slate-900 border-amber-400 shadow-sm'
                  : 'glass-primary text-slate-700 border-slate-200 hover:bg-white'
              }`}
            >
              {r.name === 'ADMIN' && <Lock className="w-3 h-3 text-[#FFC107]" />}
              <span>{r.name.replace(/_/g, ' ')}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${
                  isSelected ? 'bg-white/20 text-[#FFC107]' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {r.userCount}
              </span>
              {!r.isActive && (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400">
                  INACTIVE
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeRole && (
        <div className="space-y-5">
          {/* Selected Role Header & Metadata Editor */}
          <div className="glass-primary p-5 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Role Name {activeRole.isSystem && '(System Locked)'}
                  </label>
                  <input
                    type="text"
                    disabled={activeRole.isSystem}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!isLockedAdmin && (
                  <button
                    type="button"
                    onClick={() => setEditActive((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                      editActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {editActive ? 'Role Active' : 'Role Deactivated'}
                  </button>
                )}

                {!activeRole.isSystem && (
                  <button
                    type="button"
                    onClick={() => handleDeleteRole(activeRole)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveRole}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 font-bold text-xs rounded-xl shadow-sm disabled:opacity-50"
                >
                  <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>

            {isLockedAdmin && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
                <strong>Unified Platform Administrator:</strong> The ADMIN role retains full platform governance permissions and cannot be restricted or deactivated.
              </p>
            )}

            {/* Sub-Tabs */}
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              {[
                { id: 'permissions', label: `Permissions (${selectedKeys.length}/${permissions.length})`, icon: ShieldCheck },
                { id: 'users', label: `Assigned Users (${activeRole.userCount})`, icon: Users },
                { id: 'history', label: `Role Audit History (${roleHistory.length})`, icon: History }
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveSubTab(t.id as any)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                      activeSubTab === t.id
                        ? 'bg-[#FFC107]/20 text-slate-900 border border-[#FFC107]/40'
                        : 'text-slate-500 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sub-Tab 1: Permission Matrix */}
          {activeSubTab === 'permissions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groupedPermissions.map(([groupName, items]) => {
                const allOn = items.every((p) => selectedKeys.includes(p.key));
                return (
                  <div
                    key={groupName}
                    className="glass-primary rounded-2xl border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                        {groupName}
                      </h3>
                      {!isLockedAdmin && (
                        <button
                          type="button"
                          onClick={() => toggleGroup(items)}
                          className="text-[10px] font-bold text-amber-700 hover:underline"
                        >
                          {allOn ? 'Unselect All' : 'Select All'}
                        </button>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {items.map((perm) => {
                        const checked = isLockedAdmin || selectedKeys.includes(perm.key);
                        return (
                          <button
                            type="button"
                            key={perm.id}
                            disabled={isLockedAdmin}
                            onClick={() => togglePermission(perm.key)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors border ${
                              checked
                                ? 'bg-emerald-50/70 border-emerald-200 text-slate-900'
                                : 'bg-white/70 border-slate-100 text-slate-600 hover:bg-slate-50'
                            } ${isLockedAdmin ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'}`}
                          >
                            <div>
                              <span className="font-semibold block">{perm.label}</span>
                              <span className="text-[10px] font-mono text-slate-400">{perm.key}</span>
                            </div>
                            {checked ? (
                              <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-300 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Sub-Tab 2: Users Assigned to Role */}
          {activeSubTab === 'users' && (
            <div className="glass-primary rounded-2xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Email & Phone</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Last Login</th>
                      <th className="py-3 px-4">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingUsers ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400">
                          Loading assigned users...
                        </td>
                      </tr>
                    ) : assignedUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400">
                          No users currently assigned to role {activeRole.name}.
                        </td>
                      </tr>
                    ) : (
                      assignedUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-bold text-slate-900">{u.name}</td>
                          <td className="py-3 px-4 text-slate-600">
                            <span className="block">{u.email}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{u.phone}</span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {u.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-500 font-mono">
                            {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}
                          </td>
                          <td className="py-3 px-4 text-slate-500 font-mono">
                            {new Date(u.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub-Tab 3: Role Audit History */}
          {activeSubTab === 'history' && (
            <div className="glass-primary rounded-2xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-3 px-4">Timestamp</th>
                      <th className="py-3 px-4">Actor</th>
                      <th className="py-3 px-4">Administrative Action</th>
                      <th className="py-3 px-4">IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {roleHistory.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-slate-400">
                          No role or RBAC change actions logged yet.
                        </td>
                      </tr>
                    ) : (
                      roleHistory.map((h) => (
                        <tr key={h.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                            {new Date(h.createdAt).toLocaleString()}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-800">{h.actorEmail}</td>
                          <td className="py-3 px-4 text-slate-700">{h.action}</td>
                          <td className="py-3 px-4 font-mono text-slate-400">{h.ipAddress}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Custom Role Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="glass-primary rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">Create Custom Platform Role</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateRole} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Role Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. QUALITY_AUDITOR"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Description</label>
                <textarea
                  rows={3}
                  placeholder="Describe the responsibilities and access scope..."
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FFC107] resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 font-bold disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
