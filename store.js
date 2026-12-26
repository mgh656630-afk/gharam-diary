// طبقة البيانات: Firebase إن وُجدت المفاتيح، وإلا تخزين محلي للتجربة.
import { firebaseConfig, ADMIN_EMAIL } from "./config.js";

const VIEWER_EMAIL = "gharam@diary.love";
export const demo = !firebaseConfig.apiKey;
const V = "https://www.gstatic.com/firebasejs/10.14.1/";

async function firebaseStore() {
  const [{ initializeApp }, fs, au] = await Promise.all(
    ["firebase-app.js", "firebase-firestore.js", "firebase-auth.js"].map(f => import(V + f)));
  const app = initializeApp(firebaseConfig);
  const db = fs.getFirestore(app);
  const auth = au.getAuth(app);
  return {
    // onSnapshot: أي تعديل يصل لكل الأجهزة المفتوحة فوراً
    watch(col, cb, err) {
      return fs.onSnapshot(fs.collection(db, col),
        s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), err);
    },
    async save(col, id, data) {
      const ref = id ? fs.doc(db, col, id) : fs.doc(fs.collection(db, col));
      await fs.setDoc(ref, data);
    },
    remove: (col, id) => fs.deleteDoc(fs.doc(db, col, id)),
    onAuth: cb => au.onAuthStateChanged(auth, u =>
      cb(u ? { email: u.email, isAdmin: (u.email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase() } : null)),
    login: pw => au.signInWithEmailAndPassword(auth, ADMIN_EMAIL, pw),
    loginViewer: pw => au.signInWithEmailAndPassword(auth, VIEWER_EMAIL, pw),
    logout: () => au.signOut(auth)
  };
}

function demoStore() {
  const read = col => { try { return JSON.parse(localStorage.getItem("demo_" + col)) || {}; } catch { return {}; } };
  const subs = {};
  let authCb = () => {};
  const emit = col => (subs[col] || []).forEach(cb =>
    cb(Object.entries(read(col)).map(([id, d]) => ({ ...d, id }))));
  const write = (col, obj) => { localStorage.setItem("demo_" + col, JSON.stringify(obj)); emit(col); };
  addEventListener("storage", e => e.key?.startsWith("demo_") && emit(e.key.slice(5)));
  return {
    watch(col, cb) { (subs[col] ||= []).push(cb); emit(col); return () => {}; },
    async save(col, id, data) { const o = read(col); o[id || crypto.randomUUID()] = data; write(col, o); },
    async remove(col, id) { const o = read(col); delete o[id]; write(col, o); },
    onAuth(cb) { authCb = cb; cb(null); },
    async login(pw) { if (pw !== "demo") throw new Error("bad"); authCb({ email: "admin", isAdmin: true }); },
    async loginViewer(pw) { if (pw !== "demo") throw new Error("bad"); authCb({ email: "viewer", isAdmin: false }); },
    async logout() { authCb(null); }
  };
}

export const createStore = () => demo ? demoStore() : firebaseStore();
