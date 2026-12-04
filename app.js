
"use strict";

let people = [];
let transactions = [];
let currentPersonId = null;

const $ = (id) => document.getElementById(id);

function money(value) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function localDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showMessage(message) {
  alert(message);
}

function showPage(pageName) {
  document.querySelectorAll("[data-page]").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === pageName);
  });

  document.querySelectorAll(".page").forEach((page) => {
    page.classList.toggle("active", page.id === `${pageName}Page`);
  });
}

function getPersonName(id) {
  return people.find((p) => p.id === Number(id))?.name || "অজানা ব্যক্তি";
}

function getPersonTransactions(personId) {
  return transactions.filter((t) => Number(t.personId) === Number(personId));
}

function calculateBalance(records = transactions) {
  return records.reduce((total, t) => {
    const amount = Number(t.amount) || 0;
    return total + (t.type === "deposit" ? amount : -amount);
  }, 0);
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function addQuickForms() {
  const dashboard = $("dashboardPage");
  if (!dashboard || $("quickForms")) return;

  const wrapper = createElement("section", "quick-forms");
  wrapper.id = "quickForms";

  wrapper.innerHTML = `
    <h2>নতুন হিসাব যোগ করুন</h2>
    <form id="personForm">
      <h3>নতুন ব্যক্তির নাম</h3>
      <input id="personNameInput" type="text" placeholder="ব্যক্তির নাম" required maxlength="80">
      <button type="submit">ব্যক্তি যোগ করুন</button>
    </form>

    <form id="transactionForm">
      <h3>নতুন লেনদেন</h3>
      <label>ব্যক্তি</label>
      <select id="transactionPerson" required></select>

      <label>লেনদেনের ধরন</label>
      <select id="transactionType" required>
        <option value="deposit">জমা</option>
        <option value="withdraw">খরচ / উত্তোলন</option>
      </select>

      <label>টাকার পরিমাণ</label>
      <input id="transactionAmount" type="number" min="0.01" step="0.01" placeholder="টাকার পরিমাণ" required>

      <label>তারিখ</label>
      <input id="transactionDate" type="date" required>

      <label>বিবরণ</label>
      <input id="transactionNote" type="text" maxlength="200" placeholder="ঐচ্ছিক বিবরণ">

      <button type="submit">লেনদেন সংরক্ষণ</button>
    </form>
  `;

  dashboard.appendChild(wrapper);

  $("transactionDate").value = localDate();

  $("personForm").addEventListener("submit", addPerson);
  $("transactionForm").addEventListener("submit", addTransaction);
}

function refreshPersonOptions() {
  const select = $("transactionPerson");
  if (!select) return;

  select.replaceChildren();

  if (!people.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "আগে একজন ব্যক্তি যোগ করুন";
    select.appendChild(option);
    return;
  }

  people.forEach((person) => {
    const option = document.createElement("option");
    option.value = person.id;
    option.textContent = person.name;
    select.appendChild(option);
  });
}

async function addPerson(event) {
  event.preventDefault();

  const input = $("personNameInput");
  const name = input.value.trim();

  if (!name) {
    showMessage("ব্যক্তির নাম লিখুন।");
    return;
  }

  if (people.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    showMessage("এই নামটি আগে থেকেই আছে।");
    return;
  }

  try {
    await addRecord("people", {
      name,
      createdAt: new Date().toISOString()
    });

    input.value = "";
    await loadData();
    showMessage("ব্যক্তি সফলভাবে যোগ হয়েছে।");
  } catch (error) {
    console.error(error);
    showMessage("ব্যক্তি যোগ করা যায়নি। আবার চেষ্টা করুন।");
  }
}

async function addTransaction(event) {
  event.preventDefault();

  const personId = Number($("transactionPerson").value);
  const type = $("transactionType").value;
  const amount = Number($("transactionAmount").value);
  const date = $("transactionDate").value;
  const note = $("transactionNote").value.trim();

  if (!people.some((p) => p.id === personId)) {
    showMessage("একজন ব্যক্তি নির্বাচন করুন।");
    return;
  }

  if (!["deposit", "withdraw"].includes(type)) {
    showMessage("লেনদেনের ধরন সঠিক নয়।");
    return;
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    showMessage("সঠিক টাকার পরিমাণ লিখুন।");
    return;
  }

  if (!date || Number.isNaN(Date.parse(`${date}T00:00:00`))) {
    showMessage("সঠিক তারিখ নির্বাচন করুন।");
    return;
  }

  try {
    await addRecord("transactions", {
      personId,
      type,
      amount,
      date,
      note,
      createdAt: new Date().toISOString()
    });

    $("transactionAmount").value = "";
    $("transactionNote").value = "";
    $("transactionDate").value = localDate();

    await loadData();
    showMessage("লেনদেন সংরক্ষণ হয়েছে।");
  } catch (error) {
    console.error(error);
    showMessage("লেনদেন সংরক্ষণ করা যায়নি।");
  }
}

async function loadData() {
  try {
    const [loadedPeople, loadedTransactions] = await Promise.all([
      getAllRecords("people"),
      getAllRecords("transactions")
    ]);

    people = loadedPeople || [];
    transactions = loadedTransactions || [];

    renderDashboard();
    renderPeople();
    renderTransactions();
    renderPersonDetails();
    refreshPersonOptions();
  } catch (error) {
    console.error(error);
    showMessage("ডেটা লোড করা যায়নি। পেজটি রিফ্রেশ করে দেখুন।");
  }
}

function renderDashboard() {
  const totalDeposit = transactions
    .filter((t) => t.type === "deposit")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalWithdraw = transactions
    .filter((t) => t.type === "withdraw")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  if ($("totalBalance")) $("totalBalance").textContent = money(totalDeposit - totalWithdraw);
  if ($("totalDeposit")) $("totalDeposit").textContent = money(totalDeposit);
  if ($("totalWithdraw")) $("totalWithdraw").textContent = money(totalWithdraw);
  if ($("totalPeople")) $("totalPeople").textContent = people.length;
  if ($("totalTransactions")) $("totalTransactions").textContent = transactions.length;

  const recent = $("recentTransactions");
  if (recent) {
    recent.replaceChildren();
    const latest = [...transactions]
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id)
      .slice(0, 8);

    if (!latest.length) {
      recent.textContent = "এখনো কোনো লেনদেন নেই।";
    } else {
      latest.forEach((t) => recent.appendChild(transactionCard(t)));
    }
  }

  const recentPeople = $("recentPeople");
  if (recentPeople) {
    recentPeople.replaceChildren();
    people.slice(-5).reverse().forEach((person) => {
      const item = createElement("button", "person-item", person.name);
      item.type = "button";
      item.addEventListener("click", () => openPerson(person.id));
      recentPeople.appendChild(item);
    });
  }
}

