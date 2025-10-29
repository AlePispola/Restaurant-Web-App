import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Spinner, Alert, Card, ListGroup, Badge, Button, Modal } from 'react-bootstrap';
import API from '../API';
import dayjs from 'dayjs';

function OrderDetails({ user }) {
    const { orderId } = useParams();
    const navigate = useNavigate();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [showDeleteModal, setShowDeleteModal] = useState(false);

    useEffect(() => {
        const fetchOrder = async () => {
            if (!user) {
                setLoading(false);
                setError('Please login to view order details.');
                return;
            }

            setLoading(true);
            try {
                const fetchedOrder = await API.getOrderDetail(orderId);
                if (fetchedOrder) {
                    setOrder(fetchedOrder);
                    setError('');
                } else {
                    setError('Order not found or you do not have permission to view it.');
                }
            } catch (err) {
                setError(err.message || 'Failed to fetch order details.');
                console.error('Error fetching order details:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchOrder();
    }, [orderId, user]);

    const handleShowDeleteModal = () => setShowDeleteModal(true);
    const handleCloseDeleteModal = () => setShowDeleteModal(false);

    // This function handles the actual deletion after user confirmation in the modal.
    const confirmDeleteOrder = async () => {
        handleCloseDeleteModal();
        try {
            const result = await API.deleteOrder(orderId);
            setSuccessMessage(result.message || 'Order successfully deleted!');
            setError('');
            setTimeout(() => {
                navigate('/past-orders');
            }, 2000);
        } catch (err) {
            console.error("Error deleting order:", err);
            setError(err.message || 'Failed to delete order.');
            setSuccessMessage('');
        }
    };

    if (loading) {
        return (
            <Container className="text-center mt-5">
                <Spinner animation="border" role="status">
                    <span className="visually-hidden">Loading order details...</span>
                </Spinner>
            </Container>
        );
    }

    if (error) {
        return (
            <Container className="mt-3">
                <Alert variant="danger" onClose={() => setError('')} dismissible>{error}</Alert>
                <Button variant="secondary" onClick={() => navigate('/past-orders')}>Back to Orders</Button>
            </Container>
        );
    }

    if (!order) {
        return (
            <Container className="mt-3">
                <Alert variant="info">Order details could not be loaded.</Alert>
                <Button variant="secondary" onClick={() => navigate('/past-orders')}>Back to Orders</Button>
            </Container>
        );
    }

    return (
        <Container className="mt-3">
            {successMessage && <Alert variant="success">{successMessage}</Alert>}

            <div className="d-flex justify-content-between align-items-center mb-3"> {/* Contenitore Flexbox */}
                <Button variant="secondary" onClick={() => navigate('/past-orders')}>
                    Back to Past Orders
                </Button>
                {user && (
                    <Button variant="danger" onClick={handleShowDeleteModal}>
                        Delete Order
                    </Button>
                )}
            </div>

            <h1>Order Details: {order.id}</h1>
            <Card className="mb-3">
                <Card.Header as="h5">Order Information</Card.Header>
                <Card.Body>
                    <Card.Text>
                        <strong>Order ID:</strong> {order.id || 'N/A'} <br />
                        <strong>Date:</strong> {order.order_date ? dayjs(order.order_date).format('DD/MM/YYYY HH:mm') : 'N/A'} <br />
                        <strong>Status:</strong> <Badge bg={order.status === 'completed' ? 'success' : 'info'}>{order.status || 'Pending'}</Badge> <br />
                        <strong>Base Dish:</strong> {order.base_dish_name || 'N/A'} - {order.size_name || 'N/A'} <br />
                        <strong>Total Price:</strong> €{order.total_price ? order.total_price.toFixed(2) : 'N/A'}
                    </Card.Text>
                </Card.Body>
            </Card>

            <Card>
                <Card.Header as="h5">Ingredients</Card.Header>
                <Card.Body>
                    {order.ingredients && order.ingredients.length > 0 ? (
                        <ListGroup variant="flush">
                            {order.ingredients.map(ing => (
                                <ListGroup.Item key={ing.id} className="d-flex justify-content-between align-items-center">
                                    {ing.name} <Badge bg="info">€{ing.price ? ing.price.toFixed(2) : '0.00'}</Badge>
                                </ListGroup.Item>
                            ))}
                        </ListGroup>
                    ) : (
                        <p>No extra ingredients for this order.</p>
                    )}
                </Card.Body>
            </Card>

            <Modal show={showDeleteModal} onHide={handleCloseDeleteModal} centered>
                <Modal.Header closeButton>
                    <Modal.Title>Confirm Deletion</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    Are you sure you want to delete this order (ID: {orderId})? This action cannot be undone.
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={handleCloseDeleteModal}>
                        Cancel
                    </Button>
                    <Button variant="danger" onClick={confirmDeleteOrder}>
                        Delete Anyway
                    </Button>
                </Modal.Footer>
            </Modal>

        </Container>
    );
}

export default OrderDetails;