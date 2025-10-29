import React, { useState, useEffect } from 'react';
import { Container, Spinner, Alert, Card, ListGroup, Badge, Button } from 'react-bootstrap';
import API from '../API';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom'; 

function PastOrders({ user }) {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const navigate = useNavigate(); 

    // This effect fetches the user's past orders when the component mounts or the user changes.
    useEffect(() => {
        const fetchOrders = async () => {
            if (!user) {
                setLoading(false);
                setError('Please login to view your past orders.');
                return;
            }

            setLoading(true);
            try {
                const fetchedOrders = await API.getPastOrders();
                setOrders(fetchedOrders);
                setError('');
            } catch (err) {
                setError(err.message || 'Failed to fetch past orders.');
                console.error('Error fetching past orders:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchOrders();
    }, [user]);

    // This handler navigates the user to the detailed view of a specific order.
    const handleViewDetails = (orderId) => {
        navigate(`/orders/${orderId}`);
    };

    if (loading) {
        return (
            <Container className="text-center mt-5">
                <Spinner animation="border" role="status">
                    <span className="visually-hidden">Loading orders...</span>
                </Spinner>
            </Container>
        );
    }

    return (
        <Container className="mt-3">
            <h1>Your Past Orders</h1>
            {error && <Alert variant="danger" onClose={() => setError('')} dismissible>{error}</Alert>}

            {orders.length === 0 ? (
                <Alert variant="info">No past orders found.</Alert>
            ) : (
                <ListGroup>
                    {orders.map(order => (
                        <ListGroup.Item
                            key={order.id || `order-${order.order_date}-${Math.random()}`}
                            className="mb-3 d-flex justify-content-between align-items-center" // Aggiunto flex per allineamento
                        >
                            <div>
                                <h5>Order ID: {order.id || 'N/A'}</h5>
                                <p className="mb-1">
                                    <strong>Date:</strong> {order.order_date ? dayjs(order.order_date).format('DD/MM/YYYY HH:mm') : 'N/A'} <br />
                                </p>
                            </div>
                            <Button
                                variant="info"
                                size="sm"
                                onClick={() => handleViewDetails(order.id)}
                                disabled={!order.id} 
                            >
                                View Details
                            </Button>
                        </ListGroup.Item>
                    ))}
                </ListGroup>
            )}
        </Container>
    );
}

export default PastOrders;