const statusNode = document.querySelector("#status");
const tenantSelect = document.querySelector("#tenant-select");
const selectButton = document.querySelector("#select-tenant");
const tenantHint = document.querySelector("#tenant-hint");
const workspace = document.querySelector("#workspace");
const workspaceName = document.querySelector("#workspace-name");
const staffList = document.querySelector("#staff-list");
const staffCount = document.querySelector("#staff-count");
const staffEmpty = document.querySelector("#staff-empty");

let tenants = [];

function setStatus(message, kind = "") {
  statusNode.textContent = message;
  statusNode.dataset.kind = kind;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...options,
    headers: {
      accept: "application/json",
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function makeStaffCard(person) {
  const card = document.createElement("article");
  card.className = "staff-card";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  if (person.avatar) {
    const image = document.createElement("img");
    image.src = person.avatar;
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.onerror = () => { avatar.textContent = (person.username || "?").slice(0, 1).toUpperCase(); };
    avatar.append(image);
  } else {
    avatar.textContent = (person.username || "?").slice(0, 1).toUpperCase();
  }

  const info = document.createElement("div");
  info.className = "staff-info";
  const name = document.createElement("div");
  name.className = "staff-name";
  name.textContent = person.nickname || person.globalName || person.username || person.discordId;
  const role = document.createElement("div");
  role.className = "staff-role";
  role.textContent = person.roleTitle || "工作人員";
  info.append(name, role);
  card.append(avatar, info);
  return card;
}

function renderStaff(staff) {
  staffList.replaceChildren();
  staffCount.textContent = `${staff.length} 人`;
  staffEmpty.hidden = staff.length !== 0;
  for (const person of staff) staffList.append(makeStaffCard(person));
}

async function loadStaff() {
  workspace.hidden = true;
  staffList.replaceChildren();
  const selectedTenant = tenants.find(item => item.communityId === tenantSelect.value);
  workspaceName.textContent = selectedTenant
    ? `${selectedTenant.organizationName} · ${selectedTenant.communityName}`
    : "";
  setStatus("正在核實社群權限…");
  try {
    const data = await api("/api/platform/community/staff");
    workspaceName.textContent = tenants.find(item => item.communityId === data.tenant.communityId)?.communityName || data.tenant.communityId;
    renderStaff(data.staff || []);
    workspace.hidden = false;
    setStatus("工作空間已載入。", "success");
  } catch (error) {
    if (error.status === 403) {
      workspace.hidden = false;
      staffList.replaceChildren();
      staffCount.textContent = "—";
      staffEmpty.hidden = false;
      staffEmpty.textContent = "帳戶已通過會員核實，但目前沒有查看工作人員名冊的權限。";
      setStatus("目前社群沒有授予 staff.view 權限。", "error");
    } else {
      setStatus(error.message || "無法載入工作人員名冊。", "error");
    }
  }
}

async function selectTenant() {
  const communityId = tenantSelect.value;
  if (!communityId) return;
  selectButton.disabled = true;
  try {
    await api("/api/platform/tenant/select", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ communityId })
    });
    await loadStaff();
  } catch (error) {
    setStatus(error.message || "無法切換社群。", "error");
  } finally {
    selectButton.disabled = false;
  }
}

async function initialize() {
  try {
    const data = await api("/api/platform/tenants");
    tenants = data.tenants || [];
    tenantSelect.replaceChildren();

    if (!tenants.length) {
      tenantSelect.add(new Option("尚未加入任何可用社群", ""));
      tenantHint.textContent = "請聯絡組織管理員，確認你的組織及社群會員資格。";
      tenantSelect.disabled = true;
      selectButton.disabled = true;
      setStatus("登入成功，但帳戶目前沒有可用的社群會員資格。", "error");
      return;
    }

    for (const tenant of tenants) {
      const option = new Option(
        `${tenant.organizationName} · ${tenant.communityName}`,
        tenant.communityId
      );
      tenantSelect.add(option);
    }

    tenantSelect.disabled = false;
    selectButton.disabled = false;

    try {
      const context = await api("/api/platform/tenant/context");
      tenantSelect.value = context.tenant.communityId;
      await loadStaff();
    } catch {
      setStatus("已載入可用社群，請選擇工作空間。");
    }
  } catch (error) {
    if (error.status === 401) {
      setStatus("尚未登入，請先透過指定社群的 Discord OAuth 連結登入。", "error");
      tenantHint.textContent = "登入入口格式：/auth/login?community=社群識別碼";
    } else if (error.status === 404) {
      setStatus("多社群工作台尚未在此環境啟用。", "error");
    } else {
      setStatus(error.message || "無法載入工作空間。", "error");
    }
  }
}

selectButton.addEventListener("click", selectTenant);
tenantSelect.addEventListener("change", () => {
  workspace.hidden = true;
  staffList.replaceChildren();
});
initialize();
