
let people = [];
let transactions = [];

const $ = id => document.getElementById(id);

const money = amount =>
  new Intl.NumberFormat("bn-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2
  }).format(Number(amount) || 0);

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function balanceOf(list) {
  return list.reduce(
    (sum, t) => sum + (t.type === "deposit" ? Number(t.amount) : -Number(t.amount)),
    0
  );
}

async function refreshData() {
  people = await getAllRecords("people");
  transactions = await getAllRecords("transactions");
  render();
}

function render() {
  const deposits = transactions
    .filter(t => t.type === "deposit")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const withdrawals = transactions
    .filter(t => t.type === "withdraw")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const values = {
    totalBalance: money(deposits - withdrawals),
    totalDeposit: money(deposits),
    totalWithdraw: money(withdrawals),
    totalPeople: people.length,
    totalTransactions: transactions.length
  };

  Object.entries(values).forEach(([id, value]) => {
    if ($(id)) $(id).textContent = value;
  });

  renderPeople();
  renderTransactions();
  renderDashboardLists();
}

function makeCard(title, description) {
  const card = document.createElement("div");
  card.className = "card";

  const heading = document.createElement("h3");
  heading.textContent = title;

  const text = document.createElement("p");
  text.textContent = description;

  card.append(heading, text);
  return card;
}

function renderPeople() {
  const container = $("peopleList");
  if (!container) return;

  container.innerHTML = "";
  const query = ($("peopleSearch")?.value || "").toLowerCase();

  people
    .filter(p => p.name.toLowerCase().includes(query))
    .forEach(person => {
      const list = transactions.filter(
        t => Number(t.personId) === Number(person.id)
      );

      const card = makeCard(person.name, "ব্যালেন্স: " + money(balanceOf(list)));

      const view = document.createElement("button");
      view.textContent = "বিস্তারিত হিসাব";
      view.onclick = () => showPerson(person.id);

      const edit = document.createElement("button");
      edit.textContent = "নাম পরিবর্তন";
      edit.onclick = async () => {
        const name = prompt("নতুন নাম লিখুন", person.name);
        if (!name?.trim()) return;
        await updateRecord("people", { ...person, name: name.trim() });
        await refreshData();
      };

      const remove = document.createElement("button");
      remove.textContent = "মুছুন";
      remove.onclick = async () => {
        if (!confirm("ব্যক্তি ও তাঁর সব লেনদেন মুছবেন?")) return;

        for (const t of list) {
          await deleteRecord("transactions", t.id);
        }

        await deleteRecord("people", person.id);
        await refreshData();
      };

      card.append(view, edit, remove);
      container.append(card);
    });
}

function renderTransactions() {
  const container = $("transactionsList") || $("transactionList");
  if (!container) return;

  container.innerHTML = "";

  const query = ($("transactionSearch")?.value || "").toLowerCase();
  const filter = $("transactionFilter")?.value || "all";

  transactions
    .filter(t => {
      const person = people.find(
        p => Number(p.id) === Number(t.personId)
      );

      const name = person?.name || "";
      const textMatch =
        name.toLowerCase().includes(query) ||
        (t.note || "").toLowerCase().includes(query);

      const typeMatch =
        filter === "all" ||
        filter === t.type ||
        (filter === "in" && t.type === "deposit") ||
        (filter === "out" && t.type === "withdraw");

      return textMatch && typeMatch;
    })
    .sort((a, b) => b.date.localeCompare(a.date))
    .forEach(t => {
      const person = people.find(
        p => Number(p.id) === Number(t.personId)
      );

      const card = makeCard(
        person?.name || "অজানা ব্যক্তি",
        `${t.date} | ${t.type === "deposit" ? "জমা" : "উত্তোলন"} | ${money(t.amount)} | ${t.note || ""}`
      );

      const edit = document.createElement("button");
      edit.textContent = "এডিট";
      edit.onclick = () => editTransaction(t);

      const remove = document.createElement("button");
      remove.textContent = "ডিলিট";
      remove.onclick = async () => {
        if (!confirm("এই লেনদেন মুছবেন?")) return;
        await deleteRecord("transactions", t.id);
        await refreshData();
      };

      card.append(edit, remove);
      container.append(card);
    });
}

function renderDashboardLists() {
  const recentPeople = $("recentPeople");
  if (recentPeople) {
    recentPeople.innerHTML = "";
    people.slice(-5).reverse().forEach(p => {
      recentPeople.append(
        makeCard(p.name, "ব্যালেন্স: " + money(
          balanceOf(transactions.filter(t => Number(t.personId) === Number(p.id)))
        ))
      );
    });
  }

  const recentTransactions = $("recentTransactions");
  if (recentTransactions) {
    recentTransactions.innerHTML = "";
    transactions.slice().sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5).forEach(t => {
        const p = people.find(x => Number(x.id) === Number(t.personId));
        recentTransactions.append(
          makeCard(
            p?.name || "অজানা ব্যক্তি",
            `${t.date} | ${t.type === "deposit" ? "জমা" : "উত্তোলন"} | ${money(t.amount)}`
          )
        );
      });
  }
}

function showPerson(id) {
  const person = people.find(p => Number(p.id) === Number(id));
  if (!person) return;

  const list = transactions
    .filter(t => Number(t.personId) === Number(id))
    .sort((a, b) => b.date.localeCompare(a.date));

  const details = list.map(t =>
    `${t.date} | ${t.type === "deposit" ? "জমা" : "উত্তোলন"} | ${money(t.amount)} | ${t.note || ""}`
  ).join("\n");

  alert(
    `${person.name}\nমোট ব্যালেন্স: ${money(balanceOf(list))}\n\n${details || "কোনো লেনদেন নেই"}`
  );
}

