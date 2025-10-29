import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Form, Alert, Spinner } from 'react-bootstrap';
import API from '../API';
import IngredientList from './IngredientList';
import CurrentOrderSummary from './CurrentOrderSummary';

function OrderConfigurator({ user }) {

    // States for data fetched from the back-end
    const [baseDishes, setBaseDishes] = useState([]);
    const [ingredients, setIngredients] = useState([]);
    const [sizes, setSizes] = useState([]);
    const [incompatibilities, setIncompatibilities] = useState([]);
    const [dependencies, setDependencies] = useState([]);

    // States for the user interface
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [dependencyMessage, setDependencyMessage] = useState('');

    // States for the current order configuration
    const [selectedDish, setSelectedDish] = useState(null);
    const [selectedSizeName, setSelectedSizeName] = useState('Small');
    const [selectedSize, setSelectedSize] = useState(null);
    const [selectedIngredients, setSelectedIngredients] = useState([]);
    const [totalPrice, setTotalPrice] = useState(0);

    // Fetch all initial data when the component mounts
    const fetchInitialData = async () => {
        setLoading(true);
        try {
            const [menuData, ingredientsData, incompatibilitiesData, dependenciesData] = await Promise.all([
                API.getMenuItems(),
                API.getIngredients(),
                API.getIngredientIncompatibilities(),
                API.getIngredientDependencies()
            ]);

            setBaseDishes(menuData.baseDishes);
            setSizes(menuData.sizes);
            setIngredients(ingredientsData.ingredients);
            setIncompatibilities(incompatibilitiesData);
            setDependencies(dependenciesData);

            if (menuData.baseDishes.length > 0) {
                setSelectedDish(menuData.baseDishes[0]);
            }

        } catch (err) {
            setError(err.message || 'Failed to fetch menu data.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchInitialData();
    }, []);


    // --- STATE SYNCHRONIZATION LOGIC ---

    // This effect synchronizes the full `selectedSize` object whenever the `selectedSizeName` changes.
    useEffect(() => {
        if (sizes.length > 0 && selectedSizeName) {
            const newSizeObject = sizes.find(s => s.name === selectedSizeName);
            if (newSizeObject) {
                setSelectedSize(newSizeObject);
            }
        }
    }, [sizes, selectedSizeName]);

    // This effect recalculates the total price whenever the size or ingredients change.
    useEffect(() => {
        const basePrice = selectedSize ? selectedSize.price : 0;
        const ingredientsPrice = selectedIngredients.reduce((sum, ing) => sum + ing.price, 0);
        setTotalPrice(basePrice + ingredientsPrice);
    }, [selectedSize, selectedIngredients]);


    // --- EVENT HANDLERS ---

    const handleSelectDish = (dish) => {
        setSelectedDish(dish);
        setSelectedIngredients([]); // Reset ingredients when changing the base dish for clarity.
        setError('');
        setDependencyMessage('');
    };

    const handleSelectSize = (sizeName) => {
        const sizeOption = sizes.find(s => s.name === sizeName);
        if (!sizeOption) return;

        // Validate immediately if the new size can accommodate the current ingredients.
        if (selectedIngredients.length > sizeOption.max_ingredients) {
            setError(`Cannot change to ${sizeName} size. You have ${selectedIngredients.length} ingredients selected, but the limit is ${sizeOption.max_ingredients}. Please remove some ingredients first.`);
            return;
        }

        setSelectedSizeName(sizeName);
        setError('');
    };

    const handleToggleIngredient = (ingredient) => {
        setError('');
        setDependencyMessage('');

        if (!selectedSize) {
            setError('Please select a size first.');
            return;
        }

        const maxIngredients = selectedSize.max_ingredients;
        const isSelected = selectedIngredients.some(ing => ing.id === ingredient.id);

        if (isSelected) {
            // Logic for REMOVING an ingredient
            const isRequired = dependencies.some(dep =>
                dep.required_ingredient_id === ingredient.id &&
                selectedIngredients.some(sel => sel.id === dep.requiring_ingredient_id)
            );
            if (isRequired) {
                const dependentIng = selectedIngredients.find(sel => dependencies.some(dep => dep.requiring_ingredient_id === sel.id && dep.required_ingredient_id === ingredient.id));
                setError(`Cannot remove ${ingredient.name}: it is required by ${dependentIng ? dependentIng.name : 'another selected ingredient'}.`);
                return;
            }
            setSelectedIngredients(prev => prev.filter(ing => ing.id !== ingredient.id));

        } else {
            // Logic for ADDING an ingredient
            if (selectedIngredients.length >= maxIngredients) {
                setError(`You can add a maximum of ${maxIngredients} ingredients for a ${selectedSize.name} size.`);
                return;
            }
            const incompatible = selectedIngredients.find(sel =>
                incompatibilities.some(inc => (inc.id1 === ingredient.id && inc.id2 === sel.id) || (inc.id2 === ingredient.id && inc.id1 === sel.id))
            );
            if (incompatible) {
                setError(`${ingredient.name} is incompatible with ${incompatible.name}.`);
                return;
            }

            setSelectedIngredients(prev => [...prev, ingredient]);

            // After adding, check for unfulfilled dependencies to show an informational message.
            const unfulfilledDependencies = dependencies.filter(dep =>
                dep.requiring_ingredient_id === ingredient.id &&
                !selectedIngredients.some(sel => sel.id === dep.required_ingredient_id)
            );

            if (unfulfilledDependencies.length > 0) {
                const requiredIngredientNames = unfulfilledDependencies.map(dep => {
                    const requiredIng = ingredients.find(i => i.id === dep.required_ingredient_id);
                    return requiredIng ? requiredIng.name : 'an unknown ingredient';
                });
                const message = `Please note: ${ingredient.name} requires ${requiredIngredientNames.join(' and ')}.`;
                setDependencyMessage(message);
            }
        }
    };

    const handleSubmitOrder = async () => {
        if (!user) {
            setError('You must be logged in to place an order.');
            return;
        }

        const orderData = {
            base_dish_id: selectedDish.id,
            size_id: selectedSize.id,
            ingredients: selectedIngredients.map(ing => ing.id),
        };

        setLoading(true);
        try {
            await API.submitOrder(orderData);
            setSuccessMessage('Order placed successfully!');

            // Reset configurator to its default state after a successful order.
            setSelectedDish(baseDishes.length > 0 ? baseDishes[0] : null);
            setSelectedSizeName('Small');
            setSelectedIngredients([]);
            setError('');
            setDependencyMessage('');
            await fetchInitialData(); // Re-fetch data to update ingredient availability.

        } catch (err) {
            setError(err.message || 'Failed to place order.');
        } finally {
            setLoading(false);
            setTimeout(() => setSuccessMessage(''), 3000);
        }
    };

    if (loading && !selectedDish) {
        return (
            <Container className="text-center mt-5">
                <Spinner animation="border" />
            </Container>
        );
    }

    return (
        <Container fluid className="mt-3">
            <Row>
                <Col md={6}>
                    <IngredientList
                        ingredients={ingredients}
                        selectedIngredients={selectedIngredients}
                        onToggleIngredient={handleToggleIngredient}
                        selectedSize={selectedSize}
                        incompatibilities={incompatibilities}
                    />
                </Col>
                <Col md={6}>
                    <Card className="mb-3">
                        <Card.Header as="h5">Configure Your Order</Card.Header>
                        <Card.Body>
                            <Row>
                                <Col md={6}>
                                    <Form.Group>
                                        <Form.Label className="w-100 text-center">Select Base Dish:</Form.Label>
                                        <div className="d-flex flex-wrap justify-content-center gap-2">
                                            {baseDishes.map(dish => (
                                                <Button key={dish.id} variant={selectedDish?.id === dish.id ? 'primary' : 'outline-primary'} onClick={() => handleSelectDish(dish)}>
                                                    {dish.name}
                                                </Button>
                                            ))}
                                        </div>
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group>
                                        <Form.Label className="w-100 text-center">Select Size:</Form.Label>
                                        <div className="d-flex flex-nowrap justify-content-center gap-2">
                                            {sizes.map(sizeOption => (
                                                <Button key={sizeOption.id} variant={selectedSizeName === sizeOption.name ? 'primary' : 'outline-primary'} onClick={() => handleSelectSize(sizeOption.name)}>
                                                    {sizeOption.name} (€{sizeOption.price.toFixed(2)})
                                                </Button>
                                            ))}
                                        </div>
                                    </Form.Group>
                                </Col>
                            </Row>
                        </Card.Body>
                    </Card>

                    {error && <Alert variant="danger" onClose={() => setError('')} dismissible>{error}</Alert>}
                    {dependencyMessage && <Alert variant="warning" onClose={() => setDependencyMessage('')} dismissible>{dependencyMessage}</Alert>}
                    {successMessage && <Alert variant="success" onClose={() => setSuccessMessage('')} dismissible>{successMessage}</Alert>}

                    <CurrentOrderSummary
                        selectedDish={selectedDish}
                        selectedSize={selectedSize}
                        selectedIngredients={selectedIngredients}
                        totalPrice={totalPrice}
                        onRemoveIngredient={handleToggleIngredient}
                        user={user}
                        onSubmitOrder={handleSubmitOrder}
                    />
                </Col>
            </Row>
        </Container>
    );
}

export default OrderConfigurator;