"use client";

import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getFirebaseServices } from "../lib/firebase";

const CANCHAS = [
  { id: "f1", nombre: "Fútbol 5 — Norte", tipo: "futbol", emoji: "⚽", jugadores: "5 vs 5", superficie: "Césped Sintético", precio: 4500 },
  { id: "f2", nombre: "Fútbol 5 — Sur", tipo: "futbol", emoji: "⚽", jugadores: "5 vs 5", superficie: "Césped Sintético", precio: 4500 },
  { id: "f3", nombre: "Fútbol 11", tipo: "futbol", emoji: "⚽", jugadores: "11 vs 11", superficie: "Grass Natural", precio: 7500 },
  { id: "p1", nombre: "Pádel — Cancha A", tipo: "padel", emoji: "🎾", jugadores: "2 vs 2", superficie: "Moqueta", precio: 3500 },
  { id: "p2", nombre: "Pádel — Cancha B", tipo: "padel", emoji: "🎾", jugadores: "2 vs 2", superficie: "Moqueta", precio: 3500 },
  { id: "t1", nombre: "Tenis — Tierra", tipo: "tenis", emoji: "🎾", jugadores: "1 vs 1", superficie: "Tierra Batida", precio: 3000 },
  { id: "b1", nombre: "Básquet", tipo: "basquet", emoji: "🏀", jugadores: "5 vs 5", superficie: "Madera Dura", precio: 4000 },
  { id: "v1", nombre: "Vóley", tipo: "voley", emoji: "🏐", jugadores: "6 vs 6", superficie: "Parquet", precio: 3200 },
];

const HORAS = [
  "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00",
  "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00", "22:00",
];
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const formatPrice = (price) => price.toLocaleString("es-AR");
const formatDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const getUserName = (user) => user.displayName || user.email.split("@")[0];

function getAuthErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "Ese email ya está registrado.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/invalid-email": "El email no es válido.",
    "auth/invalid-credential": "Email o contraseña incorrectos. Intentá de nuevo.",
  };
  return messages[error.code] || "No se pudo completar el inicio de sesión. Intentá de nuevo.";
}

