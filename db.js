
"use strict";

const DB_NAME = "AmarHisabKhataDB";
const DB_VERSION = 1;

let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (db) {
      resolve(db);
      return;
    }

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

      db.onversionchange = () => {
        db.close();
        db = null;
      };

      resolve(db);
    };

    request.onerror = () => {
      reject(request.error || new Error("Database open failed"));
    };

    request.onblocked = () => {
      console.warn("Database opening is blocked by another connection.");
    };
  });
}

function getStore(name, mode = "readonly") {
  if (!db) {
    throw new Error("Database is not ready");
  }

  if (!db.objectStoreNames.contains(name)) {
    throw new Error("Store not found: " + name);
  }

  return db.transaction(name, mode).objectStore(name);
}

function addRecord(storeName, record) {
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(storeName, "readwrite");
      const request = transaction.objectStore(storeName).add(record);

      let result;

      request.onsuccess = () => {
        result = request.result;
      };

      transaction.oncomplete = () => resolve(result);

      transaction.onerror = () => {
        reject(transaction.error || new Error("Add failed"));
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error("Add aborted"));
      };
    } catch (error) {
      reject(error);
    }
  });
}

function getAllRecords(storeName) {
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(storeName, "readonly");
      const request = transaction.objectStore(storeName).getAll();

      let result = [];

      request.onsuccess = () => {
        result = request.result || [];
      };

      transaction.oncomplete = () => resolve(result);

      transaction.onerror = () => {
        reject(transaction.error || new Error("Read failed"));
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error("Read aborted"));
      };
    } catch (error) {
      reject(error);
    }
  });
}

function updateRecord(storeName, record) {
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(storeName, "readwrite");
      const request = transaction.objectStore(storeName).put(record);

      let result;

      request.onsuccess = () => {
        result = request.result;
      };

      transaction.oncomplete = () => resolve(result);

      transaction.onerror = () => {
        reject(transaction.error || new Error("Update failed"));
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error("Update aborted"));
      };
    } catch (error) {
      reject(error);
    }
  });
}

function deleteRecord(storeName, id) {
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(storeName, "readwrite");

      transaction.objectStore(storeName).delete(Number(id));

      transaction.oncomplete = () => resolve(true);

      transaction.onerror = () => {
        reject(transaction.error || new Error("Delete failed"));
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error("Delete aborted"));
      };
    } catch (error) {
      reject(error);
    }
  });
}

/* Delete a person and all their transactions atomically */

function deletePersonAndTransactions(personId) {
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(
        ["people", "transactions"],
        "readwrite"
      );

      const peopleStore = transaction.objectStore("people");
      const transactionStore = transaction.objectStore("transactions");

      const request = transactionStore.getAll();

      request.onsuccess = () => {
        const records = request.result || [];

        records.forEach(record => {
          if (Number(record.personId) === Number(personId)) {
            transactionStore.delete(record.id);
          }
        });

        peopleStore.delete(Number(personId));
      };

      transaction.oncomplete = () => resolve(true);

      transaction.onerror = () => {
        reject(transaction.error || new Error("Delete failed"));
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error("Delete aborted"));
      };
    } catch (error) {
      reject(error);
    }
  });
}

/* Replace all data in one atomic transaction */

function replaceAllRecords(newPeople, newTransactions) {
  return new Promise((resolve, reject) => {
    try {
      if (!Array.isArray(newPeople) || !Array.isArray(newTransactions)) {
        throw new Error("Invalid backup arrays");
      }

      const transaction = db.transaction(
        ["people", "transactions"],
        "readwrite"
      );

      const peopleStore = transaction.objectStore("people");
      const transactionsStore = transaction.objectStore("transactions");

      const idMap = new Map();
      let peopleAdded = 0;
      let failed = false;

      function abortWithError(error) {
        if (failed) return;
        failed = true;

        try {
          transaction.abort();
        } catch (_) {}

        reject(error);
      }

      function addTransactions() {
        try {
          for (const item of newTransactions) {
            const newPersonId = idMap.get(String(item.personId));

            if (!newPersonId) {
              throw new Error("Backup contains an unknown person");
            }

            const { id, ...record } = item;

            transactionsStore.add({
              ...record,
              personId: newPersonId
            });
          }
        } catch (error) {
          abortWithError(error);
        }
      }

      transaction.onerror = () => {
        if (!failed) {
          failed = true;
          reject(transaction.error || new Error("Import failed"));
        }
      };

      transaction.onabort = () => {
        if (!failed) {
          failed = true;
          reject(transaction.error || new Error("Import aborted"));
        }
      };

      transaction.oncomplete = () => {
        if (!failed) resolve(true);
      };

      peopleStore.clear();
      transactionsStore.clear();

      if (newPeople.length === 0) {
        addTransactions();
        return;
      }

      newPeople.forEach(person => {
        const { id: oldId, ...record } = person;
        const request = peopleStore.add(record);

        request.onsuccess = () => {
          idMap.set(String(oldId), request.result);
          peopleAdded++;

          if (peopleAdded === newPeople.length) {
            addTransactions();
          }
        };

        request.onerror = () => {
          abortWithError(request.error || new Error("Person import failed"));
        };
      });

    } catch (error) {
      reject(error);
    }
  });
}

/* Clear all records atomically */

function clearAllRecords() {
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(
        ["people", "transactions"],
        "readwrite"
      );

      transaction.objectStore("people").clear();
      transaction.objectStore("transactions").clear();

      transaction.oncomplete = () => resolve(true);

      transaction.onerror = () => {
        reject(transaction.error || new Error("Clear failed"));
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error("Clear aborted"));
      };
    } catch (error) {
      reject(error);
    }
  });
}
