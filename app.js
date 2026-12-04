
"use strict";

/* =====================================
   আমার হিসাবখাতা - Main Application
===================================== */

let people = [];
let transactions = [];
let currentPersonId = null;

const $ = id => document.getElementById(id);

function money(value) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function localDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function message(text) {
  alert(text);
}

function element(tag, className = "", text = "") {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function showPage(name) {
  document.querySelectorAll(".page").forEach(page => {
    const active = page.id === `${name}Page`;
    page.classList.toggle("active", active);
    page.classList.toggle("hidden", !active);
  });

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === name);
  });
}

function getPerson(id) {
  return people.find(p => Number(p.id) === Number(id));
}

function getPersonName(id) {
  return getPerson(id)?.name || "অজানা ব্যক্তি";
}

function getPersonTransactions(id) {
  return transactions.filter(t => Number(t.personId) === Number(id));
}

function balanceOf(records) {
  return records.reduce((sum, t) => {
    const amount = Number(t.amount) || 0;
    return sum + (t.type === "deposit" ? amount : -amount);
  }, 0);
}

/* =====================================
   ব্যক্তি নির্বাচন
===================================== */

function refreshPersonOptions() {
  const select = $("transactionPerson");
  if (!select) return;

  const previous = select.value;
  select.replaceChildren();

  const placeholder = element(
    "option",
    "",
    people.length ? "ব্যক্তি নির্বাচন করুন" : "আগে একজন ব্যক্তি যোগ করুন"
  );

  placeholder.value = "";
  select.appendChild(placeholder);

  people.forEach(person => {
    const option = element("option", "", person.name);
    option.value = person.id;
    select.appendChild(option);
  });

  if (people.some(p => String(p.id) === previous)) {
    select.value = previous;
  }
}

/* =====================================
   ব্যক্তি যোগ
===================================== */

async function addPerson(event) {
  event.preventDefault();

  const input = $("personNameInput");
  const name = input.value.trim();

  if (!name) {
    message("ব্যক্তির নাম লিখুন।");
    return;
  }

  if (people.some(p => p.name.toLowerCase() === name.toLowerCase())) {
    message("এই নামটি আগে থেকেই আছে।");
    return;
  }

  try {
    await addRecord("people", {
      name,
      createdAt: new Date().toISOString()
    });

    input.value = "";
    await loadData();
    message("ব্যক্তি সফলভাবে যোগ হয়েছে।");
  } catch (error) {
    console.error(error);
    message("ব্যক্তি যোগ করা যায়নি।");
  }
}

/* =====================================
   ব্যক্তি Edit
===================================== */

async function editPerson(id) {
  const person = getPerson(id);
  if (!person) return;

  const newName = prompt("নতুন ব্যক্তির নাম লিখুন:", person.name);

  if (newName === null) return;

  const name = newName.trim();

  if (!name) {
    message("নাম খালি রাখা যাবে না।");
    return;
  }

  if (people.some(p =>
    Number(p.id) !== Number(id) &&
    p.name.toLowerCase() === name.toLowerCase()
  )) {
    message("এই নামটি অন্য একজনের আছে।");
    return;
  }

  try {
    await updateRecord("people", {
      ...person,
      name,
      updatedAt: new Date().toISOString()
    });

    await loadData();
    message("ব্যক্তির নাম পরিবর্তন হয়েছে।");
  } catch (error) {
    console.error(error);
    message("নাম পরিবর্তন করা যায়নি।");
  }
}

/* =====================================
   ব্যক্তি Delete
   তাঁর সব লেনদেনসহ মুছে যাবে
===================================== */

async function deletePerson(id) {
  const person = getPerson(id);
  if (!person) return;

  const records = getPersonTransactions(id);

  const confirmText =
    `আপনি কি "${person.name}"-কে মুছে ফেলতে চান?\n\n` +
    `তাঁর ${records.length}টি লেনদেনও মুছে যাবে।`;

  if (!confirm(confirmText)) return;

  // দ্বিতীয়বার নিশ্চিতকরণ
  if (!confirm("সতর্কতা: এই কাজের মাধ্যমে ব্যক্তির সব হিসাব মুছে যাবে। চালিয়ে যাবেন?")) {
    return;
  }

  try {
    for (const record of records) {
      await deleteRecord("transactions", record.id);
    }

    await deleteRecord("people", id);

    if (Number(currentPersonId) === Number(id)) {
      currentPersonId = null;
    }

    await loadData();
    showPage("people");

    message("ব্যক্তি ও তাঁর সব লেনদেন মুছে ফেলা হয়েছে।");
  } catch (error) {
    console.error(error);
    message("ব্যক্তি মুছতে সমস্যা হয়েছে।");
  }
}

/* =====================================
   লেনদেন যোগ
===================================== */