async function addPerson() {
  const name = prompt("ব্যক্তির নাম লিখুন");
  if (!name?.trim()) return;

  await addRecord("people", {
    name: name.trim(),
    createdAt: new Date().toISOString()
  });

  await refreshData();
}

async function addTransaction() {
  if (!people.length) {
    alert("আগে একজন ব্যক্তির নাম যোগ করুন।");
    return;
  }

  const options = people.map(p => `${p.id}: ${p.name}`).join("\n");
  const personId = Number(prompt("ব্যক্তির ID লিখুন:\n" + options));

  if (!people.some(p => Number(p.id) === personId)) {
    alert("সঠিক ব্যক্তির ID দিন");
    return;
  }

  const type = prompt("জমা হলে deposit, উত্তোলন হলে withdraw লিখুন");

  if (!["deposit", "withdraw"].includes(type)) {
    alert("সঠিক ধরন লিখুন");
    return;
  }

  const amount = Number(prompt("টাকার পরিমাণ লিখুন"));
  if (!Number.isFinite(amount) || amount <= 0) {
    alert("সঠিক টাকার পরিমাণ দিন");
    return;
  }

  const date = prompt("তারিখ লিখুন (YYYY-MM-DD)", today());
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    alert("সঠিক তারিখ দিন");
    return;
  }

  const note = prompt("বিবরণ (ঐচ্ছিক)") || "";

  await addRecord("transactions", {
    personId,
    type,
    amount,
    date,
    note
  });

  await refreshData();
}

async function editTransaction(t) {
  const amount = Number(prompt("নতুন টাকার পরিমাণ", t.amount));
  if (!Number.isFinite(amount) || amount <= 0) return;

  const date = prompt("নতুন তারিখ (YYYY-MM-DD)", t.date);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;

  const note = prompt("বিবরণ", t.note || "");

  await updateRecord("transactions", { ...t, amount, date, note });
  await refreshData();
}

function showPage(page) {
  const sections = [
    "dashboardPage",
    "peoplePage",
    "personDetailsPage",
    "transactionsPage",
    "backupPage"
  ];

  sections.forEach(id => $(id)?.classList.add("hidden"));
  $(page + "Page")?.classList.remove("hidden");
}

function exportBackup() {
  const data = {
    version: 1,
    people,
    transactions,
    exportedAt: new Date().toISOString()
  };

  downloadFile(
    JSON.stringify(data, null, 2),
    "amar-hisab-backup.json",
    "application/json"
  );
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importBackup(file) {
  const data = JSON.parse(await file.text());

  if (!Array.isArray(data.people) || !Array.isArray(data.transactions)) {
    throw new Error("ব্যাকআপ ফাইল সঠিক নয়");
  }

  if (!confirm("বর্তমান সব হিসাব মুছে ব্যাকআপ বসাবেন?")) return;

  await clearAllRecords();

  const idMap = new Map();

  for (const p of data.people) {
    const newId = await addRecord("people", {
      name: String(p.name || "নামহীন")
    });
    idMap.set(String(p.id), newId);
  }

  for (const t of data.transactions) {
    const newPersonId = idMap.get(String(t.personId));
    if (!newPersonId) continue;

    await addRecord("transactions", {
      personId: newPersonId,
      type: t.type === "deposit" ? "deposit" : "withdraw",
      amount: Number(t.amount) || 0,
      date: String(t.date || today()),
      note: String(t.note || "")
    });
  }

  await refreshData();
  alert("ব্যাকআপ ইমপোর্ট সফল হয়েছে");
}

function exportCSV() {
  const rows = [["ব্যক্তি", "তারিখ", "ধরন", "টাকা", "বিবরণ"]];

  transactions.forEach(t => {
    const person = people.find(p => Number(p.id) === Number(t.personId));
    rows.push([
      person?.name || "",
      t.date,
      t.type === "deposit" ? "জমা" : "উত্তোলন",
      t.amount,
      t.note || ""
    ]);
  });

  const csv = "\uFEFF" + rows.map(row =>
    row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")
  ).join("\n");

  downloadFile(csv, "amar-hisab-report.csv", "text/csv;charset=utf-8");
}

async function clearData() {
  if (!confirm("সব হিসাব মুছে ফেলবেন?")) return;
  await clearAllRecords();
  await refreshData();
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    await openDB();
    await refreshData();

    $("addPersonBtn")?.addEventListener("click", addPerson);
    $("peopleAddBtn")?.addEventListener("click", addPerson);
    $("addTransactionBtn")?.addEventListener("click", addTransaction);

    $("peopleSearch")?.addEventListener("input", renderPeople);
    $("transactionSearch")?.addEventListener("input", renderTransactions);
    $("transactionFilter")?.addEventListener("change", renderTransactions);

    $("exportBackupBtn")?.addEventListener("click", exportBackup);
    $("exportCSVBtn")?.addEventListener("click", exportCSV);
    $("clearDataBtn")?.addEventListener("click", clearData);

    $("importBackupBtn")?.addEventListener("click", () => $("backupFile")?.click());

    $("backupFile")?.addEventListener("change", async event => {
      const file = event.target.files?.[0];
      if (!file) return;

      try {
        await importBackup(file);
      } catch (error) {
        alert("ইমপোর্ট করা যায়নি: " + error.message);
      }

      event.target.value = "";
    });

    document.querySelectorAll("[data-page]").forEach(button => {
      button.addEventListener("click", () => showPage(button.dataset.page));
    });

    showPage("dashboard");
  } catch (error) {
    console.error(error);
    alert("অ্যাপ চালু করতে সমস্যা হয়েছে। পেজ রিফ্রেশ করুন।");
  }
});
