import React from 'react';
import { Card, ListGroup, Button, Badge } from 'react-bootstrap'; // Nessuna modifica qui

function CurrentOrderSummary({ selectedDish, selectedSize, selectedIngredients, totalPrice, onRemoveIngredient, user, onSubmitOrder}) {
    const isOrderValid = selectedDish && selectedSize;
    const maxIngredients = selectedSize ? selectedSize.max_ingredients : 0;
    const sizeName = selectedSize ? selectedSize.name : 'N/A';
    const sizePrice = selectedSize ? selectedSize.price : 0;

    return (
        <Card>
            <Card.Header as="h5" className="d-flex justify-content-between align-items-center">
                <span>Current Order</span> 
                <Badge bg="success">Total: €{totalPrice.toFixed(2)}</Badge> 
            </Card.Header>

            <Card.Body>
                <Card.Title>Base Dish:</Card.Title>
                {isOrderValid ? (
                    <p>{selectedDish.name} - {sizeName} (€{sizePrice.toFixed(2)})</p>
                ) : (
                    <p>No dish selected yet.</p>
                )}

                <Card.Title className="mt-3">Selected Ingredients: ({selectedIngredients.length}/{maxIngredients})</Card.Title>
                {selectedIngredients.length > 0 ? (
                    <ListGroup variant="flush">
                        {selectedIngredients.map(ing => (
                            <ListGroup.Item key={ing.id} className="d-flex justify-content-between align-items-center">
                                {ing.name} <Badge bg="info">€{ing.price.toFixed(2)}</Badge>
                                <Button variant="danger" size="sm" onClick={() => onRemoveIngredient(ing)}>Remove</Button>
                            </ListGroup.Item>
                        ))}
                    </ListGroup>
                ) : (
                    <p>No ingredients added yet.</p>
                )}
            </Card.Body>
            <Card.Footer className="text-center">
                <Button
                    variant="primary"
                    onClick={onSubmitOrder}
                    disabled={!user || !isOrderValid} 
                >
                    {!user ? 'Login to Order' : 'Submit Order'}
                </Button>
            </Card.Footer>
        </Card>
    );
}

export default CurrentOrderSummary;