async function addTransaction(event) {
  event.preventDefault();

  const personId = Number($("transactionPerson").value);
  const type = $("transactionType").value;
  const amount = Number($("transactionAmount").value);
  const date = $("transactionDate").value;
  const note = $("transactionNote").value.trim();

  if (!getPerson(personId)) {
    message("একজন ব্যক্তি নির্বাচন করুন।");
    return;
  }

  if (!["deposit", "withdraw"].includes(type)) {
    message("লেনদেনের ধরন নির্বাচন করুন।");
    return;
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    message("সঠিক টাকার পরিমাণ লিখুন।");
    return;
  }

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    message("সঠিক তারিখ নির্বাচন করুন।");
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
    message("লেনদেন সংরক্ষণ হয়েছে।");
  } catch (error) {
    console.error(error);
    message("লেনদেন সংরক্ষণ করা যায়নি।");
  }
}

/* =====================================
   সব ডেটা লোড
===================================== */

async function loadData() {
  try {
    const result = await Promise.all([
      getAllRecords("people"),
      getAllRecords("transactions")
    ]);

    people = result[0] || [];
    transactions = result[1] || [];

    renderDashboard();
    renderPeople();
    renderTransactions();
    renderPersonDetails();
    refreshPersonOptions();

  } catch (error) {
    console.error("Load error:", error);
    message("ডেটা লোড করা যায়নি।");
  }
}

/* =====================================
   Dashboard
===================================== */

function renderDashboard() {
  const deposits = transactions
    .filter(t => t.type === "deposit")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const withdrawals = transactions
    .filter(t => t.type === "withdraw")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  $("totalBalance").textContent = money(deposits - withdrawals);
  $("totalDeposit").textContent = money(deposits);
  $("totalWithdraw").textContent = money(withdrawals);
  $("totalPeople").textContent = people.length;
  $("totalTransactions").textContent = transactions.length;

  const recent = $("recentTransactions");
  recent.replaceChildren();

  const latest = [...transactions]
    .sort((a, b) =>
      String(b.date).localeCompare(String(a.date)) ||
      Number(b.id) - Number(a.id)
    )
    .slice(0, 8);

  if (!latest.length) {
    recent.textContent = "এখনো কোনো লেনদেন নেই।";
  } else {
    latest.forEach(t => recent.appendChild(transactionCard(t)));
  }

  const recentPeople = $("recentPeople");
  recentPeople.replaceChildren();

  people.slice(-5).reverse().forEach(person => {
    const button = element("button", "person-item", person.name);
    button.type = "button";
    button.addEventListener("click", () => openPerson(person.id));
    recentPeople.appendChild(button);
  });

  if (!people.length) {
    recentPeople.textContent = "এখনো কোনো ব্যক্তি যোগ করা হয়নি।";
  }
}

/* =====================================
   ব্যক্তিদের তালিকা
===================================== */

function renderPeople() {
  const list = $("peopleList");
  if (!list) return;

  list.replaceChildren();

  const search = ($("peopleSearch")?.value || "")
    .trim()
    .toLowerCase();

  const filtered = people.filter(p =>
    p.name.toLowerCase().includes(search)
  );

  if (!filtered.length) {
    list.textContent = "কোনো ব্যক্তি পাওয়া যায়নি।";
    return;
  }

  filtered.forEach(person => {
    const card = element("div", "person-card");

    const name = element("h3", "", person.name);

    const balance = element(
      "p",
      "",
      `বর্তমান ব্যালেন্স: ${money(balanceOf(getPersonTransactions(person.id)))}`
    );

    const actions = element("div", "person-actions");

    const view = element("button", "", "হিসাব দেখুন");
    view.type = "button";
    view.addEventListener("click", () => openPerson(person.id));

    const edit = element("button", "", "নাম এডিট");
    edit.type = "button";
    edit.addEventListener("click", () => editPerson(person.id));

    const remove = element("button", "danger-button", "ডিলিট");
    remove.type = "button";
    remove.addEventListener("click", () => deletePerson(person.id));

    actions.append(view, edit, remove);
    card.append(name, balance, actions);
    list.appendChild(card);
  });
}

/* =====================================
   লেনদেনের কার্ড
===================================== */

function transactionCard(t) {
  const card = element("div", "transaction-card");

  const deposit = t.type === "deposit";

  const title = element(
    "strong",
    "",
    `${getPersonName(t.personId)} — ${deposit ? "জমা" : "উত্তোলন"}`
  );

  const amount = element(
    "p",
    deposit ? "deposit" : "withdraw",
    `${deposit ? "+" : "−"} ${money(t.amount)}`
  );

  const date = element("small", "", t.date || "");

  card.append(title, amount, date);

  if (t.note) {
    card.appendChild(element("p", "", t.note));
  }

  const actions = element("div", "transaction-actions");

  const edit = element("button", "", "এডিট");
  edit.type = "button";
  edit.addEventListener("click", () => editTransaction(t.id));

  const remove = element("button", "danger-button", "ডিলিট");
  remove.type = "button";
  remove.addEventListener("click", () => deleteTransaction(t.id));

  actions.append(edit, remove);
  card.appendChild(actions);

  return card;
}

