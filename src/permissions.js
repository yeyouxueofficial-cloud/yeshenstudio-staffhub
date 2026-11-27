/**
 * Nightgod Staff Hub v0.2
 * Permission engine
 */

/**
 * 從職員資料中安全讀取 Discord Role IDs。
 */
export function parseRoleIds(staff) {
  try {
    const roles = JSON.parse(staff?.role_ids_json || "[]");

    if (!Array.isArray(roles)) return [];

    return [...new Set(
      roles
        .filter(id => typeof id === "string")
        .filter(id => /^\d{17,20}$/.test(id))
    )];
  } catch {
    return [];
  }
}

/**
 * 根據 Discord 身分組，從 D1 讀取所有已授予的權限。
 * 多個身分組的權限採用聯集方式。
 */
export async function loadPermissions(db, roleIds) {
  const ids = [...new Set(
    (Array.isArray(roleIds) ? roleIds : [])
      .filter(id => typeof id === "string")
      .filter(id => /^\d{17,20}$/.test(id))
  )];

  if (ids.length === 0) return new Set();

  const placeholders = ids.map(() => "?").join(",");

  const result = await db.prepare(`
    SELECT permission
    FROM role_permissions
    WHERE granted = 1
      AND role_id IN (${placeholders})
  `).bind(...ids).all();

  return new Set(
    (result.results || [])
      .map(row => row.permission)
      .filter(value => typeof value === "string")
  );
}

/**
 * 檢查使用者是否擁有指定權限。
 * 預設拒絕。
 */
export function hasPermission(permissions, permission) {
  if (!(permissions instanceof Set)) return false;
  if (typeof permission !== "string" || !permission) return false;

  return permissions.has(permission);
}

/**
 * 檢查是否擁有全部指定權限。
 */
export function hasAllPermissions(permissions, required) {
  if (!Array.isArray(required) || required.length === 0) return false;

  return required.every(permission =>
    hasPermission(permissions, permission)
  );
}

/**
 * 檢查是否至少擁有一項指定權限。
 */
export function hasAnyPermission(permissions, required) {
  if (!Array.isArray(required) || required.length === 0) return false;

  return required.some(permission =>
    hasPermission(permissions, permission)
  );
}