export default function Home() {
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedCourt, setSelectedCourt] = useState(null);
  const [cart, setCart] = useState([]);
  const [ocupados, setOcupados] = useState({});
  const [misReservas, setMisReservas] = useState({});
  const [modoRegistro, setModoRegistro] = useState(false);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((icon, message, type) => {
    clearTimeout(toastTimer.current);
    setToast({ icon, message, type });
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  }, []);

  useEffect(() => {
    setSelectedDate(formatDate(new Date()));
    const { auth } = getFirebaseServices();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser({
          uid: user.uid,
          email: user.email,
          nombre: getUserName(user),
        });
        return;
      }

      setCurrentUser(null);
      setCart([]);
      setSelectedCourt(null);
      setOcupados({});
      setMisReservas({});
      setEmail("");
      setPassword("");
    });

    return () => {
      unsubscribe();
      clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!currentUser || !selectedDate) {
      setOcupados({});
      setMisReservas({});
      return undefined;
    }

    const { db } = getFirebaseServices();
    const bookingsQuery = query(
      collection(db, "reservas"),
      where("fecha", "==", selectedDate),
    );

    return onSnapshot(
      bookingsQuery,
      (snapshot) => {
        const otherBookings = {};
        const ownBookings = {};

        snapshot.forEach((booking) => {
          const reservation = booking.data();
          const destination = reservation.uid === currentUser.uid ? ownBookings : otherBookings;
          destination[reservation.courtId] ??= [];
          destination[reservation.courtId].push(reservation.hora);
        });

        setOcupados(otherBookings);
        setMisReservas(ownBookings);
        setCart((items) => {
          const remaining = items.filter((item) =>
            item.fecha !== selectedDate ||
            !(otherBookings[item.courtId] || []).includes(item.hora),
          );
          if (remaining.length < items.length) {
            showToast("⚠️", "Algún turno elegido ya fue reservado por otra persona", "error");
          }
          return remaining;
        });
      },
      () => showToast("⚠️", "No se pudieron cargar las reservas", "error"),
    );
  }, [currentUser, selectedDate, showToast]);

  const dates = useMemo(() => {
    if (!selectedDate) return [];
    return Array.from({ length: 10 }, (_, index) => {
      const date = new Date();
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() + index);
      return { date, value: formatDate(date) };
    });
  }, [selectedDate]);

  const availableCount = CANCHAS.reduce((count, court) => {
    return count + HORAS.length - 1
      - (ocupados[court.id] || []).length
      - (misReservas[court.id] || []).length;
  }, 0);

  async function handleLogin(event) {
    event.preventDefault();
    setLoginError("");
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setLoginError("Completá el email y la contraseña.");
      return;
    }
    if (modoRegistro && !nombre.trim()) {
      setLoginError("Ingresá tu nombre.");
      return;
    }

    const { auth } = getFirebaseServices();
    try {
      if (modoRegistro) {
        const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(credential.user, { displayName: nombre.trim() });
        setCurrentUser({
          uid: credential.user.uid,
          email: credential.user.email,
          nombre: nombre.trim(),
        });
        showToast("✅", `¡Bienvenido/a, ${nombre.trim().split(" ")[0]}!`, "success");
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (error) {
      setLoginError(getAuthErrorMessage(error));
      setPassword("");
    }
  }

  async function handleLogout() {
    try {
      await signOut(getFirebaseServices().auth);
    } catch {
      showToast("⚠️", "No se pudo cerrar la sesión. Intentá de nuevo.", "error");
    }
  }

  function toggleRegistration() {
    setModoRegistro((value) => !value);
    setLoginError("");
  }

  function toggleSlot(courtId, hour, label) {
    if ((ocupados[courtId] || []).includes(hour) || (misReservas[courtId] || []).includes(hour)) return;
    const existing = cart.some((item) =>
      item.courtId === courtId && item.hora === hour && item.fecha === selectedDate,
    );
    if (existing) {
      setCart((items) => items.filter((item) =>
        !(item.courtId === courtId && item.hora === hour && item.fecha === selectedDate),
      ));
      showToast("🗑️", `Turno ${label} removido`, "error");
    } else {
      const court = CANCHAS.find((item) => item.id === courtId);
      setCart((items) => [
        ...items,
        { courtId, courtNombre: court.nombre, hora: hour, label, precio: court.precio, fecha: selectedDate },
      ]);
      showToast("✅", `Turno ${label} agregado`, "success");
    }
  }

  function removeItem(index) {
    setCart((items) => items.filter((_, itemIndex) => itemIndex !== index));
    showToast("🗑️", "Turno removido", "error");
  }

  async function confirmBooking() {
    if (!currentUser || cart.length === 0) return;

    const items = [...cart];
    const { db } = getFirebaseServices();
    try {
      await runTransaction(db, async (transaction) => {
        const references = items.map((item) =>
          doc(db, "reservas", `${item.courtId}_${item.fecha}_${item.hora}`),
        );
        const existing = await Promise.all(references.map((reference) => transaction.get(reference)));
        if (existing.some((reservation) => reservation.exists())) {
          throw new Error("RESERVATION_TAKEN");
        }
        references.forEach((reference, index) => {
          const item = items[index];
          transaction.set(reference, {
            courtId: item.courtId,
            fecha: item.fecha,
            hora: item.hora,
            uid: currentUser.uid,
            creada: serverTimestamp(),
          });
        });
      });
    } catch {
      showToast("⚠️", "No se pudo confirmar: algún turno ya fue reservado", "error");
      return;
    }

    setModal({
      items,
      total: items.reduce((sum, item) => sum + item.precio, 0),
      userName: currentUser.nombre,
    });
    setCart([]);
  }

  const selectedCourtData = CANCHAS.find((court) => court.id === selectedCourt);

  return (
    <>
      <div id="login-overlay" className={currentUser ? "hidden" : ""}>
        <div className="login-bg" />
        <div className="login-card">
          <div className="login-logo">
            <div className="login-logo-icon">⚽</div>
            <div className="login-logo-text">LA<span>CANCHITA</span></div>
          </div>
          <div className="login-title">{modoRegistro ? "Crear Cuenta" : "Iniciar Sesión"}</div>
          <div className="login-subtitle">Accedé para reservar tu cancha favorita</div>
          <form onSubmit={handleLogin}>
            {modoRegistro && (
              <div className="form-group">
                <label className="form-label" htmlFor="register-name">Nombre</label>
                <input
                  className="form-input"
                  id="register-name"
                  type="text"
                  placeholder="Tu nombre"
                  autoComplete="name"
                  value={nombre}
                  onChange={(event) => setNombre(event.target.value)}
                />
              </div>
            )}
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email</label>
              <input
                className="form-input"
                id="login-email"
                type="email"
                placeholder="tu@email.com"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="login-pass">Contraseña</label>
              <input
                className="form-input"
                id="login-pass"
                type="password"
                placeholder="••••••••"
                autoComplete={modoRegistro ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <button className="btn-login" type="submit">
              {modoRegistro ? "CREAR CUENTA →" : "INGRESAR →"}
            </button>
            <div className={`login-error${loginError ? " visible" : ""}`} role="alert">
              {loginError}
            </div>
          </form>
          <div className="login-demo">
            <button className="demo-user" id="login-toggle" type="button" onClick={toggleRegistration}>
              {modoRegistro ? "¿Ya tenés cuenta? Iniciá sesión" : "¿No tenés cuenta? Registrate"}
            </button>
          </div>
        </div>
      </div>

      <nav>
        <a href="/" className="nav-logo">
          <div className="nav-logo-icon">⚽</div>
          <div className="nav-logo-text">LA<span>CANCHITA</span></div>
        </a>
        <div className="nav-right">
          <div className="nav-user">
            <div className="nav-avatar">
              {currentUser ? currentUser.nombre.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() : "?"}
            </div>
            <div className="nav-user-name">{currentUser?.nombre || "—"}</div>
          </div>
          <button className="btn-logout" type="button" onClick={handleLogout}>Salir</button>
        </div>
      </nav>

      <div className="hero">
        <div>
          <div className="hero-tag"><div className="hero-tag-dot" /> Sistema de Reservas Online</div>
          <h1 className="hero-title">
            RESERVÁ<br />
            TU <em>CANCHA</em><br />
            <span className="outline">HOY</span>
          </h1>
          <p className="hero-desc">
            Elegí el deporte, la fecha y el horario. Sistema de grilla horaria fija — ideal para reservas grupales y torneos.
          </p>
        </div>
        <div className="hero-stats">
          <div className="stat-pill">
            <div className="stat-pill-num">8</div>
            <div className="stat-pill-label">Canchas</div>
          </div>
          <div className="stat-pill">
            <div className="stat-pill-num">12</div>
            <div className="stat-pill-label">Horarios</div>
          </div>
          <div className="stat-pill">
            <div className="stat-pill-num">{selectedDate ? availableCount : "—"}</div>
            <div className="stat-pill-label">Libres hoy</div>
          </div>
        </div>
      </div>

      <div className="main-container">
        <div>
          <section className="section" style={{ paddingBottom: 32 }}>
            <div className="section-header">
              <div className="section-title">📅 Elegí la Fecha</div>
              <div className="section-step">PASO 01</div>
            </div>
            <div className="date-row" id="date-row">
              {dates.map(({ date, value }) => (
                <button
                  className={`date-chip${value === selectedDate ? " active" : ""}`}
                  key={value}
                  type="button"
                  aria-pressed={value === selectedDate}
                  onClick={() => setSelectedDate(value)}
                >
                  <div className="date-chip-day">{DIAS[date.getDay()]}</div>
                  <div className="date-chip-num">{date.getDate()}</div>
                  <div className="date-chip-month">{MESES[date.getMonth()]}</div>
                </button>
              ))}
            </div>
          </section>

          <section className="section" style={{ paddingBottom: 32 }}>
            <div className="section-header">
              <div className="section-title">🏟️ Elegí la Cancha</div>
              <div className="section-step">PASO 02</div>
            </div>
            <div className="courts-grid" id="courts-grid">
              {CANCHAS.map((court) => (
                <button
                  className={`court-card ${court.tipo}${selectedCourt === court.id ? " selected" : ""}`}
                  key={court.id}
                  type="button"
                  aria-pressed={selectedCourt === court.id}
                  onClick={() => setSelectedCourt(court.id)}
                >
                  <div className="court-selected-check">✓</div>
                  <div className={`court-sport-badge badge-${court.tipo}`}>
                    {court.emoji} {court.tipo.charAt(0).toUpperCase() + court.tipo.slice(1)}
                  </div>
                  <div className="court-name">{court.nombre}</div>
                  <div className="court-info">
                    <div className="court-info-item">👥 {court.jugadores}</div>
                    <div className="court-info-item">🏃 {court.superficie}</div>
                  </div>
                  <div className="court-price">
                    <div className="price-amount">${formatPrice(court.precio)}</div>
                    <div className="price-label">/ hora</div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="section">
            <div className="section-header">
              <div className="section-title">⏰ Elegí el Horario</div>
              <div className="section-step">PASO 03</div>
            </div>
            <div className="schedule-wrapper">
              <div className="schedule-header">
                <div className="schedule-court-name">
                  {selectedCourtData
                    ? `${selectedCourtData.emoji} ${selectedCourtData.nombre} — ${selectedDate}`
                    : "Seleccioná una cancha para ver disponibilidad"}
                </div>
                <div className="schedule-legend">
                  <div className="legend-item"><div className="legend-dot dot-libre" /> Disponible</div>
                  <div className="legend-item"><div className="legend-dot dot-tuyo" /> Tu selección</div>
                  <div className="legend-item"><div className="legend-dot dot-ocupado" /> Ocupado</div>
                </div>
              </div>
              <div className="schedule-grid-scroll">
                <div id="schedule-grid-container">
                  {selectedCourtData ? (
                    <div className="schedule-grid" style={{ "--cols": 1, gridTemplateColumns: "90px 1fr", maxWidth: 500 }}>
                      <div className="grid-header-cell" style={{ background: "transparent" }} />
                      <div className="grid-header-cell">{selectedCourtData.nombre}</div>
                      {HORAS.slice(0, -1).map((hour, index) => {
                        const label = `${hour}–${HORAS[index + 1]}`;
                        const own = (misReservas[selectedCourt] || []).includes(hour);
                        const busy = (ocupados[selectedCourt] || []).includes(hour);
                        const inCart = cart.some((item) =>
                          item.courtId === selectedCourt && item.hora === hour && item.fecha === selectedDate,
                        );
                        const slotClass = own
                          ? "slot-tuyo"
                          : inCart
                            ? "slot-seleccionado"
                            : busy
                              ? "slot-ocupado"
                              : "slot-libre";
                        const slotText = own ? "🔒 Tuya" : inCart ? "✓ Elegida" : busy ? "Ocupado" : "Disponible";
                        return (
                          <div className="schedule-row" key={hour} style={{ display: "contents" }}>
                            <div className="grid-time-cell">{hour}</div>
                            <button
                              className={`slot ${slotClass}`}
                              type="button"
                              disabled={own || busy}
                              aria-label={`${label}: ${slotText}`}
                              onClick={() => toggleSlot(selectedCourt, hour, label)}
                            >
                              {slotText}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div style={{ textAlign: "center", padding: 48, color: "var(--gris-texto)", fontSize: 14 }}>
                      ↑ Seleccioná una cancha para ver la grilla de horarios
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        <div>
          <div className="booking-panel">
            <div className="panel-title">
              🛒 Mi Reserva
              <div className="panel-badge">{cart.length}</div>
            </div>
            {cart.length === 0 ? (
              <div className="booking-empty">
                <span className="booking-empty-icon">📋</span>
                No hay turnos seleccionados aún.<br />Elegí una cancha y un horario para comenzar.
              </div>
            ) : (
              <>
                <div className="booking-items">
                  {cart.map((item, index) => (
                    <div className="booking-item" key={`${item.courtId}-${item.fecha}-${item.hora}`}>
                      <div className="booking-item-info">
                        <div className="booking-item-court">{item.courtNombre}</div>
                        <div className="booking-item-time">📅 {item.fecha} · ⏰ {item.label}</div>
                      </div>
                      <div className="booking-item-price">${formatPrice(item.precio)}</div>
                      <button className="btn-remove" type="button" aria-label="Quitar turno" onClick={() => removeItem(index)}>✕</button>
                    </div>
                  ))}
                </div>
                <div className="booking-total">
                  <div className="total-label">Total a pagar</div>
                  <div className="total-amount">${formatPrice(cart.reduce((sum, item) => sum + item.precio, 0))}</div>
                </div>
                <button className="btn-confirm" type="button" disabled={!currentUser} onClick={confirmBooking}>
                  CONFIRMAR RESERVA →
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className={`modal-overlay${modal ? " visible" : ""}`} id="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        {modal && (
          <div className="modal-card">
            <div className="modal-icon">✅</div>
            <div className="modal-title" id="modal-title">¡RESERVA CONFIRMADA!</div>
            <div className="modal-text">
              ¡Listo, {modal.userName.split(" ")[0]}! Tu reserva fue procesada. Te esperamos en Lacanchita.
            </div>
            <div className="modal-details">
              <div className="modal-detail-row">
                <span className="modal-detail-label">Usuario</span>
                <span className="modal-detail-value">{modal.userName}</span>
              </div>
              <div className="modal-detail-row">
                <span className="modal-detail-label">Turnos reservados</span>
                <span className="modal-detail-value">{modal.items.length}</span>
              </div>
              {modal.items.map((item) => (
                <div className="modal-detail-row" key={`${item.courtId}-${item.fecha}-${item.hora}`}>
                  <span className="modal-detail-label">{item.courtNombre}</span>
                  <span className="modal-detail-value">{item.fecha} · {item.label}</span>
                </div>
              ))}
              <div className="modal-detail-row">
                <span className="modal-detail-label">Total a pagar</span>
                <span className="modal-detail-value">${formatPrice(modal.total)}</span>
              </div>
            </div>
            <button className="btn-modal-close" type="button" onClick={() => setModal(null)}>ACEPTAR</button>
          </div>
        )}
      </div>

      <div className={`toast${toast ? ` toast-${toast.type} show` : ""}`} id="toast" role="status">
        <span className="toast-icon">{toast?.icon || "✓"}</span>
        <span>{toast?.message || "Mensaje"}</span>
      </div>
    </>
  );
}
