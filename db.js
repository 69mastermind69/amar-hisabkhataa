
const DB_NAME = "AmarHisabKhataDB";
const DB_VERSION = 1;

let db;

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains("people")) {
        database.createObjectStore("people", {
          keyPath: "id",
          autoIncrement: true
        });
      }

      if (!database.objectStoreNames.contains("transactions")) {
        const store = database.createObjectStore("transactions", {
          keyPath: "id",
          autoIncrement: true
        });

        store.createIndex("personId", "personId", {
          unique: false
        });

        store.createIndex("date", "date", {
          unique: false
        });
      }
    };

    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onerror = () => reject(request.error);
  });
}

function getStore(name, mode = "readonly") {
  if (!db) throw new Error("Database is not ready");
  return db.transaction(name, mode).objectStore(name);
}

function addRecord(storeName, record) {
  return new Promise((resolve, reject) => {
    const request = getStore(storeName, "readwrite").add(record);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getAllRecords(storeName) {
  return new Promise((resolve, reject) => {
    const request = getStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function updateRecord(storeName, record) {
  return new Promise((resolve, reject) => {
    const request = getStore(storeName, "readwrite").put(record);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function deleteRecord(storeName, id) {
  return new Promise((resolve, reject) => {
    const request = getStore(storeName, "readwrite").delete(Number(id));
    request.onsuccess = () => resolve(true);
    request.onerror = () => reject(request.error);
  });
}

async function clearAllRecords() {
  const transaction = db.transaction(
    ["people", "transactions"],
    "readwrite"
  );

  transaction.objectStore("people").clear();
  transaction.objectStore("transactions").clear();

  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => reject(transaction.error);
  });
}