/* =====================================
   সকল লেনদেন
===================================== */

function renderTransactions() {
  const list = $("transactionList");
  if (!list) return;

  list.replaceChildren();

  const search = ($("transactionSearch")?.value || "")
    .trim()
    .toLowerCase();

  const filter = $("transactionFilter")?.value || "all";

  const filtered = [...transactions]
    .filter(t => {
      const name = getPersonName(t.personId).toLowerCase();
      const note = String(t.note || "").toLowerCase();

      return (name.includes(search) || note.includes(search)) &&
        (filter === "all" || t.type === filter);
    })
    .sort((a, b) =>
      String(b.date).localeCompare(String(a.date)) ||
      Number(b.id) - Number(a.id)
    );

  if (!filtered.length) {
    list.textContent = "কোনো লেনদেন পাওয়া যায়নি।";
    return;
  }

  filtered.forEach(t => {
    list.appendChild(transactionCard(t));
  });
}

/* =====================================
   ব্যক্তির বিস্তারিত হিসাব
===================================== */

function openPerson(id) {
  currentPersonId = Number(id);
  renderPersonDetails();
  showPage("personDetails");
}

function renderPersonDetails() {
  const container = $("personDetails");
  if (!container || currentPersonId === null) return;

  const person = getPerson(currentPersonId);

  if (!person) {
    container.textContent = "ব্যক্তিকে পাওয়া যায়নি।";
    return;
  }

  container.replaceChildren();

  const records = getPersonTransactions(person.id);

  container.append(
    element("h2", "", person.name),
    element("h3", "", `বর্তমান ব্যালেন্স: ${money(balanceOf(records))}`)
  );

  const actions = element("div", "person-actions");

  const addButton = element("button", "", "লেনদেন যোগ করুন");
  addButton.type = "button";
  addButton.addEventListener("click", () => {
    showPage("dashboard");
    $("transactionPerson").value = String(person.id);
    $("transactionAmount").focus();
  });

  const editButton = element("button", "", "নাম এডিট");
  editButton.type = "button";
  editButton.addEventListener("click", async () => {
    await editPerson(person.id);
  });

  const deleteButton = element("button", "danger-button", "ব্যক্তি ডিলিট");
  deleteButton.type = "button";
  deleteButton.addEventListener("click", () => deletePerson(person.id));

  actions.append(addButton, editButton, deleteButton);
  container.appendChild(actions);

  container.appendChild(element("h3", "", "লেনদেনের তালিকা"));

  records.sort((a, b) =>
    String(b.date).localeCompare(String(a.date)) ||
    Number(b.id) - Number(a.id)
  ).forEach(t => {
    container.appendChild(transactionCard(t));
  });

  if (!records.length) {
    container.appendChild(
      element("p", "empty-message", "এই ব্যক্তির কোনো লেনদেন নেই।")
    );
  }
}

/* =====================================
   লেনদেন Edit
===================================== */

async function editTransaction(id) {
  const t = transactions.find(item => Number(item.id) === Number(id));
  if (!t) return;

  const amountText = prompt("নতুন টাকার পরিমাণ লিখুন:", t.amount);
  if (amountText === null) return;

  const amount = Number(amountText);

  if (!Number.isFinite(amount) || amount <= 0) {
    message("সঠিক টাকার পরিমাণ লিখুন।");
    return;
  }

  const date = prompt("নতুন তারিখ লিখুন (YYYY-MM-DD):", t.date);
  if (date === null) return;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    message("সঠিক তারিখ লিখুন।");
    return;
  }

  const note = prompt("বিবরণ লিখুন:", t.note || "");
  if (note === null) return;

  try {
    await updateRecord("transactions", {
      ...t,
      amount,
      date,
      note
    });

    await loadData();
    message("লেনদেন আপডেট হয়েছে।");
  } catch (error) {
    console.error(error);
    message("লেনদেন আপডেট করা যায়নি।");
  }
}

/* =====================================
   লেনদেন Delete
===================================== */

async function deleteTransaction(id) {
  if (!confirm("এই লেনদেনটি মুছে ফেলতে চান?")) return;

  try {
    await deleteRecord("transactions", id);
    await loadData();
    message("লেনদেন মুছে ফেলা হয়েছে।");
  } catch (error) {
    console.error(error);
    message("লেনদেন মুছতে সমস্যা হয়েছে।");
  }
}

/* =====================================
   ফাইল ডাউনলোড
===================================== */

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* =====================================
   JSON Backup Export
