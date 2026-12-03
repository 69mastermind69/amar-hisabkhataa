
let people = [];
let transactions = [];

const $ = (id) => document.getElementById(id);

const money = (amount) =>
  new Intl.NumberFormat("bn-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2
  }).format(Number(amount) || 0);

function today() {
  return new Date().toISOString().slice(0, 10);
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

  if ($("totalBalance")) $("totalBalance").textContent = money(deposits - withdrawals);
  if ($("totalDeposit")) $("totalDeposit").textContent = money(deposits);
  if ($("totalWithdraw")) $("totalWithdraw").textContent = money(withdrawals);
  if ($("totalPeople")) $("totalPeople").textContent = people.length;
  if ($("totalTransactions")) $("totalTransactions").textContent = transactions.length;

  renderPeople();
  renderTransactions();
}

function renderPeople() {
  const container = $("peopleList");
  if (!container) return;

  const query = ($("peopleSearch")?.value || "").toLowerCase();

  container.innerHTML = "";

  people
    .filter(p => p.name.toLowerCase().includes(query))
    .forEach(person => {
      const total = transactions
        .filter(t => Number(t.personId) === Number(person.id))
        .reduce((sum, t) =>
          sum + (t.type === "deposit" ? Number(t.amount) : -Number(t.amount)), 0);

      const card = document.createElement("div");
      card.className = "card";

      const name = document.createElement("h3");
      name.textContent = person.name;

      const balance = document.createElement("p");
      balance.textContent = "বর্তমান ব্যালেন্স: " + money(total);

      const view = document.createElement("button");
      view.textContent = "হিসাব দেখুন";
      view.onclick = () => showPerson(person.id);

      const edit = document.createElement("button");
      edit.textContent = "নাম পরিবর্তন";
      edit.onclick = async () => {
        const name = prompt("নতুন নাম লিখুন", person.name);
        if (name && name.trim()) {
          await updateRecord("people", { ...person, name: name.trim() });
          await refreshData();
        }
      };

      const remove = document.createElement("button");
      remove.textContent = "মুছুন";
      remove.onclick = async () => {
        if (confirm("এই ব্যক্তিকে মুছবেন? তাঁর সব লেনদেনও মুছে যাবে।")) {
          for (const t of transactions.filter(t => Number(t.personId) === Number(person.id))) {
            await deleteRecord("transactions", t.id);
          }
          await deleteRecord("people", person.id);
          await refreshData();
        }
      };

      card.append(name, balance, view, edit, remove);
      container.appendChild(card);
    });
}

function renderTransactions() {
  const container = $("transactionsList");
  if (!container) return;

  const query = ($("transactionSearch")?.value || "").toLowerCase();
  const filter = $("transactionFilter")?.value || "all";

  container.innerHTML = "";

  transactions
    .filter(t => {
      const person = people.find(p => Number(p.id) === Number(t.personId));
      const name = person?.name || "";
      const matchesText = name.toLowerCase().includes(query) ||
        (t.note || "").toLowerCase().includes(query);
      const matchesType = filter === "all" || t.type === filter;
      return matchesText && matchesType;
    })
    .sort((a, b) => b.date.localeCompare(a.date))
    .forEach(t => {
      const person = people.find(p => Number(p.id) === Number(t.personId));

      const card = document.createElement("div");
      card.className = "card";

      const info = document.createElement("p");
      info.textContent =
        `${person?.name || "অজানা"} | ${t.date} | ${t.type === "deposit" ? "জমা" : "খরচ"} | ${money(t.amount)} | ${t.note || ""}`;

      const edit = document.createElement("button");
      edit.textContent = "এডিট";
      edit.onclick = () => editTransaction(t);

      const remove = document.createElement("button");
      remove.textContent = "ডিলিট";
      remove.onclick = async () => {
        if (confirm("এই লেনদেনটি মুছবেন?")) {
          await deleteRecord("transactions", t.id);
          await refreshData();
        }
      };

      card.append(info, edit, remove);
      container.appendChild(card);
    });
}

