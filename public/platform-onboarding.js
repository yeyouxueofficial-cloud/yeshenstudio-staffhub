const statusNode = document.querySelector("#load-status");
const listNode = document.querySelector("#workspace-list");
const refreshButton = document.querySelector("#refresh-workspace");
const logoutButton = document.querySelector("#logout-workspace");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderOrganizations(organizations) {
  listNode.replaceChildren();
  if (!Array.isArray(organizations) || organizations.length === 0) {
    listNode.append(element(
      "div",
      "empty-state",
      "目前帳戶尚未加入任何有效組織。請確認邀請是否已接受，或聯絡組織管理員。"
    ));
    return;
  }

  for (const organization of organizations) {
    const card = element("article", "workspace-card");
    card.append(element("h2", "", organization.displayName || "未命名組織"));
    card.append(element("p", "org-meta", "組織會員"));

    const communities = Array.isArray(organization.communities) ? organization.communities : [];
    card.append(element("h3", "community-heading", "已加入的 Discord 社群"));
    if (communities.length === 0) {
      card.append(element("p", "empty-state", "此組織尚未分配任何社群。"));
    } else {
      const list = element("ul", "community-list");
      for (const community of communities) {
        const item = element("li", "community-item");
        item.append(element("span", "community-dot"));
        item.append(element("span", "", community.displayName || "未命名社群"));
        list.append(item);
      }
      card.append(list);
    }
    listNode.append(card);
  }
}

async function loadWorkspace() {
  refreshButton.disabled = true;
  statusNode.textContent = "正在載入工作空間…";
  try {
    const response = await fetch("/api/platform/workspace", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" }
    });
    if (response.status === 401) {
      statusNode.textContent = "平台登入已失效。";
      const loginLink = element("a", "login-link", "重新登入");
      loginLink.href = "/auth/platform/login";
      statusNode.append(document.createTextNode(" "), loginLink);
      listNode.replaceChildren();
      return;
    }
    if (!response.ok) throw new Error("workspace_unavailable");
    const data = await response.json();
    renderOrganizations(data.organizations);
    statusNode.textContent = "工作空間已更新";
  } catch {
    statusNode.textContent = "暫時無法載入工作空間，請稍後重試。";
  } finally {
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener("click", loadWorkspace);
logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    const response = await fetch("/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store"
    });
    if (response.ok) {
      statusNode.textContent = "已安全登出。";
      const loginLink = element("a", "login-link", "重新登入");
      loginLink.href = "/auth/platform/login";
      statusNode.append(document.createTextNode(" "), loginLink);
      listNode.replaceChildren();
      logoutButton.textContent = "已登出";
      logoutButton.disabled = true;
    } else {
      statusNode.textContent = "暫時無法登出，請稍後重試。";
      logoutButton.disabled = false;
    }
  } catch {
    statusNode.textContent = "暫時無法登出，請稍後重試。";
    logoutButton.disabled = false;
  }
});
loadWorkspace();