function renderPeople() {
  const list = $("peopleList");
  if (!list) return;

  list.replaceChildren();

  const search = ($("peopleSearch")?.value || "").trim().toLowerCase();
  const filtered = people.filter((p) => p.name.toLowerCase().includes(search));

  if (!filtered.length) {
    list.textContent = "কোনো ব্যক্তি পাওয়া যায়নি।";
    return;
  }

  filtered.forEach((person) => {
    const records = getPersonTransactions(person.id);
    const balance = calculateBalance(records);

    const card = createElement("div", "person-card");
    const name = createElement("h3", "", person.name);
    const amount = createElement("p", "", `ব্যালেন্স: ${money(balance)}`);
    const openButton = createElement("button", "", "হিসাব দেখুন");

    openButton.type = "button";
    openButton.addEventListener("click", () => openPerson(person.id));

    card.append(name, amount, openButton);
    list.appendChild(card);
  });
}

function transactionCard(transaction) {
  const card = createElement("div", "transaction-card");
  const isDeposit = transaction.type === "deposit";

  const heading = createElement(
    "strong",
    "",
    `${getPersonName(transaction.personId)} — ${isDeposit ? "জমা" : "খরচ"}`
  );

  const amount = createElement(
    "p",
    isDeposit ? "deposit" : "withdraw",
    `${isDeposit ? "+" : "−"} ${money(transaction.amount)}`
  );

  const date = createElement("small", "", transaction.date || "");
  const note = createElement("p", "", transaction.note || "");

  const actions = createElement("div", "transaction-actions");
  const editButton = createElement("button", "", "এডিট");
  const deleteButton = createElement("button", "", "ডিলিট");

  editButton.type = "button";
  deleteButton.type = "button";

  editButton.addEventListener("click", () => editTransaction(transaction.id));
  deleteButton.addEventListener("click", () => deleteTransaction(transaction.id));

  actions.append(editButton, deleteButton);
  card.append(heading, amount, date);

  if (transaction.note) card.appendChild(note);

  card.appendChild(actions);
  return card;
}

