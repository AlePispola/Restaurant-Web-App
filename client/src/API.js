// This BASE_URL assumes your backend is running on localhost:3001
const BASE_URL = 'http://localhost:3001/api';

// Utility function to handle server responses:
async function handleResponse(response) {
    if (!response.ok) {
        // Try to parse error message from JSON, otherwise provide a generic message
        const err = await response.json().catch(() => ({ error: 'Invalid or non-JSON server response' }));
        throw new Error(err.error || `Request failed with status ${response.status}`);
    }
    // If response is 204 No Content, return null
    if (response.status === 204) return null;
    // Check if the response has JSON content type
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
        return response.json();
    }
    // If not JSON and not 204, return null (or handle as appropriate for your app)
    return null;
}

// Session APIs (UNCHANGED)
async function login(credentials) {
    const response = await fetch(`${BASE_URL}/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
        credentials: 'include'
    });
    return handleResponse(response);
}

async function loginTotp(code) {
    const response = await fetch(`${BASE_URL}/session/totp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
        credentials: 'include'
    });
    return handleResponse(response);
}

async function logout() {
    await fetch(`${BASE_URL}/session`, {
        method: 'DELETE',
        credentials: 'include'
    });
}

async function getUserInfo() {
    try {
        const response = await fetch(`${BASE_URL}/session/current`, {
            credentials: 'include'
        });
        return await handleResponse(response);
    } catch (error) {
        // console.error("Error fetching user info:", error);
        return undefined;
    }
}

// NEW APIs for Restaurant Management

async function getMenuItems() {
    const response = await fetch(`${BASE_URL}/menu/items`, {
        credentials: 'include'
    });
    return handleResponse(response);
}

async function getIngredients() {
    const response = await fetch(`${BASE_URL}/ingredients`, {
        credentials: 'include'
    });
    return handleResponse(response);
}

async function getIngredientIncompatibilities() {
    const response = await fetch(`${BASE_URL}/ingredients/incompatibilities`);
    const data = await handleResponse(response);
    return data.incompatibilities; // Access the array from the response object
}

async function getIngredientDependencies() {
    const response = await fetch(`${BASE_URL}/ingredients/dependencies`);
    const data = await handleResponse(response);
    return data.dependencies; // Access the array from the response object
}

async function submitOrder(orderData) {
    const response = await fetch(`${BASE_URL}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData),
        credentials: 'include'
    });
    return handleResponse(response);
}

async function getPastOrders() {
    const response = await fetch(`${BASE_URL}/orders`, {
        credentials: 'include'
    });
    return handleResponse(response);
}

async function getOrderDetail(orderId) {
    const response = await fetch(`${BASE_URL}/orders/${orderId}`, {
        credentials: 'include'
    });
    return handleResponse(response);
}

async function deleteOrder(orderId) {
    const response = await fetch(`${BASE_URL}/orders/${orderId}`, {
        method: 'DELETE',
        credentials: 'include'
    });
    return handleResponse(response);
}

const API = {
    login,
    loginTotp,
    logout,
    getUserInfo,
    getMenuItems,
    getIngredients,
    getIngredientIncompatibilities,
    getIngredientDependencies,
    submitOrder,
    getPastOrders,
    getOrderDetail,
    deleteOrder
};

export default API;