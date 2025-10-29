import { useState, useEffect } from 'react';
import './App.css';
import { Routes, Route, useNavigate, Navigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import Navbar from './components/Navbar';
import LoginForm from './components/LoginForm';
import TotpForm from './components/TotpForm';
import API from './API';
import { Container, Spinner, Alert } from 'react-bootstrap';

import OrderConfigurator from './components/OrderConfigurator';
import PastOrders from './components/PastOrders';
import OrderDetails from './components/OrderDetails';

function NotFoundPage() {
  return (
    <div className="container mt-4">
      <h1>404 - Page Not Found</h1>
      <p>The page you are looking for does not exist.</p>
    </div>
  );
}

function App() {
  const [user, setUser] = useState(undefined);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(''); // Stato per i messaggi di successo/errore

  // Manteniamo justLoggedIn per coordinare i re-fetch, ma la sua logica è diversa ora
  // const [justLoggedIn, setJustLoggedIn] = useState(false);

  useEffect(() => {
    // Se c'è un messaggio, avvia un timer
    if (message) {
      const timer = setTimeout(() => {
        setMessage(''); // Resetta il messaggio dopo 3000ms (3 secondi)
      }, 3000);

      // Funzione di cleanup: viene eseguita se il componente viene smontato
      // o se `message` cambia di nuovo. Questo previene che un vecchio timer
      // cancelli un nuovo messaggio.
      return () => clearTimeout(timer);
    }
  }, [message]);

  const checkAuth = async () => {
    try {
      const userInfo = await API.getUserInfo();
      setUser(userInfo);
    } catch (err) {
      setUser(undefined); // Reset user if auth check fails (e.g., not logged in)
      console.error("Error checking auth:", err); // Logga l'errore per il debug
    } finally {
      setLoading(false); // Fine caricamento, indipendentemente dal successo dell'auth
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  // Login handler function
  const handleLogin = (credentials) => {
    // credentials: { username, password }
    return API.login(credentials).then(newUser => {
      setUser(newUser);
      // setJustLoggedIn(true);
      setMessage({ msg: `Welcome back, ${newUser.name}!`, type: 'success' });
      return newUser;
    });
  };

  // Logout handler function
  const handleLogout = () => {
    API.logout().then(() => {
      setUser(undefined);
      // setJustLoggedIn(false);
      setMessage({ msg: 'You have been logged out.', type: 'info' });
    });
  };

  const handleTotpAuthSuccess = () => {
    checkAuth(); // Ricarica le info utente dopo l'autenticazione 2FA
    // setJustLoggedIn(true); // Attiva il re-fetch in App.jsx
    setMessage({ msg: '2FA authentication successful!', type: 'success' }); // Messaggio per 2FA
  };

  if (loading) {
    return (
      <Container className="text-center mt-5">
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading...</span>
        </Spinner>
      </Container>
    );
  }

  return (
    <>
      {/* Navbar sempre visibile, riceve user e logout */}
      <Navbar user={user} logout={handleLogout} />
      {/* Alert globale per messaggi success/error, posizionato subito sotto la Navbar */}
      {message && <Alert variant={message.type} onClose={() => setMessage('')} dismissible>{message.msg}</Alert>}

      <Container className="mt-3">
        <Routes>
          {/* La homepage è il configuratore di ordini */}
          <Route path="/" element={<OrderConfigurator user={user} />} />

          {/* NUOVO: Route per gli ordini passati, accessibile solo se autenticato */}
          <Route path="/past-orders" element={user ? <PastOrders user={user} /> : <Navigate to="/login" replace />} />

          {/* ✅ NUOVA ROTTA per i dettagli dell'ordine */}
          <Route path="/orders/:orderId" element={user ? <OrderDetails user={user} /> : <Navigate to="/login" replace />} />

          {/* Route per il Login: reindirizza alla homepage se user è già loggato */}
          <Route path="/login" element={!user ? <LoginForm login={handleLogin} /> : <Navigate to="/" />} />

          {/* Route per l'autenticazione TOTP */}
          <Route
            path="/login-totp"
            element={
              user && !user.is_totp
                ? <TotpForm onAuthSuccess={handleTotpAuthSuccess} />
                : <Navigate to="/" replace />
            }
          />
          {/* Route per pagine non trovate */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Container>
    </>
  );
}

export default App;