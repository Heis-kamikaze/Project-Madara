import { atelierConfirm } from '../../lib/atelierConfirm'
import AtelierSelect from '../../components/ui/AtelierSelect'
import { useState } from 'react'
import { useRoleMatrix } from '../../api/admin'
import { useSetUserRole, useUsers } from '../../api/profile'
import { useAuth } from '../../auth/useAuth'
import ErrorMessage from '../../components/ui/ErrorMessage'
import LoadMore from '../../components/ui/LoadMore'
import Loading, { TableSkeletonRows } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatDate, humanize } from '../../lib/format'
import { ROLES, type Role } from '../../types/api'

export default function AdminUsersPage() {
  usePageTitle('People · Admin')
  const { me, can, refresh } = useAuth()
  const [filter, setFilter] = useState<Role | ''>('')
  const users = useUsers(filter || undefined)
  const setRole = useSetUserRole()
  const matrix = useRoleMatrix(can('users:read'))
  const canManage = can('users:manage-roles')
  const isOwner = me?.role === 'owner'

  // Only an owner can grant or revoke owner/admin; the server enforces it too.
  const assignable = (role: Role) => isOwner || (role !== 'owner' && role !== 'admin')

  return (
    <div>
      <h1 data-anim="content">People & roles</h1>
      <label>
        <span>Role</span>
        <AtelierSelect value={filter} onValueChange={(value) => setFilter(value as Role | '')}>
          <option value="">Everyone</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {humanize(r)}
            </option>
          ))}
        </AtelierSelect>
      </label>

      {users.isLoading ? <span role="status" className="sr-only">Loading records</span> : null}
      <ErrorMessage error={users.error ?? setRole.error} />
      {setRole.isSuccess ? <p role="status">Role updated. The person must sign out and back in (or reload) for it to take effect.</p> : null}

      <div className="atelier-table-scroll" role="region" aria-label="People and roles table" tabIndex={0}>
      <table className="admin-responsive-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Name</th>
            <th role="columnheader" scope="col">Email</th>
            <th role="columnheader" scope="col">Joined</th>
            <th role="columnheader" scope="col">Id</th>
            <th role="columnheader" scope="col">Role</th>
          </tr>
        </thead>
        <tbody role="rowgroup" data-anim="content-list">
          {users.isLoading ? <TableSkeletonRows columns={5} labels={['Name', 'Email', 'Joined', 'Id', 'Role']} /> : null}
          {users.items.map((u) => {
            const locked = !canManage || u.id === me?.uid || !assignable(u.role)
            return (
              <tr role="row" key={u.id}>
                <td role="cell" data-label="Name"><div className="admin-cell-value">{u.displayName ?? '—'}</div></td>
                <td role="cell" data-label="Email"><div className="admin-cell-value">{u.email ?? '—'}</div></td>
                <td role="cell" data-label="Joined"><div className="admin-cell-value">{formatDate(u.createdAt)}</div></td>
                <td role="cell" data-label="Id"><div className="admin-cell-value">
                  <code>{u.id}</code>
                </div></td>
                <td role="cell" data-label="Role"><div className="admin-cell-value">
                  <AtelierSelect
                    aria-label={`Role for ${u.displayName ?? u.email ?? u.id}`}
                    value={u.role}
                    disabled={locked || setRole.isPending}
                    onValueChange={async (value) => {
                      const role = value as Role
                      if (await atelierConfirm(`Change this person's role to ${role}?`)) {
                        setRole.mutate({ uid: u.id, role }, { onSuccess: () => void refresh() })
                      }
                    }}
                  >
                    {ROLES.filter((r) => r === u.role || assignable(r)).map((r) => (
                      <option key={r} value={r}>
                        {humanize(r)}
                      </option>
                    ))}
                  </AtelierSelect>
                </div></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!users.isLoading && !users.error && users.items.length===0 && <p className="admin-empty">No records found.</p>}
      </div>
      <LoadMore hasNextPage={!!users.hasNextPage} isFetchingNextPage={users.isFetchingNextPage} onClick={() => void users.fetchNextPage()} />

      <details>
        <summary>What can each role do?</summary>
        {matrix.isLoading ? <Loading variant="rows" count={3} label="Loading role permissions" /> : null}
        <ErrorMessage error={matrix.error} />
        <ul data-anim="content-list">
          {matrix.data?.map((row) => (
            <li key={row.role}>
              <strong>{humanize(row.role)}:</strong> {row.permissions.length > 0 ? row.permissions.join(', ') : 'no staff tools'}
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
