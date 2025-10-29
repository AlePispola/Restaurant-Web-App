// src/components/IngredientList.jsx
import React from 'react';
import { Card, ListGroup, Button, Badge, Alert } from 'react-bootstrap';

function IngredientList({ ingredients, selectedIngredients, onToggleIngredient, selectedSize, incompatibilities }) {

    const maxIngredients = selectedSize ? selectedSize.max_ingredients : 0;
    const currentIngredientsCount = selectedIngredients.length;
    const canAddMore = currentIngredientsCount < maxIngredients;

    const isIncompatibleWithSelected = (ingredientId) => {
        return selectedIngredients.some(selIng =>
            incompatibilities.some(inc =>
                (inc.id1 === ingredientId && inc.id2 === selIng.id) ||
                (inc.id2 === ingredientId && inc.id1 === selIng.id)
            )
        );
    };

    return (
        <Card className="mb-3">
            <Card.Header as="h5">Available Ingredients</Card.Header>
            <Card.Body>
                {!selectedSize && <Alert variant="info">Please select a size to add ingredients.</Alert>}
                <ListGroup variant="flush">
                    {ingredients.map(ing => {
                        const isSelected = selectedIngredients.some(selIng => selIng.id === ing.id);
                        const isCurrentlyIncompatible = !isSelected && isIncompatibleWithSelected(ing.id);
                        const isUnavailable = ing.current_availability !== null && ing.current_availability <= 0;
                        
                        // The button is disabled if any of these conditions are met.
                        const isDisabled = !selectedSize || (!isSelected && !canAddMore) || isCurrentlyIncompatible || (!isSelected && isUnavailable);

                        return (
                            <ListGroup.Item
                                key={ing.id}
                                className="d-flex justify-content-between align-items-center"
                            >
                                <div>
                                    {ing.name} <Badge bg="secondary">€{ing.price.toFixed(2)}</Badge>
                                    {ing.current_availability !== null && (
                                        <Badge bg={ing.current_availability > 0 ? "info" : "danger"} className="ms-2">
                                            Available: {ing.current_availability}
                                        </Badge>
                                    )}
                                    {isCurrentlyIncompatible && (
                                        <Badge bg="warning" className="ms-2">Incompatible</Badge>
                                    )}
                                </div>
                                <Button
                                    variant={isSelected ? 'danger' : 'success'}
                                    size="sm"
                                    onClick={() => onToggleIngredient(ing)}
                                    disabled={isDisabled}
                                >
                                    {isSelected ? 'Remove' : 'Add'}
                                </Button>
                            </ListGroup.Item>
                        );
                    })}
                </ListGroup>
            </Card.Body>
        </Card>
    );
}

export default IngredientList;