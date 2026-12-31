/* =====================================================
   PREÇO CERTO — Firebase Initialization + Cloud Sync
   ===================================================== */
window.PC = window.PC || {};

const _firebaseConfig = {
  apiKey:            "AIzaSyDPsFTrwsSfvPyssPNVcU5VqMeeIHNDTy4",
  authDomain:        "preco-certo-56dd0.firebaseapp.com",
  projectId:         "preco-certo-56dd0",
  storageBucket:     "preco-certo-56dd0.firebasestorage.app",
  messagingSenderId: "604942792217",
  appId:             "1:604942792217:web:04e79117f85818d7781c88",
  measurementId:     "G-JTSP7M0W2R"
};

firebase.initializeApp(_firebaseConfig);

window.PC.Firebase = (function () {

  const auth = firebase.auth();
  const db   = firebase.firestore();

  const COLLECTIONS = ['products', 'services', 'recipes', 'fichas', 'quotes', 'finance'];

  /* ─── Helpers ─── */
  function userRef(userId)                     { return db.collection('users').doc(userId); }
  function collRef(userId, collection)         { return userRef(userId).collection(collection); }
  function metaRef(userId, doc)                { return userRef(userId).collection('meta').doc(doc); }

  /* ─── Single item ops ─── */
  async function saveItem(userId, collection, item) {
    const data = { ...item, _syncedAt: new Date().toISOString() };
    await collRef(userId, collection).doc(item.id).set(data);
  }

  async function deleteItem(userId, collection, id) {
    await collRef(userId, collection).doc(id).delete();
  }

  async function getAllItems(userId, collection) {
    const snap = await collRef(userId, collection).get();
    return snap.docs.map(d => d.data());
  }

  /* ─── Settings ─── */
  async function saveSettings(userId, settings) {
    await metaRef(userId, 'settings').set({ ...settings, _syncedAt: new Date().toISOString() });
  }

  async function getSettings(userId) {
    const doc = await metaRef(userId, 'settings').get();
    return doc.exists ? doc.data() : null;
  }

  /* ─── User profile ─── */
  async function saveProfile(userId, profile) {
    await metaRef(userId, 'profile').set(profile);
  }

  async function getProfile(userId) {
    const doc = await metaRef(userId, 'profile').get();
    return doc.exists ? doc.data() : null;
  }

  /* ─── Full sync: Bidirectional merge (Firestore ↔ LocalStorage) ─── */
  async function syncFromCloud(userId) {
    const S = window.PC.Storage;
    let synced = false;

    for (const coll of COLLECTIONS) {
      const cloudItems = await getAllItems(userId, coll);
      const localItems = S.getAll(userId, coll);

      if (!cloudItems.length && !localItems.length) continue;

      const cloudMap = Object.fromEntries(cloudItems.map(i => [i.id, i]));
      const merged   = { ...Object.fromEntries(localItems.map(i => [i.id, i])) };

      // 1. Nuvem → Local (itens novos da nuvem ou mais recentes na nuvem)
      cloudItems.forEach(ci => {
        const local = merged[ci.id];
        const cloudTime = ci._syncedAt || ci.updatedAt || '';
        const localTime = local?._syncedAt || local?.updatedAt || '';
        if (!local || (cloudTime && (!localTime || cloudTime >= localTime))) {
          merged[ci.id] = ci;
          synced = true;
        }
      });

      // 2. Local → Nuvem (itens salvos offline/localmente que ainda não estão atualizados na nuvem)
      for (const li of localItems) {
        const ci = cloudMap[li.id];
        const localTime = li.updatedAt || li.createdAt || '';
        const cloudTime = ci?._syncedAt || ci?.updatedAt || '';
        if (!ci || (localTime && cloudTime && localTime > cloudTime)) {
          await saveItem(userId, coll, li);
          merged[li.id] = { ...li, _syncedAt: new Date().toISOString() };
        }
      }

      localStorage.setItem(`precoCerto_${userId}_${coll}`, JSON.stringify(Object.values(merged)));
    }

    const cloudSettings = await getSettings(userId);
    const localSettingsRaw = localStorage.getItem(`precoCerto_${userId}_settings`);
    const localSettings = localSettingsRaw ? JSON.parse(localSettingsRaw) : null;

    if (cloudSettings) {
      const cloudTime = cloudSettings._syncedAt || cloudSettings.updatedAt || '';
      const localTime = localSettings?.updatedAt || localSettings?._syncedAt || '';
      if (!localSettings || (cloudTime && (!localTime || cloudTime >= localTime))) {
        localStorage.setItem(`precoCerto_${userId}_settings`, JSON.stringify(cloudSettings));
        synced = true;
      } else if (localTime > cloudTime) {
        await saveSettings(userId, { ...localSettings, _syncedAt: new Date().toISOString() });
      }
    } else if (localSettings) {
      await saveSettings(userId, { ...localSettings, _syncedAt: new Date().toISOString() });
    }

    return synced;
  }

  /* ─── Full sync: LocalStorage → Firestore (migration / first login) ─── */
  async function syncToCloud(userId) {
    const S = window.PC.Storage;

    for (const coll of COLLECTIONS) {
      const items = S.getAll(userId, coll);
      for (const item of items) {
        await saveItem(userId, coll, item);
      }
    }

    const settings = S.getSettings(userId);
    await saveSettings(userId, settings);
  }

  /* ─── Check if user has cloud data ─── */
  async function hasCloudData(userId) {
    for (const coll of COLLECTIONS) {
      const snap = await collRef(userId, coll).limit(1).get();
      if (!snap.empty) return true;
    }
    const settingsDoc = await metaRef(userId, 'settings').get();
    return settingsDoc.exists;
  }

  /* ─── Expose firebase.auth for other modules ─── */
  function getAuth() { return auth; }
  function getDB()   { return db; }

  return {
    getAuth, getDB,
    saveItem, deleteItem, getAllItems,
    saveSettings, getSettings,
    saveProfile, getProfile,
    syncFromCloud, syncToCloud, hasCloudData
  };

})();