function renderTransactions() {
  const list = $("transactionList");
  if (!list) return;

  list.replaceChildren();

  const search = ($("transactionSearch")?.value || "").trim().toLowerCase();
  const filter = $("transactionFilter")?.value || "all";

  const filtered = [...transactions]
    .filter((t) => {
      const personName = getPersonName(t.personId).toLowerCase();
      const note = String(t.note || "").toLowerCase();
      const matchesSearch = personName.includes(search) || note.includes(search);
      const matchesType = filter === "all" || t.type === filter;
      return matchesSearch && matchesType;
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id);

  if (!filtered.length) {
    list.textContent = "কোনো লেনদেন পাওয়া যায়নি।";
    return;
  }

  filtered.forEach((t) => list.appendChild(transactionCard(t)));
}

function openPerson(id) {
  currentPersonId = Number(id);
  renderPersonDetails();
  showPage("personDetails");
}

function renderPersonDetails() {
  const container = $("personDetails");
  if (!container || currentPersonId === null) return;

  const person = people.find((p) => p.id === currentPersonId);
  if (!person) {
    container.textContent = "ব্যক্তিকে পাওয়া যায়নি।";
    return;
  }

  container.replaceChildren();

  const records = getPersonTransactions(person.id);
  const balance = calculateBalance(records);

  const title = createElement("h2", "", person.name);
  const balanceText = createElement("h3", "", `বর্তমান ব্যালেন্স: ${money(balance)}`);
  const addButton = createElement("button", "", "এই ব্যক্তির লেনদেন যোগ করুন");

  addButton.type = "button";
  addButton.addEventListener("click", () => {
    showPage("dashboard");
    const select = $("transactionPerson");
    if (select) select.value = String(person.id);
    $("transactionAmount")?.focus();
  });

  container.append(title, balanceText, addButton);

  const heading = createElement("h3", "", "লেনদেনের তালিকা");
  container.appendChild(heading);

  records
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id)
    .forEach((t) => container.appendChild(transactionCard(t)));

  const deletePersonButton = createElement("button", "danger-button", "ব্যক্তি ও তাঁর সব লেনদেন মুছুন");
  deletePersonButton.type = "button";
  deletePersonButton.addEventListener("click", () => deletePerson(person.id));

  container.appendChild(deletePersonButton);
}

async function editTransaction(id) {
  const transaction = transactions.find((t) => t.id === id);
  if (!transaction) return;

  const amountInput = prompt("নতুন টাকার পরিমাণ লিখুন:", transaction.amount);
  if (amountInput === null) return;

  const amount = Number(amountInput);
  if (!Number.isFinite(amount) || amount <= 0) {
    showMessage("সঠিক টাকার পরিমাণ লিখুন।");
    return;
  }

  const date = prompt("নতুন তারিখ লিখুন (YYYY-MM-DD):", transaction.date);
  if (date === null) return;

  if (!date || Number.isNaN(Date.parse(`${date}T00:00:00`))) {
    showMessage("সঠিক তারিখ লিখুন।");
    return;
  }

  const note = prompt("বিবরণ লিখুন:", transaction.note || "");
  if (note === null) return;

  try {
    await updateRecord("transactions", {
      ...transaction,
      amount,
      date,
      note
    });

    await loadData();
    showMessage("লেনদেন আপডেট হয়েছে।");
  } catch (error) {
    console.error(error);
    showMessage("লেনদেন আপডেট করা যায়নি।");
  }
}

async function deleteTransaction(id) {
  if (!confirm("এই লেনদেনটি মুছে ফেলতে চান?")) return;

  try {
    await deleteRecord("transactions", id);
    await loadData();
  } catch (error) {
    console.error(error);
    showMessage("লেনদেন মুছতে সমস্যা হয়েছে।");
  }
}

