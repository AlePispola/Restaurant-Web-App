import { Link, useNavigate } from 'react-router-dom';
import { Navbar as BootstrapNavbar, Nav, Button, Badge } from 'react-bootstrap';

function Navbar({ user, logout }) {
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleEnable2FA = () => {
    navigate('/login-totp');
  };

  return (
    <BootstrapNavbar bg="light" expand="lg" className="px-3">
      <BootstrapNavbar.Brand as={Link} to="/">Restaurant App</BootstrapNavbar.Brand>
      <BootstrapNavbar.Toggle aria-controls="basic-navbar-nav" />
      <BootstrapNavbar.Collapse id="basic-navbar-nav">
        <Nav className="me-auto">
          <Nav.Link as={Link} to="/">Home</Nav.Link>
          {user && <Nav.Link as={Link} to="/past-orders">Past Orders</Nav.Link>}
        </Nav>
        <Nav>
          {user ? (
            <>
              <Nav.Item className="d-flex align-items-center me-3">
                <span>Welcome, {user.name}</span>
                {user.is_totp && <Badge bg="success" className="ms-2">2FA</Badge>}
                {!user.is_totp && <Badge bg="secondary" className="ms-2">User</Badge>}
                {!user.is_totp && (
                  <Button
                    variant="outline-primary"
                    size="sm"
                    className="ms-3"
                    onClick={handleEnable2FA}
                  >
                    Become 2FA Authenticated
                  </Button>
                )}
              </Nav.Item>
              <Button variant="outline-danger" onClick={handleLogout}>Logout</Button>
            </>
          ) : (
            <Button as={Link} to="/login" variant="outline-primary">Login</Button>
          )}
        </Nav>
      </BootstrapNavbar.Collapse>
    </BootstrapNavbar>
  );
}
export default Navbar;