import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../API';
import { Form, Button, Alert, Container, Card } from 'react-bootstrap';

function TotpForm({ onAuthSuccess }) {
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleSubmit = (e) => {
        e.preventDefault();
        setError('');
        API.loginTotp(code)
            .then(() => {

                onAuthSuccess();
                navigate('/');
            })
            .catch(err => setError(err.message || 'Invalid TOTP code.'));
    };

    return (
        <Container className="d-flex justify-content-center mt-5">
            <Card style={{ width: '400px' }}>
                <Card.Body>
                    <Card.Title as="h2" className="text-center">2FA Verification</Card.Title>
                    <Card.Text>Enter the 6-digit code from your authenticator app.</Card.Text>
                    <Form onSubmit={handleSubmit}>
                        <Form.Group className="mb-3">
                            <Form.Label>TOTP Code</Form.Label>
                            <Form.Control type="text" value={code} onChange={e => setCode(e.target.value)} required minLength="6" maxLength="6" placeholder="123456" autoFocus />
                        </Form.Group>
                        {error && <Alert variant="danger">{error}</Alert>}
                        <Button variant="primary" type="submit" className="w-100">Verify</Button>
                    </Form>
                </Card.Body>
            </Card>
        </Container>
    );
}

export default TotpForm;