function showPerson(id) {
  const person = people.find(p => Number(p.id) === Number(id));
  if (!person) return;

  const list = transactions.filter(t => Number(t.personId) === Number(id));
  const balance = list.reduce((sum, t) =>
    sum + (t.type === "deposit" ? Number(t.amount) : -Number(t.amount)), 0);

  alert(
    `${person.name}\nমোট লেনদেন: ${list.length}\nবর্তমান ব্যালেন্স: ${money(balance)}`
  );
}

async function addPerson() {
  const name = prompt("ব্যক্তির নাম লিখুন");
  if (!name || !name.trim()) return;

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

  const personText = people.map(p => `${p.id}: ${p.name}`).join("\n");
  const personId = Number(prompt("ব্যক্তির ID লিখুন:\n" + personText));

  if (!people.some(p => Number(p.id) === personId)) {
    alert("সঠিক ব্যক্তির ID দিন।");
    return;
  }

  const type = prompt("জমা হলে deposit, খরচ হলে withdraw লিখুন");
  if (!["deposit", "withdraw"].includes(type)) {
    alert("deposit অথবা withdraw লিখুন।");
    return;
  }

  const amount = Number(prompt("টাকার পরিমাণ লিখুন"));
  if (!Number.isFinite(amount) || amount <= 0) {
    alert("সঠিক টাকার পরিমাণ দিন।");
    return;
  }

  const date = prompt("তারিখ লিখুন (YYYY-MM-DD)", today());
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    alert("সঠিক তারিখ দিন।");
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

  await updateRecord("transactions", {
    ...t,
    amount,
    date,
    note
  });

  await refreshData();
}

function showPage(page) {
  document.querySelectorAll("main section").forEach(section => {
    section.classList.add("hidden");
  });

  const target = $(page + "Page");
  if (target) target.classList.remove("hidden");
}

function exportBackup() {
  const data = {
    version: 1,
    exportedAt: new Date().toISOString(),
    people,
    transactions
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "amar-hisab-backup.json";
  link.click();
  URL.revokeObjectURL(url);
}

async function importBackup(file) {
  const data = JSON.parse(await file.text());

  if (!Array.isArray(data.people) || !Array.isArray(data.transactions)) {
    throw new Error("ব্যাকআপ ফাইল সঠিক নয়");
  }

  if (!confirm("বর্তমান সব হিসাব মুছে ব্যাকআপের হিসাব বসাবেন?")) return;

  await clearAllRecords();

  for (const p of data.people) {
    await addRecord("people", {
      name: String(p.name || "নামহীন")
    });
  }

  const newPeople = await getAllRecords("people");
  const oldPeople = data.people;

  for (const t of data.transactions) {
    const oldIndex = oldPeople.findIndex(p => Number(p.id) === Number(t.personId));
    if (oldIndex < 0) continue;

    await addRecord("transactions", {
      personId: newPeople[oldIndex].id,
      type: t.type === "deposit" ? "deposit" : "withdraw",
      amount: Number(t.amount) || 0,
      date: t.date,
      note: String(t.note || "")
    });
  }

  await refreshData();
  alert("ব্যাকআপ সফলভাবে ইমপোর্ট হয়েছে।");
}

function exportCSV() {
  const rows = [["ব্যক্তি", "তারিখ", "ধরন", "টাকা", "বিবরণ"]];

  transactions.forEach(t => {
    const person = people.find(p => Number(p.id) === Number(t.personId));
    rows.push([
      person?.name || "",
      t.date,
      t.type === "deposit" ? "জমা" : "খরচ",
      t.amount,
      t.note || ""
    ]);
  });

  const csv = "\uFEFF" + rows.map(row =>
    row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")
  ).join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "amar-hisab-report.csv";
  link.click();
  URL.revokeObjectURL(url);
}

async function clearData() {
  if (!confirm("সতর্কতা: সব হিসাব স্থায়ীভাবে মুছে যাবে। চালিয়ে যাবেন?")) return;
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
        alert("ব্যাকআপ ইমপোর্ট করা যায়নি: " + error.message);
      }

      event.target.value = "";
    });

    document.querySelectorAll("[data-page]").forEach(button => {
      button.addEventListener("click", () => showPage(button.dataset.page));
    });

    showPage("dashboard");
  } catch (error) {
    console.error(error);
    alert("অ্যাপ চালু করা যায়নি। পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।");
  }
});
