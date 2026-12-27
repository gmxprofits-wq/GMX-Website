"use strict";
let draftID = uid(),
  lastSaved = "",
  dbPromise,
  saving;
function database() {
  if (!dbPromise)
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open("GMX-6-" + location.pathname, 1);
      req.onupgradeneeded = () => {
        for (const name of ["drafts", "media"])
          req.result.createObjectStore(name);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  return dbPromise;
}
function dbRequest(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = tx.onerror = () => reject(tx.error);
  });
}
async function saveLocal() {
  if (!$("autosave").checked || !assets.size || loading) return;
  if (saving) return saving;
  const id = draftID,
    name = $("name").value,
    data = snapshot(),
    files = [...assets.values()],
    signature = id + name + data + files.map((f) => f.id).join(",");
  if (signature === lastSaved) return;
  saving = (async () => {
    try {
      const db = await database(),
        tx = db.transaction(["drafts", "media"], "readwrite"),
        done = transactionDone(tx);
      const store = tx.objectStore("media");
      for (const a of files) {
        const key = id + ":" + a.id;
        const lookup = store.getKey(key);
        lookup.onsuccess = () => {
          if (!lookup.result) store.put(a.file, key);
        };
      }
      tx.objectStore("drafts").put(
        {
          id,
          name,
          data,
          files: files.map((a) => a.id),
          date: Date.now(),
          thumb: files[0].thumb,
        },
        id,
      );
      await done;
      lastSaved = signature;
      $("saveState").textContent =
        "Saved locally at " + new Date().toLocaleTimeString();
      $("recover").textContent = "Drafts ✓";
    } catch {
      $("saveState").textContent =
        "Local storage unavailable or full. Use Save project.";
      $("recover").textContent = "Drafts !";
      throw Error("Use Save project before switching edits");
    }
  })();
  try {
    await saving;
  } finally {
    saving = null;
  }
}
async function allDrafts() {
  const db = await database();
  return dbRequest(db.transaction("drafts").objectStore("drafts").getAll());
}
async function switchEdit(d) {
  if (loading || mic) return say("Finish the current task first");
  pause();
  try {
    if (
      assets.size &&
      !$("autosave").checked &&
      !confirm("Replace this edit without autosaving?")
    )
      return;
    await saveLocal();
    loading = true;
    const pending = [];
    if (d) {
      const db = await database(),
        store = db.transaction("media").objectStore("media");
      const files = await Promise.all(
        d.files.map((k) => dbRequest(store.get(d.id + ":" + k))),
      );
      for (let i = 0; i < files.length; i++)
        pending.push(await readAsset(files[i], d.files[i]));
    }
    for (const a of assets.values()) {URL.revokeObjectURL(a.url);if(a.soundURL)URL.revokeObjectURL(a.soundURL)}
    assets.clear();
    players.clear();
    past = [];
    future = [];
    time = 0;
    $("assets").replaceChildren();
    pending.forEach(showAsset);
    draftID = d?.id || uid();
    lastSaved = "";
    $("name").value = d?.name || "Untitled project";
    restore(d ? JSON.parse(d.data) : { clips: [], layers: [], ratio: "16:9" });
    tab("media");
    fitSequence();
  } catch (e) {
    say(e.message);
  } finally {
    loading = false;
  }
}
async function deleteLocal(d) {
  if (d.id === draftID)
    return say("Open another edit before deleting this draft");
  if (!confirm("Delete this local draft and its stored media?")) return;
  const db = await database(),
    tx = db.transaction(["drafts", "media"], "readwrite");
  tx.objectStore("drafts").delete(d.id);
  for (const k of d.files) tx.objectStore("media").delete(d.id + ":" + k);
  await transactionDone(tx);
  listDrafts();
}
async function listDrafts() {
  try {
    await saveLocal();
    const drafts = await allDrafts();
    $("draftList").replaceChildren();
    for (const d of drafts.sort((a, b) => b.date - a.date)) {
      const row = document.createElement("div");
      row.className = "draftRow";
      const b = button(d.name + " · " + new Date(d.date).toLocaleString(), () =>
        switchEdit(d),
      );
      b.disabled = d.id === draftID;
      const img = new Image();
      img.src = d.thumb;
      b.prepend(img);
      row.append(
        b,
        button("×", () => deleteLocal(d)),
      );
      $("draftList").append(row);
    }
    if (!drafts.length) $("draftList").textContent = "No drafts yet.";
  } catch {
    $("saveState").textContent = "Local drafts unavailable. Use Save project.";
  }
}
function initRecovery() {
  $("newEdit").onclick = () => switchEdit(null);
  $("autosave").onchange = () => {
    try {
      localStorage.setItem("gmx-auto", String($("autosave").checked));
    } catch {}
  };
  try {
    $("autosave").checked = localStorage.getItem("gmx-auto") !== "false";
  } catch {}
  allDrafts()
    .then((d) => {
      $("saveState").textContent = d.length
        ? d.length + " saved edits"
        : "Local storage ready";
      if (d.length) $("recover").textContent = "Drafts (" + d.length + ")";
    })
    .catch(() => {
      $("saveState").textContent =
        "Storage unavailable. Save project manually.";
    });
  setInterval(() => saveLocal().catch(() => {}), 5000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) saveLocal().catch(() => {});
  });
}