===================================== */

function exportBackup() {
  const data = {
    app: "Amar Hisab Khata",
    version: 1,
    exportedAt: new Date().toISOString(),
    people,
    transactions
  };

  downloadFile(
    `amar-hisab-backup-${localDate()}.json`,
    JSON.stringify(data, null, 2),
    "application/json"
  );
}

/* =====================================
   JSON Backup Import
===================================== */

async function importBackup(file) {
  if (!file) return;

  try {
    const backup = JSON.parse(await file.text());

    if (!Array.isArray(backup.people) ||
        !Array.isArray(backup.transactions)) {
      throw new Error("Invalid backup");
    }

    if (!confirm("বর্তমান সব হিসাব মুছে ব্যাকআপ ইমপোর্ট করবেন?")) {
      return;
    }

    await clearAllRecords();

    const idMap = new Map();

    for (const p of backup.people) {
      if (!p.name) continue;

      const newId = await addRecord("people", {
        name: String(p.name),
        createdAt: p.createdAt || new Date().toISOString()
      });

      idMap.set(String(p.id), newId);
    }

    for (const t of backup.transactions) {
      const personId = idMap.get(String(t.personId));
      const amount = Number(t.amount);

      if (!personId || !Number.isFinite(amount) || amount <= 0) {
        continue;
      }

      if (!["deposit", "withdraw"].includes(t.type)) continue;

      await addRecord("transactions", {
        personId,
        type: t.type,
        amount,
        date: t.date || localDate(),
        note: t.note || "",
        createdAt: t.createdAt || new Date().toISOString()
      });
    }

    currentPersonId = null;
    await loadData();
    showPage("dashboard");

    message("ব্যাকআপ ইমপোর্ট সম্পন্ন হয়েছে।");

  } catch (error) {
    console.error(error);
    message("ব্যাকআপ ইমপোর্ট করা যায়নি।");
  }
}

/* =====================================
   CSV Export
===================================== */

function exportCSV() {
  const rows = [
    ["তারিখ", "ব্যক্তি", "ধরন", "টাকার পরিমাণ", "বিবরণ"]
  ];

  transactions.forEach(t => {
    rows.push([
      t.date || "",
      getPersonName(t.personId),
      t.type === "deposit" ? "জমা" : "উত্তোলন",
      t.amount,
      t.note || ""
    ]);
  });

  const csv = "\uFEFF" + rows.map(row =>
    row.map(value =>
      `"${String(value).replace(/"/g, '""')}"`
    ).join(",")
  ).join("\n");

  downloadFile(
    `amar-hisab-${localDate()}.csv`,
    csv,
    "text/csv;charset=utf-8"
  );
}

/* =====================================
   সব ডেটা Delete
===================================== */

async function clearData() {
  if (!confirm("সব হিসাব মুছে ফেলতে চান?")) return;

  if (!confirm("এই কাজ ফেরত নেওয়া যাবে না। নিশ্চিত?")) return;

  try {
    await clearAllRecords();

    currentPersonId = null;
    await loadData();
    showPage("dashboard");

    message("সব তথ্য মুছে ফেলা হয়েছে।");
  } catch (error) {
    console.error(error);
    message("ডেটা মুছতে সমস্যা হয়েছে।");
  }
}

/* =====================================
   সব Button ও Form
===================================== */

function setupEvents() {
  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.page);
    });
  });

  $("personForm")?.addEventListener("submit", addPerson);
  $("transactionForm")?.addEventListener("submit", addTransaction);

  $("addPersonBtn")?.addEventListener("click", () => {
    showPage("dashboard");
    $("personNameInput").focus();
  });

  $("peopleAddBtn")?.addEventListener("click", () => {
    showPage("dashboard");
    $("personNameInput").focus();
  });

  $("addTransactionBtn")?.addEventListener("click", () => {
    showPage("dashboard");
    $("transactionAmount").focus();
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
    $("backupFile").click();
  });

  $("backupFile")?.addEventListener("change", event => {
    importBackup(event.target.files[0]);
    event.target.value = "";
  });

  $("exportCSVBtn")?.addEventListener("click", exportCSV);
  $("clearDataBtn")?.addEventListener("click", clearData);
}

/* =====================================
   App Start
===================================== */

async function startApp() {
  try {
    if ($("transactionDate")) {
      $("transactionDate").value = localDate();
    }

    setupEvents();

    await openDB();
    await loadData();

    const dateElement = $("todayDate");

    if (dateElement) {
      dateElement.textContent = localDate();
    }

    showPage("dashboard");

  } catch (error) {
    console.error("App startup error:", error);
    message("অ্যাপ চালু করতে সমস্যা হয়েছে। পেজ রিফ্রেশ করে দেখুন।");
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startApp);
} else {
  startApp();
}