async function deletePerson(id) {
  if (!confirm("এই ব্যক্তির সব লেনদেনসহ মুছে ফেলতে চান?")) return;

  try {
    const records = getPersonTransactions(id);

    for (const record of records) {
      await deleteRecord("transactions", record.id);
    }

    await deleteRecord("people", id);

    currentPersonId = null;
    await loadData();
    showPage("people");
  } catch (error) {
    console.error(error);
    showMessage("ব্যক্তি মুছতে সমস্যা হয়েছে।");
  }
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

async function exportBackup() {
  const backup = {
    app: "Amar Hisab Khata",
    version: 1,
    exportedAt: new Date().toISOString(),
    people,
    transactions
  };

  downloadFile(
    `amar-hisab-backup-${localDate()}.json`,
    JSON.stringify(backup, null, 2),
    "application/json"
  );
}

async function importBackup(file) {
  if (!file) return;

  try {
    const text = await file.text();
    const backup = JSON.parse(text);

    if (!Array.isArray(backup.people) || !Array.isArray(backup.transactions)) {
      throw new Error("Invalid backup");
    }

    if (!confirm("ব্যাকআপ ইমপোর্ট করলে বর্তমান সব হিসাব মুছে যাবে। চালিয়ে যাবেন?")) {
      return;
    }

    await clearAllRecords();

    const idMap = new Map();

    for (const person of backup.people) {
      if (!person.name || typeof person.name !== "string") continue;

      const newId = await addRecord("people", {
        name: person.name,
        createdAt: person.createdAt || new Date().toISOString()
      });

      idMap.set(person.id, newId);
    }

    for (const transaction of backup.transactions) {
      const newPersonId = idMap.get(transaction.personId);
      const amount = Number(transaction.amount);

      if (!newPersonId || !Number.isFinite(amount) || amount <= 0) continue;
      if (!["deposit", "withdraw"].includes(transaction.type)) continue;

      await addRecord("transactions", {
        personId: newPersonId,
        type: transaction.type,
        amount,
        date: transaction.date || localDate(),
        note: transaction.note || "",
        createdAt: transaction.createdAt || new Date().toISOString()
      });
    }

    await loadData();
    showMessage("ব্যাকআপ ইমপোর্ট সম্পন্ন হয়েছে।");
  } catch (error) {
    console.error(error);
    showMessage("ব্যাকআপ ফাইলটি সঠিক নয় বা ইমপোর্ট করা যায়নি।");
  }
}

function exportCSV() {
  const rows = [
    ["তারিখ", "ব্যক্তি", "ধরন", "টাকার পরিমাণ", "বিবরণ"]
  ];

  transactions.forEach((t) => {
    rows.push([
      t.date || "",
      getPersonName(t.personId),
      t.type === "deposit" ? "জমা" : "খরচ",
      t.amount,
      t.note || ""
    ]);
  });

  const csv = "\uFEFF" + rows.map((row) =>
    row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
  ).join("\n");

  downloadFile(`amar-hisab-${localDate()}.csv`, csv, "text/csv;charset=utf-8");
}

async function clearData() {
  if (!confirm("সব ব্যক্তি ও সব লেনদেন স্থায়ীভাবে মুছে ফেলতে চান?")) return;
  if (!confirm("নিশ্চিত? মুছে ফেলা তথ্য ব্যাকআপ ছাড়া ফেরত পাওয়া যাবে না।")) return;

  try {
    await clearAllRecords();
    currentPersonId = null;
    await loadData();
    showPage("dashboard");
    showMessage("সব তথ্য মুছে ফেলা হয়েছে।");
  } catch (error) {
    console.error(error);
    showMessage("তথ্য মুছতে সমস্যা হয়েছে।");
  }
}

function setupEvents() {
  document.querySelectorAll("[data-page]").forEach((button) => {
    button.addEventListener("click", () => showPage(button.dataset.page));
  });

  $("addPersonBtn")?.addEventListener("click", () => {
    showPage("dashboard");
    $("personNameInput")?.focus();
  });

  $("peopleAddBtn")?.addEventListener("click", () => {
    showPage("dashboard");
    $("personNameInput")?.focus();
  });

  $("addTransactionBtn")?.addEventListener("click", () => {
    showPage("dashboard");
    $("transactionAmount")?.focus();
  });

  $("peopleSearch")?.addEventListener("input", renderPeople);
  $("transactionSearch")?.addEventListener("input", renderTransactions);
  $("transactionFilter")?.addEventListener("change", renderTransactions);

  $("backToPeople")?.addEventListener("click", () => {
    currentPersonId = null;
    showPage("people");
  });

  $("exportBackupBtn")?.addEventListener("click", exportBackup);

  $("importBackupBtn")?.addEventListener("click", () => {
    $("backupFile")?.click();
  });

  $("backupFile")?.addEventListener("change", (event) => {
    importBackup(event.target.files?.[0]);
    event.target.value = "";
  });

  $("exportCSVBtn")?.addEventListener("click", exportCSV);
  $("clearDataBtn")?.addEventListener("click", clearData);
}

async function startApp() {
  addQuickForms();
  setupEvents();
  await openDB();
  await loadData();
}

document.addEventListener("DOMContentLoaded", startApp);
